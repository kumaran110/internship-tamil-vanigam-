import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { getDb } from '../db/connection.js';
import { validateBody } from '../middleware/validate.js';
import { contactLimiter } from '../middleware/rateLimit.js';
import { generateId, sanitizeText } from '../utils/security.js';
import { queueEmail } from '../utils/email.js';
import { getCached, setCached } from '../utils/cache.js';

const router = Router();

// Real database-backed platform statistics — NEVER fabricated (cached 30s for instant response)
router.get('/stats', (_req: Request, res: Response) => {
  const cached = getCached('public:stats');
  if (cached) {
    res.json(cached);
    return;
  }
  const db = getDb();
  const members = (
    db.prepare(
      `SELECT COUNT(*) as c FROM users u
       JOIN roles r ON r.id = u.role_id
       WHERE u.is_active = 1 AND r.name IN ('member', 'chapter_leader', 'regional_admin', 'super_admin')`
    ).get() as { c: number }
  ).c;
  const chapters = (
    db.prepare("SELECT COUNT(*) as c FROM chapters WHERE status = 'active'").get() as { c: number }
  ).c;
  const referrals = (db.prepare('SELECT COUNT(*) as c FROM referrals').get() as { c: number }).c;
  const opportunities = (
    db.prepare(
      `SELECT
         COALESCE(SUM(CASE WHEN actual_value > 0 THEN actual_value ELSE 0 END), 0) AS closed_value,
         COALESCE(SUM(estimated_value), 0) AS pipeline_value,
         SUM(CASE WHEN status IN ('converted', 'closed') THEN 1 ELSE 0 END) AS converted_count
       FROM referrals`
    ).get() as { closed_value: number; pipeline_value: number; converted_count: number }
  );
  const demoCount = (db.prepare('SELECT COUNT(*) as c FROM referrals WHERE is_demo = 1').get() as { c: number }).c;

  const payload = {
    total_members: members,
    active_chapters: chapters,
    referrals_exchanged: referrals,
    closed_business_value: opportunities.closed_value,
    pipeline_value: opportunities.pipeline_value,
    converted_referrals: opportunities.converted_count || 0,
    conversion_rate: referrals > 0 ? Math.round(((opportunities.converted_count || 0) / referrals) * 100) : 0,
    includes_demo_data: demoCount > 0,
  };
  setCached('public:stats', payload, 30000);
  res.json(payload);
});

router.get('/industries', (_req: Request, res: Response) => {
  const cached = getCached('public:industries');
  if (cached) {
    res.json(cached);
    return;
  }
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT i.*,
              (SELECT COUNT(*) FROM member_profiles mp WHERE mp.industry_id = i.id) AS member_count,
              (SELECT COUNT(*) FROM chapter_members cm WHERE cm.industry_id = i.id AND cm.status = 'active') AS occupied_seats
       FROM industries i
       WHERE i.is_active = 1
       ORDER BY i.sort_order ASC, i.name ASC`
    )
    .all();
  const payload = { industries: rows };
  setCached('public:industries', payload, 60000);
  res.json(payload);
});

router.get('/testimonials', (_req: Request, res: Response) => {
  const cached = getCached('public:testimonials');
  if (cached) {
    res.json(cached);
    return;
  }
  const db = getDb();
  const rows = db
    .prepare('SELECT * FROM testimonials WHERE featured = 1 ORDER BY created_at DESC')
    .all();
  const payload = { testimonials: rows };
  setCached('public:testimonials', payload, 60000);
  res.json(payload);
});

router.get('/success-stories', (_req: Request, res: Response) => {
  const cached = getCached('public:stories');
  if (cached) {
    res.json(cached);
    return;
  }
  const db = getDb();
  const rows = db
    .prepare('SELECT * FROM success_stories ORDER BY featured DESC, created_at DESC')
    .all();
  const payload = { stories: rows };
  setCached('public:stories', payload, 60000);
  res.json(payload);
});

router.get('/settings', (_req: Request, res: Response) => {
  const cached = getCached('public:settings');
  if (cached) {
    res.json(cached);
    return;
  }
  const db = getDb();
  const rows = db.prepare('SELECT key, value FROM platform_settings').all() as Array<{
    key: string;
    value: string;
  }>;
  const settings: Record<string, string> = {};
  for (const r of rows) settings[r.key] = r.value;
  const payload = { settings };
  setCached('public:settings', payload, 60000);
  res.json(payload);
});

const contactSchema = z.object({
  name: z.string().min(2).max(120),
  email: z.string().email().max(180),
  phone: z.string().max(40).optional(),
  company: z.string().max(150).optional(),
  subject: z.string().min(3).max(180),
  message: z.string().min(10).max(2000),
});

router.post('/contact', contactLimiter, validateBody(contactSchema), (req: Request, res: Response) => {
  const { name, email, phone, company, subject, message } = req.body;
  const db = getDb();
  const id = generateId();
  db.prepare(
    `INSERT INTO contact_inquiries (id, name, email, phone, company, subject, message, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'new')`
  ).run(
    id,
    sanitizeText(name, 120),
    email.toLowerCase().trim(),
    sanitizeText(phone, 40) || null,
    sanitizeText(company, 150) || null,
    sanitizeText(subject, 180),
    sanitizeText(message, 2000)
  );
  queueEmail({
    to: email.toLowerCase().trim(),
    subject: 'We received your Tamil Vanigam inquiry',
    body: `Hello ${name},\n\nThank you for contacting Tamil Vanigam regarding "${subject}". Our regional desk will respond within 1 business day.`,
    template: 'contact_ack',
  });
  res.status(201).json({ id, message: 'Thank you for reaching out. Our team will contact you shortly.' });
});

export default router;
