import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { getDb, runInTransaction } from '../db/connection.js';
import { requireAuth, requireMinRole, requireVerifiedEmail } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { writeAuditLog } from '../middleware/audit.js';
import { generateId, generateReferralCode, sanitizeText } from '../utils/security.js';
import { notifyUser } from '../utils/notifications.js';

const router = Router();

const REFERRAL_STATUSES = [
  'new',
  'submitted',
  'accepted',
  'contacted',
  'in_progress',
  'converted',
  'closed',
  'rejected',
] as const;

const createReferralSchema = z.object({
  to_user_id: z.string().min(1),
  chapter_id: z.string().optional().nullable(),
  prospect_name: z.string().min(2).max(120),
  prospect_company: z.string().max(150).optional().nullable(),
  prospect_email: z.string().email().optional().nullable().or(z.literal('')),
  prospect_phone: z.string().max(40).optional().nullable(),
  referral_type: z.enum(['warm_intro', 'tier_1', 'tier_2', 'tier_3']).default('warm_intro'),
  estimated_value: z.number().min(0).max(1000000000),
  notes: z.string().max(2000).optional().nullable(),
  referral_date: z.string().max(20).optional(),
});

const updateStatusSchema = z.object({
  status: z.enum(REFERRAL_STATUSES),
  actual_value: z.number().min(0).max(1000000000).optional(),
  note: z.string().max(1500).optional(),
});

// List referrals scoped by user (or all for admin)
router.get('/', requireAuth, (req: Request, res: Response) => {
  const db = getDb();
  const direction = String(req.query.direction || 'all'); // given | received | all
  const status = String(req.query.status || '').trim();
  const isAdmin = ['super_admin', 'regional_admin'].includes(req.user!.role);

  const clauses: string[] = [];
  const params: Array<string | number> = [];

  if (direction === 'given') {
    clauses.push('r.from_user_id = ?');
    params.push(req.user!.id);
  } else if (direction === 'received') {
    clauses.push('r.to_user_id = ?');
    params.push(req.user!.id);
  } else if (!isAdmin || req.query.scope === 'mine') {
    clauses.push('(r.from_user_id = ? OR r.to_user_id = ?)');
    params.push(req.user!.id, req.user!.id);
  }

  if (status && (REFERRAL_STATUSES as readonly string[]).includes(status)) {
    clauses.push('r.status = ?');
    params.push(status);
  }

  const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  const rows = db
    .prepare(
      `SELECT r.*,
              fu.full_name AS from_name, fmp.business_name AS from_business,
              tu.full_name AS to_name, tmp.business_name AS to_business,
              c.name AS chapter_name
       FROM referrals r
       JOIN users fu ON fu.id = r.from_user_id
       JOIN users tu ON tu.id = r.to_user_id
       LEFT JOIN member_profiles fmp ON fmp.user_id = fu.id
       LEFT JOIN member_profiles tmp ON tmp.user_id = tu.id
       LEFT JOIN chapters c ON c.id = r.chapter_id
       ${where}
       ORDER BY r.created_at DESC`
    )
    .all(...params);

  res.json({ referrals: rows });
});

router.get('/analytics/summary', requireAuth, (req: Request, res: Response) => {
  const db = getDb();
  const scopeAll = req.query.scope === 'all' && ['super_admin', 'regional_admin'].includes(req.user!.role);

  const filterSql = scopeAll ? '' : 'WHERE (from_user_id = ? OR to_user_id = ?)';
  const filterParams = scopeAll ? [] : [req.user!.id, req.user!.id];

  const byStatus = db
    .prepare(`SELECT status, COUNT(*) as count, COALESCE(SUM(estimated_value), 0) as est_total, COALESCE(SUM(actual_value), 0) as act_total FROM referrals ${filterSql} GROUP BY status`)
    .all(...filterParams);

  const monthly = db
    .prepare(
      `SELECT substr(referral_date, 1, 7) AS month,
              COUNT(*) AS total,
              SUM(CASE WHEN status IN ('converted','closed') THEN 1 ELSE 0 END) AS converted,
              COALESCE(SUM(CASE WHEN status IN ('converted','closed') THEN actual_value ELSE 0 END), 0) AS business_value
       FROM referrals
       ${filterSql}
       GROUP BY substr(referral_date, 1, 7)
       ORDER BY month ASC`
    )
    .all(...filterParams);

  res.json({ by_status: byStatus, monthly });
});

router.get('/:id', requireAuth, (req: Request, res: Response) => {
  const db = getDb();
  const referral = db
    .prepare(
      `SELECT r.*,
              fu.full_name AS from_name, fu.email AS from_email, fmp.business_name AS from_business,
              tu.full_name AS to_name, tu.email AS to_email, tmp.business_name AS to_business,
              c.name AS chapter_name
       FROM referrals r
       JOIN users fu ON fu.id = r.from_user_id
       JOIN users tu ON tu.id = r.to_user_id
       LEFT JOIN member_profiles fmp ON fmp.user_id = fu.id
       LEFT JOIN member_profiles tmp ON tmp.user_id = tu.id
       LEFT JOIN chapters c ON c.id = r.chapter_id
       WHERE r.id = ?`
    )
    .get(String(req.params.id)) as any;

  if (!referral) {
    res.status(404).json({ error: 'Referral not found.' });
    return;
  }
  const isParticipant = referral.from_user_id === req.user!.id || referral.to_user_id === req.user!.id;
  const isAdmin = ['super_admin', 'regional_admin'].includes(req.user!.role);
  if (!isParticipant && !isAdmin) {
    res.status(403).json({ error: 'Not authorized to view this referral.' });
    return;
  }

  const history = db
    .prepare(
      `SELECT ru.*, u.full_name AS actor_name
       FROM referral_updates ru
       JOIN users u ON u.id = ru.updated_by
       WHERE ru.referral_id = ?
       ORDER BY ru.created_at DESC`
    )
    .all(referral.id);

  res.json({ referral, history });
});

