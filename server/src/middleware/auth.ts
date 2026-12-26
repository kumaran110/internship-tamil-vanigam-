import { Request, Response, NextFunction } from 'express';
import { getDb } from '../db/connection.js';
import { config } from '../config.js';
import { hashToken } from '../utils/security.js';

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
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
      sessionId?: string;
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

function extractToken(req: Request): string | null {
  const cookieToken = req.cookies?.[config.sessionCookieName];
  if (typeof cookieToken === 'string' && cookieToken.length > 0) return cookieToken;
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return null;
}

export function attachUser(req: Request, _res: Response, next: NextFunction): void {
  try {
    const token = extractToken(req);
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
