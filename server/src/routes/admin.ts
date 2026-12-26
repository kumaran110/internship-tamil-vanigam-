import { Router, Request, Response } from 'express';
import { getDb } from '../db/connection.js';
import { requireMinRole, requireRole } from '../middleware/auth.js';
import { writeAuditLog } from '../middleware/audit.js';
import { generateId, sanitizeText, slugify } from '../utils/security.js';
import { notifyUser } from '../utils/notifications.js';

const router = Router();

router.use(requireMinRole('regional_admin'));

router.get('/overview', (_req: Request, res: Response) => {
  const db = getDb();
  const users = (db.prepare('SELECT COUNT(*) as c FROM users').get() as { c: number }).c;
  const activeMembers = (
    db.prepare("SELECT COUNT(*) as c FROM chapter_members WHERE status = 'active'").get() as { c: number }
  ).c;
  const chapters = (db.prepare('SELECT COUNT(*) as c FROM chapters').get() as { c: number }).c;
  const pendingApps = (
    db.prepare("SELECT COUNT(*) as c FROM membership_applications WHERE status IN ('submitted','under_review')").get() as {
      c: number;
    }
  ).c;
  const referrals = (db.prepare('SELECT COUNT(*) as c FROM referrals').get() as { c: number }).c;
  const businessTotal = (
    db.prepare("SELECT COALESCE(SUM(actual_value), 0) as v FROM referrals WHERE status IN ('converted','closed')").get() as {
      v: number;
    }
  ).v;
  const pendingPayments = (
    db.prepare("SELECT COUNT(*) as c FROM payments WHERE status = 'pending_confirmation'").get() as { c: number }
  ).c;
  const inquiriesNew = (
    db.prepare("SELECT COUNT(*) as c FROM contact_inquiries WHERE status = 'new'").get() as { c: number }
  ).c;

  const monthly = db
    .prepare(
      `SELECT substr(referral_date, 1, 7) AS month,
              COUNT(*) AS total,
              SUM(CASE WHEN status IN ('converted','closed') THEN 1 ELSE 0 END) AS converted,
              COALESCE(SUM(CASE WHEN status IN ('converted','closed') THEN actual_value ELSE 0 END), 0) AS value
       FROM referrals
       GROUP BY substr(referral_date, 1, 7)
       ORDER BY month ASC`
    )
    .all();

  const chapterPerformance = db
    .prepare(
      `SELECT c.name, c.city,
              (SELECT COUNT(*) FROM chapter_members cm WHERE cm.chapter_id = c.id AND cm.status = 'active') AS members,
              (SELECT COUNT(*) FROM referrals r WHERE r.chapter_id = c.id) AS referrals,
              (SELECT COALESCE(SUM(r.actual_value), 0) FROM referrals r WHERE r.chapter_id = c.id AND r.status IN ('converted','closed')) AS revenue
       FROM chapters c
       ORDER BY revenue DESC`
    )
    .all();

  res.json({
    metrics: {
      total_users: users,
      active_members: activeMembers,
      total_chapters: chapters,
      pending_applications: pendingApps,
      total_referrals: referrals,
      business_generated: businessTotal,
      pending_payments: pendingPayments,
      new_inquiries: inquiriesNew,
    },
    monthly,
    chapter_performance: chapterPerformance,
  });
});

// Users
router.get('/users', (req: Request, res: Response) => {
  const db = getDb();
  const q = String(req.query.q || '').trim().toLowerCase();
  const role = String(req.query.role || '').trim();
  const clauses: string[] = [];
  const params: Array<string> = [];
  if (q) {
    clauses.push('(LOWER(u.full_name) LIKE ? OR LOWER(u.email) LIKE ?)');
    params.push(`%${q}%`, `%${q}%`);
  }
  if (role) {
    clauses.push('r.name = ?');
    params.push(role);
  }
  const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  const rows = db
    .prepare(
      `SELECT u.id, u.email, u.full_name, u.phone, u.email_verified, u.is_active, u.is_demo, u.last_login_at, u.created_at,
              r.name AS role, r.label AS role_label,
              mp.business_name, i.name AS industry_name, c.name AS chapter_name
       FROM users u
       JOIN roles r ON r.id = u.role_id
       LEFT JOIN member_profiles mp ON mp.user_id = u.id
       LEFT JOIN industries i ON i.id = mp.industry_id
       LEFT JOIN chapter_members cm ON cm.user_id = u.id AND cm.status = 'active'
       LEFT JOIN chapters c ON c.id = cm.chapter_id
       ${where}
       ORDER BY u.created_at DESC`
    )
    .all(...params);
  res.json({ users: rows });
});

