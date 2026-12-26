import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { getDb, runInTransaction } from '../db/connection.js';
import { config } from '../config.js';
import { validateBody } from '../middleware/validate.js';
import { authLimiter, otpLimiter, resendLimiter } from '../middleware/rateLimit.js';
import { requireAuth } from '../middleware/auth.js';
import { writeAuditLog } from '../middleware/audit.js';
import { getActiveEmailProvider, queueEmail } from '../utils/email.js';
import { notifyUser } from '../utils/notifications.js';
import {
  STRONG_PASSWORD_REGEX,
  calculateProfileCompletion,
  constantTimeEqual,
  generateId,
  generateOtpCode,
  generateSecureToken,
  hashPassword,
  hashToken,
  sanitizeText,
  verifyPassword,
} from '../utils/security.js';

const router = Router();

const MAX_FAILED_LOGINS = 5;
const LOCKOUT_MS = 15 * 60 * 1000;
const RESEND_COOLDOWN_MS = 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;

const strongPassword = z
  .string()
  .min(8, 'Password must be at least 8 characters.')
  .max(100)
  .regex(
    STRONG_PASSWORD_REGEX,
    'Password must include uppercase, lowercase, number, and special character.'
  );

const registerSchema = z.object({
  full_name: z.string().min(2).max(120),
  email: z.string().email().max(180),
  password: strongPassword,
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
  password: strongPassword,
});

const changePasswordSchema = z.object({
  current_password: z.string().min(1),
  new_password: strongPassword,
});

const verifyOtpSchema = z.object({
  otp: z.string().regex(/^\d{6}$/, 'Enter the 6-digit numeric verification code.'),
});

function shouldExposeDevTokens(): boolean {
  if (process.env.ALLOW_DEV_TOKENS === 'true') return true;
  if (config.nodeEnv === 'production') return false;
  return !getActiveEmailProvider().configured;
}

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

function issueEmailVerification(userId: string, email: string, fullName: string) {
  const db = getDb();
  const verifyToken = generateSecureToken(24);
  const otpCode = generateOtpCode();
  const verifyHash = hashToken(verifyToken);
  const otpHash = hashToken(otpCode);
  const verifyExpires = new Date(Date.now() + 1000 * 60 * 60 * 24).toISOString();

  db.prepare(
    `UPDATE users
     SET email_verify_token_hash = ?, email_verify_otp_hash = ?, verify_otp_attempts = 0,
         email_verify_expires_at = ?, email_verify_last_sent_at = datetime('now'), updated_at = datetime('now')
     WHERE id = ?`
  ).run(verifyHash, otpHash, verifyExpires, userId);

  const verifyUrl = `${config.appUrl}/verify-email?token=${verifyToken}`;
  queueEmail({
    to: email,
    subject: 'Verify your Tamil Vanigam email address',
    body: `Hello ${fullName},\n\nWelcome to Tamil Vanigam! Use the 6-digit verification code below or click the verification button to confirm your email address.\n\nDirect link (valid 24 hours):\n${verifyUrl}`,
    template: 'email_verification',
    otpCode,
    ctaLabel: 'Verify Email Address',
    ctaUrl: verifyUrl,
  });

  return { verifyToken, otpCode };
}