// Submit a new referral
router.post('/', requireAuth, requireVerifiedEmail, requireMinRole('member'), validateBody(createReferralSchema), (req: Request, res: Response) => {
  const db = getDb();
  const { to_user_id, prospect_name, prospect_company, prospect_email, prospect_phone, referral_type, estimated_value, notes, referral_date } = req.body;

  if (to_user_id === req.user!.id) {
    res.status(400).json({ error: 'You cannot submit a referral to yourself.' });
    return;
  }

  const recipient = db.prepare('SELECT id, full_name FROM users WHERE id = ? AND is_active = 1').get(to_user_id) as
    | { id: string; full_name: string }
    | undefined;
  if (!recipient) {
    res.status(404).json({ error: 'Selected member was not found.' });
    return;
  }

  const chapterId = req.body.chapter_id || req.user!.chapter_id || null;
  const id = generateId();
  const code = generateReferralCode();
  const dateStr = referral_date || new Date().toISOString().slice(0, 10);

  runInTransaction(() => {
    db.prepare(
      `INSERT INTO referrals (
         id, referral_code, chapter_id, from_user_id, to_user_id, prospect_name, prospect_company,
         prospect_email, prospect_phone, referral_type, estimated_value, actual_value, status,
         notes, referral_date, is_demo
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'submitted', ?, ?, 0)`
    ).run(
      id,
      code,
      chapterId,
      req.user!.id,
      to_user_id,
      sanitizeText(prospect_name, 120),
      sanitizeText(prospect_company, 150) || null,
      prospect_email || null,
      sanitizeText(prospect_phone, 40) || null,
      referral_type,
      estimated_value,
      sanitizeText(notes, 2000) || null,
      dateStr
    );

    db.prepare(
      `INSERT INTO referral_updates (id, referral_id, updated_by, from_status, to_status, note)
       VALUES (?, ?, ?, NULL, 'submitted', ?)`
    ).run(generateId(), id, req.user!.id, sanitizeText(notes, 1500) || 'Referral submitted.');
  });

  notifyUser({
    userId: to_user_id,
    category: 'referral',
    title: `New Referral Received (${code})`,
    body: `${req.user!.full_name} referred ${prospect_name}${prospect_company ? ` (${prospect_company})` : ''} — Est. value ₹${estimated_value.toLocaleString('en-IN')}.`,
    link: '/dashboard?tab=referrals',
    sendEmail: true,
  });

  writeAuditLog({
    actorUserId: req.user!.id,
    action: 'REFERRAL_SUBMITTED',
    entityType: 'referral',
    entityId: id,
    metadata: { code, to_user_id, estimated_value },
    ipAddress: req.ip,
  });

  res.status(201).json({ id, referral_code: code, message: `Referral ${code} submitted to ${recipient.full_name}.` });
});

// Update referral status & record business outcome
router.patch('/:id/status', requireAuth, validateBody(updateStatusSchema), (req: Request, res: Response) => {
  const db = getDb();
  const referral = db.prepare('SELECT * FROM referrals WHERE id = ?').get(String(req.params.id)) as any;
  if (!referral) {
    res.status(404).json({ error: 'Referral not found.' });
    return;
  }

  const isParticipant = referral.from_user_id === req.user!.id || referral.to_user_id === req.user!.id;
  const isAdmin = ['super_admin', 'regional_admin'].includes(req.user!.role);
  if (!isParticipant && !isAdmin) {
    res.status(403).json({ error: 'Only referral participants or administrators can update status.' });
    return;
  }

  const nextStatus = req.body.status;
  const actualValue =
    req.body.actual_value !== undefined ? req.body.actual_value : referral.actual_value;
  const noteText = sanitizeText(req.body.note, 1500) || `Status updated from ${referral.status} to ${nextStatus}.`;

  runInTransaction(() => {
    db.prepare(
      `UPDATE referrals SET status = ?, actual_value = ?, updated_at = datetime('now') WHERE id = ?`
    ).run(nextStatus, actualValue, referral.id);
    db.prepare(
      `INSERT INTO referral_updates (id, referral_id, updated_by, from_status, to_status, note, actual_value_recorded)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(
      generateId(),
      referral.id,
      req.user!.id,
      referral.status,
      nextStatus,
      noteText,
      req.body.actual_value !== undefined ? req.body.actual_value : null
    );
  });

  const notifyTarget = req.user!.id === referral.from_user_id ? referral.to_user_id : referral.from_user_id;
  notifyUser({
    userId: notifyTarget,
    category: 'referral',
    title: `Referral ${referral.referral_code} → ${nextStatus.replace('_', ' ').toUpperCase()}`,
    body: `${req.user!.full_name} updated ${referral.prospect_name}: ${noteText}`,
    link: '/dashboard?tab=referrals',
    sendEmail: true,
  });

  writeAuditLog({
    actorUserId: req.user!.id,
    action: 'REFERRAL_STATUS_UPDATED',
    entityType: 'referral',
    entityId: referral.id,
    metadata: { from: referral.status, to: nextStatus, actual_value: actualValue },
    ipAddress: req.ip,
  });

  res.json({ message: 'Referral status updated.', status: nextStatus, actual_value: actualValue });
});

export default router;