router.patch('/users/:id', requireRole('super_admin'), (req: Request, res: Response) => {
  const db = getDb();
  const { role, is_active } = req.body || {};
  const user = db.prepare('SELECT id, email FROM users WHERE id = ?').get(String(req.params.id)) as any;
  if (!user) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }

  if (role) {
    const r = db.prepare('SELECT id FROM roles WHERE name = ?').get(role) as { id: number } | undefined;
    if (!r) {
      res.status(400).json({ error: 'Invalid role.' });
      return;
    }
    db.prepare("UPDATE users SET role_id = ?, updated_at = datetime('now') WHERE id = ?").run(r.id, user.id);
  }
  if (is_active !== undefined) {
    db.prepare("UPDATE users SET is_active = ?, updated_at = datetime('now') WHERE id = ?").run(is_active ? 1 : 0, user.id);
  }

  writeAuditLog({
    actorUserId: req.user!.id,
    action: 'USER_UPDATED',
    entityType: 'user',
    entityId: user.id,
    metadata: { role, is_active },
    ipAddress: req.ip,
  });

  res.json({ message: 'User permissions updated.' });
});

// Membership Applications
router.get('/applications', (req: Request, res: Response) => {
  const db = getDb();
  const status = String(req.query.status || '').trim();
  const where = status ? 'WHERE ma.status = ?' : '';
  const rows = db
    .prepare(
      `SELECT ma.*, c.name AS chapter_name, i.name AS industry_name, mp.name AS plan_name, mp.price_inr,
              ru.full_name AS reviewer_name
       FROM membership_applications ma
       JOIN chapters c ON c.id = ma.chapter_id
       JOIN industries i ON i.id = ma.industry_id
       JOIN membership_plans mp ON mp.id = ma.plan_id
       LEFT JOIN users ru ON ru.id = ma.reviewer_user_id
       ${where}
       ORDER BY ma.created_at DESC`
    )
    .all(...(status ? [status] : []));
  res.json({ applications: rows });
});