router.get('/email-status', (_req: Request, res: Response) => {
  res.json(getActiveEmailProvider());
});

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
  const passwordHash = hashPassword(password);

  runInTransaction(() => {
    db.prepare(
      `INSERT INTO users (id, email, password_hash, full_name, phone, role_id, email_verified, is_active, is_demo, password_changed_at)
       VALUES (?, ?, ?, ?, ?, ?, 0, 1, 0, datetime('now'))`
    ).run(
      userId,
      cleanEmail,
      passwordHash,
      sanitizeText(full_name, 120),
      sanitizeText(phone, 40) || null,
      visitorRole.id
    );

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

  const { verifyToken, otpCode } = issueEmailVerification(userId, cleanEmail, sanitizeText(full_name, 120));

  notifyUser({
    userId,
    category: 'system',
    title: 'Verify Your Email to Unlock Full Access',
    body: 'Your account is created. Please verify your email using the 6-digit code or verification link sent to your inbox.',
    link: '/verify-email',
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
  const mailStatus = getActiveEmailProvider();

  res.status(201).json({
    message: mailStatus.configured
      ? 'Registration successful. A verification link and 6-digit code have been emailed to you.'
      : 'Registration successful. A verification link and 6-digit code have been queued in the local Email Outbox.',
    token: rawToken,
    email_provider: mailStatus.provider,
    user: {
      id: userId,
      email: cleanEmail,
      full_name: sanitizeText(full_name, 120),
      role: 'visitor',
      role_label: 'Visitor',
      email_verified: false,
    },
    ...(shouldExposeDevTokens() ? { dev_verify_token: verifyToken, dev_verify_otp: otpCode } : {}),
  });
});

router.post('/login', authLimiter, validateBody(loginSchema), (req: Request, res: Response) => {
  const { email, password } = req.body;
  const db = getDb();
  const cleanEmail = email.toLowerCase().trim();

  const row = db
    .prepare(
      `SELECT u.id, u.email, u.password_hash, u.full_name, u.phone, r.name AS role, r.label AS role_label,
              u.email_verified, u.is_active, u.is_demo, u.failed_login_attempts, u.locked_until,
              mp.avatar_url, cm.chapter_id, c.name AS chapter_name
       FROM users u
       JOIN roles r ON r.id = u.role_id
       LEFT JOIN member_profiles mp ON mp.user_id = u.id
       LEFT JOIN chapter_members cm ON cm.user_id = u.id AND cm.status = 'active'
       LEFT JOIN chapters c ON c.id = cm.chapter_id
       WHERE u.email = ?
       LIMIT 1`
    )
    .get(cleanEmail) as Record<string, unknown> | undefined;

  if (!row) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  const userId = String(row.id);
  const lockedUntil = row.locked_until ? Date.parse(String(row.locked_until)) : 0;
  if (lockedUntil && lockedUntil > Date.now()) {
    const minsLeft = Math.max(1, Math.ceil((lockedUntil - Date.now()) / 60000));
    res.status(423).json({
      error: `Account temporarily locked due to repeated failed sign-in attempts. Try again in ${minsLeft} minute(s) or reset your password.`,
    });
    return;
  }

  if (!verifyPassword(password, String(row.password_hash))) {
    const nextAttempts = Number(row.failed_login_attempts || 0) + 1;
    if (nextAttempts >= MAX_FAILED_LOGINS) {
      const lockExpiry = new Date(Date.now() + LOCKOUT_MS).toISOString();
      db.prepare('UPDATE users SET failed_login_attempts = ?, locked_until = ? WHERE id = ?').run(
        nextAttempts,
        lockExpiry,
        userId
      );
      writeAuditLog({
        actorUserId: userId,
        action: 'ACCOUNT_LOCKED',
        entityType: 'security',
        entityId: userId,
        metadata: { attempts: nextAttempts, locked_until: lockExpiry },
        ipAddress: req.ip,
      });
      queueEmail({
        to: cleanEmail,
        subject: 'Security Alert: Your Tamil Vanigam account was temporarily locked',
        body: `We detected ${nextAttempts} consecutive failed sign-in attempts on your account from IP ${req.ip || 'unknown'}. For your protection, sign-in is locked for 15 minutes.`,
        template: 'security_alert',
        ctaLabel: 'Reset Password',
        ctaUrl: `${config.appUrl}/forgot-password`,
      });
      res.status(423).json({
        error: 'Too many failed attempts. Your account has been temporarily locked for 15 minutes.',
      });
      return;
    }

    db.prepare('UPDATE users SET failed_login_attempts = ? WHERE id = ?').run(nextAttempts, userId);
    writeAuditLog({
      actorUserId: userId,
      action: 'LOGIN_FAILED',
      entityType: 'security',
      entityId: userId,
      metadata: { attempts: nextAttempts },
      ipAddress: req.ip,
    });
    res.status(401).json({
      error: `Invalid email or password. ${MAX_FAILED_LOGINS - nextAttempts} attempt(s) remaining before temporary lockout.`,
    });
    return;
  }

  if (Number(row.is_active) !== 1) {
    res.status(403).json({ error: 'This account has been deactivated. Contact platform support.' });
    return;
  }

  db.prepare(
    "UPDATE users SET failed_login_attempts = 0, locked_until = NULL, last_login_at = datetime('now'), updated_at = datetime('now') WHERE id = ?"
  ).run(userId);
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

router.post('/logout-all', requireAuth, (req: Request, res: Response) => {
  const db = getDb();
  db.prepare('DELETE FROM sessions WHERE user_id = ?').run(req.user!.id);
  res.clearCookie(config.sessionCookieName, {
    path: '/',
    httpOnly: true,
    sameSite: config.cookieSameSite,
    secure: config.cookieSecure,
  });
  writeAuditLog({
    actorUserId: req.user!.id,
    action: 'ALL_SESSIONS_REVOKED',
    entityType: 'security',
    entityId: req.user!.id,
    ipAddress: req.ip,
  });
  res.json({ message: 'All active sessions have been signed out.' });
});

router.get('/me', requireAuth, (req: Request, res: Response) => {
  res.json({ user: req.user });
});

// Active sessions management
router.get('/sessions', requireAuth, (req: Request, res: Response) => {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT id, user_agent, ip_address, expires_at, created_at
       FROM sessions
       WHERE user_id = ?
       ORDER BY created_at DESC`
    )
    .all(req.user!.id) as any[];
  res.json({
    sessions: rows.map((s) => ({
      ...s,
      is_current: s.id === req.sessionId,
    })),
  });
});

router.delete('/sessions/:id', requireAuth, (req: Request, res: Response) => {
  const db = getDb();
  const sessionId = String(req.params.id);
  const existing = db
    .prepare('SELECT id FROM sessions WHERE id = ? AND user_id = ?')
    .get(sessionId, req.user!.id);
  if (!existing) {
    res.status(404).json({ error: 'Session not found.' });
    return;
  }
  db.prepare('DELETE FROM sessions WHERE id = ? AND user_id = ?').run(sessionId, req.user!.id);
  writeAuditLog({
    actorUserId: req.user!.id,
    action: 'SESSION_REVOKED',
    entityType: 'security',
    entityId: sessionId,
    ipAddress: req.ip,
  });
  res.json({ message: 'Device session revoked.' });
});

router.get('/security-events', requireAuth, (req: Request, res: Response) => {
  const db = getDb();
  const events = db
    .prepare(
      `SELECT id, action, entity_type, ip_address, created_at
       FROM audit_logs
       WHERE actor_user_id = ?
       ORDER BY created_at DESC
       LIMIT 15`
    )
    .all(req.user!.id);
  res.json({ events });
});

// Verify email by link token
router.post('/verify-email', otpLimiter, (req: Request, res: Response) => {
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
    `UPDATE users
     SET email_verified = 1, email_verify_token_hash = NULL, email_verify_otp_hash = NULL,
         verify_otp_attempts = 0, email_verify_expires_at = NULL, updated_at = datetime('now')
     WHERE id = ?`
  ).run(user.id);

  writeAuditLog({ actorUserId: user.id, action: 'EMAIL_VERIFIED', entityType: 'user', entityId: user.id, metadata: { method: 'link' }, ipAddress: req.ip });
  res.json({ message: 'Email verified successfully! All platform features are now unlocked.' });
});

// Verify email by 6-digit OTP code
router.post('/verify-email-otp', requireAuth, otpLimiter, validateBody(verifyOtpSchema), (req: Request, res: Response) => {
  const db = getDb();
  const row = db
    .prepare(
      'SELECT email_verified, email_verify_otp_hash, email_verify_expires_at, verify_otp_attempts FROM users WHERE id = ?'
    )
    .get(req.user!.id) as any;

  if (!row || Number(row.email_verified) === 1) {
    res.json({ message: 'Your email is already verified.' });
    return;
  }
  if (!row.email_verify_otp_hash || !row.email_verify_expires_at || Date.parse(row.email_verify_expires_at) < Date.now()) {
    res.status(400).json({ error: 'Verification code has expired. Please request a new code.' });
    return;
  }
  if (Number(row.verify_otp_attempts || 0) >= MAX_OTP_ATTEMPTS) {
    res.status(429).json({ error: 'Too many invalid codes. Please request a fresh verification email.' });
    return;
  }

  const submittedHash = hashToken(req.body.otp);
  if (!constantTimeEqual(submittedHash, String(row.email_verify_otp_hash))) {
    const nextTries = Number(row.verify_otp_attempts || 0) + 1;
    db.prepare('UPDATE users SET verify_otp_attempts = ? WHERE id = ?').run(nextTries, req.user!.id);
    res.status(400).json({
      error: `Invalid verification code. ${Math.max(0, MAX_OTP_ATTEMPTS - nextTries)} attempt(s) left.`,
    });
    return;
  }

  db.prepare(
    `UPDATE users
     SET email_verified = 1, email_verify_token_hash = NULL, email_verify_otp_hash = NULL,
         verify_otp_attempts = 0, email_verify_expires_at = NULL, updated_at = datetime('now')
     WHERE id = ?`
  ).run(req.user!.id);

  writeAuditLog({ actorUserId: req.user!.id, action: 'EMAIL_VERIFIED', entityType: 'user', entityId: req.user!.id, metadata: { method: 'otp' }, ipAddress: req.ip });
  res.json({ message: 'Email verified successfully! All platform features are now unlocked.' });
});

router.post('/resend-verification', requireAuth, resendLimiter, (req: Request, res: Response) => {
  const db = getDb();
  const row = db
    .prepare('SELECT email_verified, email_verify_last_sent_at FROM users WHERE id = ?')
    .get(req.user!.id) as { email_verified: number; email_verify_last_sent_at: string | null } | undefined;

  if (row && Number(row.email_verified) === 1) {
    res.json({ message: 'Your email is already verified.' });
    return;
  }
  if (row?.email_verify_last_sent_at) {
    const lastMs = Date.parse(`${row.email_verify_last_sent_at.replace(' ', 'T')}Z`);
    if (!Number.isNaN(lastMs) && Date.now() - lastMs < RESEND_COOLDOWN_MS) {
      const waitSec = Math.ceil((RESEND_COOLDOWN_MS - (Date.now() - lastMs)) / 1000);
      res.status(429).json({ error: `Please wait ${waitSec}s before requesting another verification email.` });
      return;
    }
  }

  const { verifyToken, otpCode } = issueEmailVerification(req.user!.id, req.user!.email, req.user!.full_name);
  writeAuditLog({ actorUserId: req.user!.id, action: 'EMAIL_VERIFICATION_SENT', entityType: 'security', entityId: req.user!.id, ipAddress: req.ip });
  const mailStatus = getActiveEmailProvider();

  res.json({
    message: mailStatus.configured
      ? 'A fresh verification link and 6-digit code were emailed to you.'
      : 'A fresh verification link and 6-digit code were queued in the local Email Outbox.',
    email_provider: mailStatus.provider,
    ...(shouldExposeDevTokens() ? { dev_verify_token: verifyToken, dev_verify_otp: otpCode } : {}),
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
      body: `Hello ${user.full_name},\n\nWe received a request to reset your Tamil Vanigam password. This link expires in 1 hour.\n\nIf you did not request this change, ignore this email and your password will remain unchanged.`,
      template: 'password_reset',
      ctaLabel: 'Reset Password',
      ctaUrl: resetUrl,
    });
    devToken = resetToken;
  }

  // Always return generic success message to prevent email enumeration
  res.json({
    message: 'If an account matches that email, a password reset link has been sent.',
    ...(shouldExposeDevTokens() && devToken ? { dev_reset_token: devToken } : {}),
  });
});

router.post('/reset-password', authLimiter, validateBody(resetSchema), (req: Request, res: Response) => {
  const { token, password } = req.body;
  const db = getDb();
  const tokenHash = hashToken(token);
  const user = db
    .prepare('SELECT id, email, reset_expires_at FROM users WHERE reset_token_hash = ?')
    .get(tokenHash) as { id: string; email: string; reset_expires_at: string } | undefined;

  if (!user || Date.parse(user.reset_expires_at) < Date.now()) {
    res.status(400).json({ error: 'Password reset link is invalid or has expired.' });
    return;
  }

  const newHash = hashPassword(password);
  runInTransaction(() => {
    db.prepare(
      `UPDATE users
       SET password_hash = ?, reset_token_hash = NULL, reset_expires_at = NULL,
           failed_login_attempts = 0, locked_until = NULL, password_changed_at = datetime('now'),
           updated_at = datetime('now')
       WHERE id = ?`
    ).run(newHash, user.id);
    db.prepare('DELETE FROM sessions WHERE user_id = ?').run(user.id);
  });

  queueEmail({
    to: user.email,
    subject: 'Your Tamil Vanigam password was changed',
    body: `Your password was successfully reset from IP ${req.ip || 'unknown'}. All previous sessions have been signed out for security.`,
    template: 'security_alert',
  });

  writeAuditLog({ actorUserId: user.id, action: 'PASSWORD_RESET', entityType: 'security', entityId: user.id, ipAddress: req.ip });
  res.json({ message: 'Password updated successfully. Please sign in with your new password.' });
});

router.post('/change-password', requireAuth, authLimiter, validateBody(changePasswordSchema), (req: Request, res: Response) => {
  const { current_password, new_password } = req.body;
  const db = getDb();
  const row = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(req.user!.id) as { password_hash: string };

  if (!verifyPassword(current_password, row.password_hash)) {
    res.status(400).json({ error: 'Current password is incorrect.' });
    return;
  }
  if (current_password === new_password) {
    res.status(400).json({ error: 'New password must be different from your current password.' });
    return;
  }

  const newHash = hashPassword(new_password);
  runInTransaction(() => {
    db.prepare(
      "UPDATE users SET password_hash = ?, password_changed_at = datetime('now'), updated_at = datetime('now') WHERE id = ?"
    ).run(newHash, req.user!.id);
    // Keep current session alive, revoke every other device
    if (req.sessionId) {
      db.prepare('DELETE FROM sessions WHERE user_id = ? AND id != ?').run(req.user!.id, req.sessionId);
    }
  });

  queueEmail({
    to: req.user!.email,
    subject: 'Security Notice: Password Changed',
    body: `Your Tamil Vanigam password was changed successfully. All other signed-in devices were automatically logged out.`,
    template: 'security_alert',
  });

  writeAuditLog({ actorUserId: req.user!.id, action: 'PASSWORD_CHANGED', entityType: 'security', entityId: req.user!.id, ipAddress: req.ip });
  res.json({ message: 'Password updated and all other active sessions were revoked.' });
});

export default router;
