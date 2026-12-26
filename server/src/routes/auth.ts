import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { getDb, runInTransaction } from '../db/connection.js';
import { config } from '../config.js';
import { validateBody } from '../middleware/validate.js';
import { authLimiter } from '../middleware/rateLimit.js';
import { requireAuth } from '../middleware/auth.js';
import { writeAuditLog } from '../middleware/audit.js';
import { queueEmail } from '../utils/email.js';
import { notifyUser } from '../utils/notifications.js';
import {
  calculateProfileCompletion,
  generateId,
  generateSecureToken,
  hashPassword,
  hashToken,
  sanitizeText,
  verifyPassword,
} from '../utils/security.js';

const router = Router();

const registerSchema = z.object({
  full_name: z.string().min(2).max(120),
  email: z.string().email().max(180),
  password: z.string().min(8).max(100),
  phone: z.string().max(40).optional(),
  business_name: z.string().min(2).max(150).optional(),
  industry_id: z.number().int().positive().optional(),
  city: z.string().max(100).optional(),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const forgotSchema = z.object({
  email: z.string().email(),
});

const resetSchema = z.object({
  token: z.string().min(16),
  password: z.string().min(8).max(100),
});

function setSessionCookie(res: Response, token: string): void {
  res.cookie(config.sessionCookieName, token, {
    httpOnly: true,
    sameSite: config.cookieSameSite,
    secure: config.cookieSecure,
    maxAge: config.sessionDurationMs,
    path: '/',
  });
}

function createSession(req: Request, userId: string): string {
  const db = getDb();
  const rawToken = generateSecureToken(32);
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + config.sessionDurationMs).toISOString();
  db.prepare(
    `INSERT INTO sessions (id, user_id, token_hash, expires_at, user_agent, ip_address)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(
    generateId(),
    userId,
    tokenHash,
    expiresAt,
    sanitizeText(req.headers['user-agent'], 250),
    req.ip || null
  );
  return rawToken;
}

router.post('/register', authLimiter, validateBody(registerSchema), (req: Request, res: Response) => {
  const { full_name, email, password, phone, business_name, industry_id, city } = req.body;
  const db = getDb();
  const cleanEmail = email.toLowerCase().trim();

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail);
  if (existing) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const visitorRole = db.prepare("SELECT id FROM roles WHERE name = 'visitor'").get() as { id: number };
  const userId = generateId();
  const verifyToken = generateSecureToken(24);
  const verifyHash = hashToken(verifyToken);
  const verifyExpires = new Date(Date.now() + 1000 * 60 * 60 * 24).toISOString();
  const passwordHash = hashPassword(password);

  runInTransaction(() => {
    db.prepare(
      `INSERT INTO users (id, email, password_hash, full_name, phone, role_id, email_verified, email_verify_token_hash, email_verify_expires_at, is_active, is_demo)
       VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, 1, 0)`
    ).run(userId, cleanEmail, passwordHash, sanitizeText(full_name, 120), sanitizeText(phone, 40) || null, visitorRole.id, verifyHash, verifyExpires);

    let businessId: string | null = null;
    if (business_name && industry_id) {
      businessId = generateId();
      db.prepare(
        `INSERT INTO businesses (id, owner_user_id, business_name, industry_id, city, country)
         VALUES (?, ?, ?, ?, ?, 'India')`
      ).run(businessId, userId, sanitizeText(business_name, 150), industry_id, sanitizeText(city, 100) || null);
    }

    const completion = calculateProfileCompletion({
      full_name,
      business_name,
      industry_id,
      location_city: city,
      contact_phone: phone,
    });

    db.prepare(
      `INSERT INTO member_profiles (id, user_id, business_id, industry_id, business_name, location_city, contact_email, contact_phone, profile_completion, is_demo)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`
    ).run(
      generateId(),
      userId,
      businessId,
      industry_id || null,
      sanitizeText(business_name, 150) || null,
      sanitizeText(city, 100) || null,
      cleanEmail,
      sanitizeText(phone, 40) || null,
      completion
    );
  });

  const verifyUrl = `${config.appUrl}/verify-email?token=${verifyToken}`;
  queueEmail({
    to: cleanEmail,
    subject: 'Verify your Tamil Vanigam account',
    body: `Welcome to Tamil Vanigam, ${full_name}!\n\nPlease verify your email address by visiting:\n${verifyUrl}\n\nThis link expires in 24 hours.`,
    template: 'email_verification',
  });

  notifyUser({
    userId,
    category: 'system',
    title: 'Welcome to Tamil Vanigam',
    body: 'Your account is created. Please verify your email and complete your business profile to apply for a chapter.',
    link: '/dashboard?tab=profile',
  });

  writeAuditLog({
    actorUserId: userId,
    action: 'USER_REGISTERED',
    entityType: 'user',
    entityId: userId,
    ipAddress: req.ip,
  });

  const rawToken = createSession(req, userId);
  setSessionCookie(res, rawToken);

  res.status(201).json({
    message: 'Registration successful. Verification email has been queued.',
    token: rawToken,
    user: {
      id: userId,
      email: cleanEmail,
      full_name: sanitizeText(full_name, 120),
      role: 'visitor',
      role_label: 'Visitor',
      email_verified: false,
    },
    ...(config.nodeEnv !== 'production' ? { dev_verify_token: verifyToken } : {}),
  });
});

router.post('/login', authLimiter, validateBody(loginSchema), (req: Request, res: Response) => {
  const { email, password } = req.body;
  const db = getDb();
  const cleanEmail = email.toLowerCase().trim();

  const row = db
    .prepare(
      `SELECT u.id, u.email, u.password_hash, u.full_name, u.phone, r.name AS role, r.label AS role_label,
              u.email_verified, u.is_active, u.is_demo, mp.avatar_url, cm.chapter_id, c.name AS chapter_name
       FROM users u
       JOIN roles r ON r.id = u.role_id
       LEFT JOIN member_profiles mp ON mp.user_id = u.id
       LEFT JOIN chapter_members cm ON cm.user_id = u.id AND cm.status = 'active'
       LEFT JOIN chapters c ON c.id = cm.chapter_id
       WHERE u.email = ?
       LIMIT 1`
    )
    .get(cleanEmail) as Record<string, unknown> | undefined;

  if (!row || !verifyPassword(password, String(row.password_hash))) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  if (Number(row.is_active) !== 1) {
    res.status(403).json({ error: 'This account has been deactivated. Contact platform support.' });
    return;
  }

  const userId = String(row.id);
  db.prepare("UPDATE users SET last_login_at = datetime('now'), updated_at = datetime('now') WHERE id = ?").run(userId);
  const rawToken = createSession(req, userId);
  setSessionCookie(res, rawToken);

  writeAuditLog({
    actorUserId: userId,
    action: 'USER_LOGIN',
    entityType: 'user',
    entityId: userId,
    ipAddress: req.ip,
  });

  res.json({
    token: rawToken,
    user: {
      id: userId,
      email: String(row.email),
      full_name: String(row.full_name),
      phone: row.phone ? String(row.phone) : null,
      role: String(row.role),
      role_label: String(row.role_label),
      email_verified: Number(row.email_verified) === 1,
      is_demo: Number(row.is_demo) === 1,
      avatar_url: row.avatar_url ? String(row.avatar_url) : null,
      chapter_id: row.chapter_id ? String(row.chapter_id) : null,
      chapter_name: row.chapter_name ? String(row.chapter_name) : null,
    },
  });
});

router.post('/logout', (req: Request, res: Response) => {
  const db = getDb();
  if (req.sessionId) {
    db.prepare('DELETE FROM sessions WHERE id = ?').run(req.sessionId);
  }
  res.clearCookie(config.sessionCookieName, {
    path: '/',
    httpOnly: true,
    sameSite: config.cookieSameSite,
    secure: config.cookieSecure,
  });
  res.json({ message: 'Signed out successfully.' });
});

router.get('/me', requireAuth, (req: Request, res: Response) => {
  res.json({ user: req.user });
});

router.post('/verify-email', authLimiter, (req: Request, res: Response) => {
  const token = String(req.body?.token || '').trim();
  if (token.length < 16) {
    res.status(400).json({ error: 'Invalid verification token.' });
    return;
  }
  const db = getDb();
  const tokenHash = hashToken(token);
  const user = db
    .prepare('SELECT id, email_verify_expires_at FROM users WHERE email_verify_token_hash = ?')
    .get(tokenHash) as { id: string; email_verify_expires_at: string } | undefined;

  if (!user || Date.parse(user.email_verify_expires_at) < Date.now()) {
    res.status(400).json({ error: 'Verification link is invalid or has expired.' });
    return;
  }

  db.prepare(
    `UPDATE users SET email_verified = 1, email_verify_token_hash = NULL, email_verify_expires_at = NULL, updated_at = datetime('now')
     WHERE id = ?`
  ).run(user.id);

  writeAuditLog({ actorUserId: user.id, action: 'EMAIL_VERIFIED', entityType: 'user', entityId: user.id, ipAddress: req.ip });
  res.json({ message: 'Email verified successfully. You may now access all features.' });
});

router.post('/resend-verification', requireAuth, (req: Request, res: Response) => {
  const db = getDb();
  const verifyToken = generateSecureToken(24);
  const verifyHash = hashToken(verifyToken);
  const verifyExpires = new Date(Date.now() + 1000 * 60 * 60 * 24).toISOString();
  db.prepare(
    "UPDATE users SET email_verify_token_hash = ?, email_verify_expires_at = ?, updated_at = datetime('now') WHERE id = ?"
  ).run(verifyHash, verifyExpires, req.user!.id);

  const verifyUrl = `${config.appUrl}/verify-email?token=${verifyToken}`;
  queueEmail({
    to: req.user!.email,
    subject: 'Verify your Tamil Vanigam email',
    body: `Click the link below to verify your email:\n${verifyUrl}`,
    template: 'email_verification',
  });
  res.json({
    message: 'Verification email queued in outbox.',
    ...(config.nodeEnv !== 'production' ? { dev_verify_token: verifyToken } : {}),
  });
});

router.post('/forgot-password', authLimiter, validateBody(forgotSchema), (req: Request, res: Response) => {
  const db = getDb();
  const cleanEmail = req.body.email.toLowerCase().trim();
  const user = db.prepare('SELECT id, full_name FROM users WHERE email = ?').get(cleanEmail) as
    | { id: string; full_name: string }
    | undefined;

  let devToken: string | undefined;
  if (user) {
    const resetToken = generateSecureToken(24);
    const resetHash = hashToken(resetToken);
    const expiresAt = new Date(Date.now() + 1000 * 60 * 60).toISOString();
    db.prepare(
      "UPDATE users SET reset_token_hash = ?, reset_expires_at = ?, updated_at = datetime('now') WHERE id = ?"
    ).run(resetHash, expiresAt, user.id);

    const resetUrl = `${config.appUrl}/reset-password?token=${resetToken}`;
    queueEmail({
      to: cleanEmail,
      subject: 'Reset your Tamil Vanigam password',
      body: `Hello ${user.full_name},\n\nReset your password using this link (expires in 1 hour):\n${resetUrl}`,
      template: 'password_reset',
    });
    devToken = resetToken;
  }

  // Always return generic success message to prevent email enumeration
  res.json({
    message: 'If an account matches that email, a password reset link has been sent.',
    ...(config.nodeEnv !== 'production' && devToken ? { dev_reset_token: devToken } : {}),
  });
});

router.post('/reset-password', authLimiter, validateBody(resetSchema), (req: Request, res: Response) => {
  const { token, password } = req.body;
  const db = getDb();
  const tokenHash = hashToken(token);
  const user = db
    .prepare('SELECT id, reset_expires_at FROM users WHERE reset_token_hash = ?')
    .get(tokenHash) as { id: string; reset_expires_at: string } | undefined;

  if (!user || Date.parse(user.reset_expires_at) < Date.now()) {
    res.status(400).json({ error: 'Password reset link is invalid or has expired.' });
    return;
  }

  const newHash = hashPassword(password);
  runInTransaction(() => {
    db.prepare(
      `UPDATE users SET password_hash = ?, reset_token_hash = NULL, reset_expires_at = NULL, updated_at = datetime('now')
       WHERE id = ?`
    ).run(newHash, user.id);
    db.prepare('DELETE FROM sessions WHERE user_id = ?').run(user.id);
  });

  writeAuditLog({ actorUserId: user.id, action: 'PASSWORD_RESET', entityType: 'user', entityId: user.id, ipAddress: req.ip });
  res.json({ message: 'Password updated successfully. Please sign in with your new password.' });
});

export default router;