// Industries CRUD
router.get('/industries', (_req: Request, res: Response) => {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT i.*,
              (SELECT COUNT(*) FROM member_profiles mp WHERE mp.industry_id = i.id) AS members_count,
              (SELECT COUNT(*) FROM chapter_members cm WHERE cm.industry_id = i.id AND cm.status = 'active') AS seats_count
       FROM industries i
       ORDER BY i.sort_order ASC, i.name ASC`
    )
    .all();
  res.json({ industries: rows });
});

router.post('/industries', (req: Request, res: Response) => {
  const name = sanitizeText(req.body?.name, 80);
  if (name.length < 2) {
    res.status(400).json({ error: 'Industry name is required.' });
    return;
  }
  const db = getDb();
  const slug = slugify(name);
  db.prepare(
    'INSERT INTO industries (name, slug, description, default_exclusive, is_active, sort_order) VALUES (?, ?, ?, ?, 1, 99)'
  ).run(name, slug, sanitizeText(req.body?.description, 300) || null, req.body?.default_exclusive === false ? 0 : 1);
  writeAuditLog({ actorUserId: req.user!.id, action: 'INDUSTRY_CREATED', entityType: 'industry', entityId: slug, ipAddress: req.ip });
  res.status(201).json({ message: 'Industry category created.' });
});

router.patch('/industries/:id', (req: Request, res: Response) => {
  const db = getDb();
  const { default_exclusive, is_active } = req.body || {};
  if (default_exclusive !== undefined) {
    db.prepare('UPDATE industries SET default_exclusive = ? WHERE id = ?').run(default_exclusive ? 1 : 0, Number(req.params.id));
  }
  if (is_active !== undefined) {
    db.prepare('UPDATE industries SET is_active = ? WHERE id = ?').run(is_active ? 1 : 0, Number(req.params.id));
  }
  res.json({ message: 'Industry updated.' });
});

// Membership Plans CRUD
router.get('/plans', (_req: Request, res: Response) => {
  const db = getDb();
  const rows = db.prepare('SELECT * FROM membership_plans ORDER BY price_inr ASC').all() as any[];
  res.json({ plans: rows.map((p) => ({ ...p, features: JSON.parse(p.features_json || '[]') })) });
});

router.patch('/plans/:id', requireRole('super_admin'), (req: Request, res: Response) => {
  const db = getDb();
  const { name, price_inr, is_active, is_recommended } = req.body || {};
  const plan = db.prepare('SELECT * FROM membership_plans WHERE id = ?').get(String(req.params.id)) as any;
  if (!plan) {
    res.status(404).json({ error: 'Plan not found.' });
    return;
  }
  db.prepare(
    'UPDATE membership_plans SET name = ?, price_inr = ?, is_active = ?, is_recommended = ? WHERE id = ?'
  ).run(
    name !== undefined ? sanitizeText(name, 100) : plan.name,
    price_inr !== undefined ? Number(price_inr) : plan.price_inr,
    is_active !== undefined ? (is_active ? 1 : 0) : plan.is_active,
    is_recommended !== undefined ? (is_recommended ? 1 : 0) : plan.is_recommended,
    plan.id
  );
  writeAuditLog({
    actorUserId: req.user!.id,
    action: 'PLAN_UPDATED',
    entityType: 'membership_plan',
    entityId: plan.id,
    metadata: { price_inr },
    ipAddress: req.ip,
  });
  res.json({ message: 'Membership plan updated.' });
});

// Payments verification
router.get('/payments', (_req: Request, res: Response) => {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT p.*, u.full_name AS member_name, u.email AS member_email, mp.name AS plan_name,
              cu.full_name AS confirmed_by_name
       FROM payments p
       JOIN users u ON u.id = p.user_id
       JOIN membership_plans mp ON mp.id = p.plan_id
       LEFT JOIN users cu ON cu.id = p.confirmed_by
       ORDER BY p.created_at DESC`
    )
    .all();
  res.json({ payments: rows });
});

router.patch('/payments/:id/confirm', requireRole('super_admin'), (req: Request, res: Response) => {
  const db = getDb();
  const { status, notes } = req.body || {};
  if (!['confirmed', 'failed', 'refunded'].includes(status)) {
    res.status(400).json({ error: 'Invalid payment status.' });
    return;
  }
  const payment = db.prepare('SELECT * FROM payments WHERE id = ?').get(String(req.params.id)) as any;
  if (!payment) {
    res.status(404).json({ error: 'Payment not found.' });
    return;
  }
  db.prepare(
    `UPDATE payments SET status = ?, confirmed_by = ?, confirmed_at = datetime('now'), notes = COALESCE(?, notes)
     WHERE id = ?`
  ).run(status, req.user!.id, notes ? sanitizeText(notes, 500) : null, payment.id);

  notifyUser({
    userId: payment.user_id,
    category: 'membership',
    title: `Payment ${status.toUpperCase()}`,
    body: `Your membership payment of ₹${Number(payment.amount_inr).toLocaleString('en-IN')} (${payment.reference_no}) has been marked ${status}.`,
    link: '/dashboard?tab=membership',
    sendEmail: true,
  });

  writeAuditLog({
    actorUserId: req.user!.id,
    action: `PAYMENT_${status.toUpperCase()}`,
    entityType: 'payment',
    entityId: payment.id,
    metadata: { amount_inr: payment.amount_inr, reference_no: payment.reference_no },
    ipAddress: req.ip,
  });
  res.json({ message: `Payment marked as ${status}.` });
});

