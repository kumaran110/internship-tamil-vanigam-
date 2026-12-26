import { Request, Response, NextFunction } from 'express';
import { getDb } from '../db/connection.js';
import { config } from '../config.js';
import { hashToken } from '../utils/security.js';
import { writeAuditLog } from './audit.js';

export type RoleName = 'visitor' | 'member' | 'chapter_leader' | 'regional_admin' | 'super_admin';

export interface AuthUser {
  id: string;
  email: string;
  full_name: string;
  phone: string | null;
  role: RoleName;
  role_label: string;
  email_verified: boolean;
  is_active: boolean;
  is_demo: boolean;
  chapter_id: string | null;
  chapter_name: string | null;
  avatar_url: string | null;
  password_changed_at?: string | null;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
      sessionId?: string;
      authViaCookie?: boolean;
    }
  }
}

export const ROLE_RANK: Record<RoleName, number> = {
  visitor: 1,
  member: 2,
  chapter_leader: 3,
  regional_admin: 4,
  super_admin: 5,
};

function extractToken(req: Request): { token: string | null; viaCookie: boolean } {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const t = authHeader.slice(7).trim();
    if (t.length > 0) return { token: t, viaCookie: false };
  }
  const cookieToken = req.cookies?.[config.sessionCookieName];
  if (typeof cookieToken === 'string' && cookieToken.length > 0) {
    return { token: cookieToken, viaCookie: true };
  }
  return { token: null, viaCookie: false };
}

function isAllowedOrigin(origin: string): boolean {
  const clean = origin.replace(/\/+$/, '');
  if (config.corsOrigins.includes(clean)) return true;
  if (config.allowVercelPreviews && /^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(clean)) {
    return true;
  }
  return false;
}

/**
 * CSRF defense for cookie-authenticated state-changing requests.
 * Rejects requests whose Origin/Referer does not match our allowed origins.
 */
export function csrfOriginCheck(req: Request, res: Response, next: NextFunction): void {
  const safeMethods = ['GET', 'HEAD', 'OPTIONS'];
  if (safeMethods.includes(req.method)) return next();
  if (!req.authViaCookie) return next();

  const origin = req.headers.origin;
  const referer = req.headers.referer;
  if (origin && !isAllowedOrigin(String(origin))) {
    writeAuditLog({
      actorUserId: req.user?.id || null,
      action: 'CSRF_BLOCKED',
      entityType: 'security',
      metadata: { origin, path: req.path },
      ipAddress: req.ip,
    });
    res.status(403).json({ error: 'Cross-site request blocked.' });
    return;
  }
  if (!origin && referer) {
    try {
      const refOrigin = new URL(String(referer)).origin;
      if (!isAllowedOrigin(refOrigin)) {
        res.status(403).json({ error: 'Cross-site request blocked.' });
        return;
      }
    } catch {
      res.status(403).json({ error: 'Invalid referer header.' });
      return;
    }
  }
  next();
}

export function attachUser(req: Request, _res: Response, next: NextFunction): void {
  try {
    const { token, viaCookie } = extractToken(req);
    if (!token) return next();

    const db = getDb();
    const tokenHash = hashToken(token);
    const row = db
      .prepare(
        `SELECT
           s.id AS session_id,
           s.expires_at,
           u.id,
           u.email,
           u.full_name,
           u.phone,
           r.name AS role,
           r.label AS role_label,
           u.email_verified,
           u.is_active,
           u.is_demo,
           u.password_changed_at,
           mp.avatar_url,
           cm.chapter_id,
           c.name AS chapter_name
         FROM sessions s
         JOIN users u ON u.id = s.user_id
         JOIN roles r ON r.id = u.role_id
         LEFT JOIN member_profiles mp ON mp.user_id = u.id
         LEFT JOIN chapter_members cm ON cm.user_id = u.id AND cm.status = 'active'
         LEFT JOIN chapters c ON c.id = cm.chapter_id
         WHERE s.token_hash = ?
         LIMIT 1`
      )
      .get(tokenHash) as Record<string, unknown> | undefined;

    if (!row) return next();

    const expiresAt = Date.parse(String(row.expires_at));
    if (Number.isNaN(expiresAt) || expiresAt < Date.now() || Number(row.is_active) !== 1) {
      db.prepare('DELETE FROM sessions WHERE id = ?').run(String(row.session_id));
      return next();
    }

    req.sessionId = String(row.session_id);
    req.authViaCookie = viaCookie;
    req.user = {
      id: String(row.id),
      email: String(row.email),
      full_name: String(row.full_name),
      phone: row.phone ? String(row.phone) : null,
      role: String(row.role) as RoleName,
      role_label: String(row.role_label),
      email_verified: Number(row.email_verified) === 1,
      is_active: Number(row.is_active) === 1,
      is_demo: Number(row.is_demo) === 1,
      chapter_id: row.chapter_id ? String(row.chapter_id) : null,
      chapter_name: row.chapter_name ? String(row.chapter_name) : null,
      avatar_url: row.avatar_url ? String(row.avatar_url) : null,
      password_changed_at: row.password_changed_at ? String(row.password_changed_at) : null,
    };
    next();
  } catch (err) {
    next(err);
  }
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  next();
}

export function requireVerifiedEmail(req: Request, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  if (!req.user.email_verified) {
    res.status(403).json({
      error: 'Please verify your email address before performing this action.',
      code: 'EMAIL_NOT_VERIFIED',
    });
    return;
  }
  next();
}

export function requireRole(...allowed: RoleName[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!allowed.includes(req.user.role)) {
      res.status(403).json({ error: 'You do not have permission to perform this action.' });
      return;
    }
    next();
  };
}

export function requireMinRole(minRole: RoleName) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (ROLE_RANK[req.user.role] < ROLE_RANK[minRole]) {
      res.status(403).json({ error: 'Insufficient privileges for this resource.' });
      return;
    }
    next();
  };
}