// Content management (Testimonials & Success Stories)
router.get('/content', (_req: Request, res: Response) => {
  const db = getDb();
  res.json({
    testimonials: db.prepare('SELECT * FROM testimonials ORDER BY created_at DESC').all(),
    stories: db.prepare('SELECT * FROM success_stories ORDER BY created_at DESC').all(),
    inquiries: db.prepare('SELECT * FROM contact_inquiries ORDER BY created_at DESC').all(),
  });
});

router.post('/testimonials', (req: Request, res: Response) => {
  const db = getDb();
  const id = generateId();
  db.prepare(
    `INSERT INTO testimonials (id, author_name, author_role, company_name, chapter_name, quote, impact_highlight, rating, featured, is_demo)
     VALUES (?, ?, ?, ?, ?, ?, ?, 5, 1, 0)`
  ).run(
    id,
    sanitizeText(req.body.author_name, 120),
    sanitizeText(req.body.author_role, 120),
    sanitizeText(req.body.company_name, 150),
    sanitizeText(req.body.chapter_name, 120) || null,
    sanitizeText(req.body.quote, 1000),
    sanitizeText(req.body.impact_highlight, 120) || null
  );
  res.status(201).json({ id, message: 'Testimonial published.' });
});

router.post('/announcements', (req: Request, res: Response) => {
  const title = sanitizeText(req.body?.title, 160);
  const body = sanitizeText(req.body?.body, 1000);
  if (!title || !body) {
    res.status(400).json({ error: 'Title and message body are required.' });
    return;
  }
  const db = getDb();
  const users = db.prepare('SELECT id FROM users WHERE is_active = 1').all() as Array<{ id: string }>;
  for (const u of users) {
    notifyUser({
      userId: u.id,
      category: 'announcement',
      title,
      body,
      link: '/dashboard?tab=notifications',
    });
  }
  writeAuditLog({
    actorUserId: req.user!.id,
    action: 'ANNOUNCEMENT_BROADCAST',
    entityType: 'announcement',
    metadata: { title, recipient_count: users.length },
    ipAddress: req.ip,
  });
  res.json({ message: `Announcement sent to ${users.length} active users.` });
});

router.patch('/inquiries/:id', (req: Request, res: Response) => {
  const status = String(req.body?.status || 'resolved');
  if (!['new', 'in_progress', 'resolved'].includes(status)) {
    res.status(400).json({ error: 'Invalid status.' });
    return;
  }
  const db = getDb();
  db.prepare('UPDATE contact_inquiries SET status = ? WHERE id = ?').run(status, String(req.params.id));
  res.json({ message: 'Inquiry updated.' });
});

// Audit logs & Email outbox
router.get('/audit-logs', (_req: Request, res: Response) => {
  const db = getDb();
  const logs = db
    .prepare(
      `SELECT al.*, u.full_name AS actor_name, u.email AS actor_email
       FROM audit_logs al
       LEFT JOIN users u ON u.id = al.actor_user_id
       ORDER BY al.created_at DESC
       LIMIT 150`
    )
    .all();
  res.json({ logs });
});

router.get('/email-outbox', (_req: Request, res: Response) => {
  const db = getDb();
  const emails = db.prepare('SELECT * FROM email_outbox ORDER BY created_at DESC LIMIT 100').all();
  res.json({ emails });
});

// Platform settings
router.get('/settings', (_req: Request, res: Response) => {
  const db = getDb();
  res.json({ settings: db.prepare('SELECT * FROM platform_settings ORDER BY key ASC').all() });
});

router.patch('/settings', requireRole('super_admin'), (req: Request, res: Response) => {
  const db = getDb();
  const updates = req.body?.settings;
  if (!updates || typeof updates !== 'object') {
    res.status(400).json({ error: 'settings object is required.' });
    return;
  }
  const stmt = db.prepare("UPDATE platform_settings SET value = ?, updated_at = datetime('now') WHERE key = ?");
  for (const [key, val] of Object.entries(updates)) {
    stmt.run(sanitizeText(String(val), 500), key);
  }
  writeAuditLog({
    actorUserId: req.user!.id,
    action: 'SETTINGS_UPDATED',
    entityType: 'platform_settings',
    metadata: updates as Record<string, unknown>,
    ipAddress: req.ip,
  });
  res.json({ message: 'Platform settings saved.' });
});

export default router;
