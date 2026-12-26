import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { getDb } from '../db/connection.js';
import { requireAuth, requireMinRole } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { writeAuditLog } from '../middleware/audit.js';
import { generateId, sanitizeText } from '../utils/security.js';
import { notifyUser } from '../utils/notifications.js';

const router = Router();

router.get('/', (req: Request, res: Response) => {
  const db = getDb();
  const q = String(req.query.q || '').trim().toLowerCase();
  const city = String(req.query.city || '').trim().toLowerCase();
  const region = String(req.query.region || '').trim().toLowerCase();
  const day = String(req.query.day || '').trim().toLowerCase();
  const featured = req.query.featured === '1' || req.query.featured === 'true';

  const clauses: string[] = [];
  const params: Array<string | number> = [];

  if (q) {
    clauses.push('(LOWER(c.name) LIKE ? OR LOWER(c.city) LIKE ? OR LOWER(c.code) LIKE ? OR LOWER(c.region) LIKE ?)');
    const like = `%${q}%`;
    params.push(like, like, like, like);
  }
  if (city) {
    clauses.push('LOWER(c.city) = ?');
    params.push(city);
  }
  if (region) {
    clauses.push('LOWER(c.region) = ?');
    params.push(region);
  }
  if (day) {
    clauses.push('LOWER(c.meeting_day) = ?');
    params.push(day);
  }
  if (featured) {
    clauses.push('c.is_featured = 1');
  }

  const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  const rows = db
    .prepare(
      `SELECT c.*,
              u.full_name AS leader_name,
              u.email AS leader_email,
              (SELECT COUNT(*) FROM chapter_members cm WHERE cm.chapter_id = c.id AND cm.status = 'active') AS member_count,
              (SELECT COUNT(*) FROM referrals r WHERE r.chapter_id = c.id) AS referral_count,
              (SELECT COALESCE(SUM(r.actual_value), 0) FROM referrals r WHERE r.chapter_id = c.id AND r.status IN ('converted', 'closed')) AS business_generated,
              (SELECT COUNT(*) FROM events e WHERE e.chapter_id = c.id AND e.status = 'upcoming') AS upcoming_events_count
       FROM chapters c
       LEFT JOIN users u ON u.id = c.leader_user_id
       ${where}
       ORDER BY c.is_featured DESC, c.name ASC`
    )
    .all(...params);

  // Also return open/occupied industry counts per chapter
  const totalIndustries = (db.prepare('SELECT COUNT(*) as c FROM industries WHERE is_active = 1').get() as { c: number }).c;
  const enriched = rows.map((row: any) => {
    const occupied = db
      .prepare(
        `SELECT i.id, i.name, i.slug
         FROM chapter_members cm
         JOIN industries i ON i.id = cm.industry_id
         WHERE cm.chapter_id = ? AND cm.status = 'active'`
      )
      .all(row.id);
    return {
      ...row,
      occupied_industries: occupied,
      open_categories_count: Math.max(0, totalIndustries - occupied.length),
    };
  });

  res.json({ chapters: enriched });
});

router.get('/:id', (req: Request, res: Response) => {
  const db = getDb();
  const chapter = db
    .prepare(
      `SELECT c.*, u.full_name AS leader_name, u.email AS leader_email, mp.designation AS leader_designation, mp.business_name AS leader_business
       FROM chapters c
       LEFT JOIN users u ON u.id = c.leader_user_id
       LEFT JOIN member_profiles mp ON mp.user_id = u.id
       WHERE c.id = ? OR c.code = ?
       LIMIT 1`
    )
    .get(String(req.params.id), String(req.params.id)) as any;

  if (!chapter) {
    res.status(404).json({ error: 'Chapter not found.' });
    return;
  }

  const members = db
    .prepare(
      `SELECT cm.id, cm.user_id, cm.chapter_role, cm.joined_at, cm.exclusivity_override,
              u.full_name, mp.business_name, mp.designation, mp.avatar_url, mp.location_city,
              i.id AS industry_id, i.name AS industry_name
       FROM chapter_members cm
       JOIN users u ON u.id = cm.user_id
       JOIN industries i ON i.id = cm.industry_id
       LEFT JOIN member_profiles mp ON mp.user_id = u.id
       WHERE cm.chapter_id = ? AND cm.status = 'active'
       ORDER BY CASE WHEN cm.chapter_role LIKE '%President%' THEN 0 WHEN cm.chapter_role != 'Member' THEN 1 ELSE 2 END, u.full_name ASC`
    )
    .all(chapter.id);

  const events = db
    .prepare(
      `SELECT e.*,
              (SELECT COUNT(*) FROM event_registrations er WHERE er.event_id = e.id AND er.rsvp_status IN ('registered','attended')) AS attendee_count
       FROM events e
       WHERE e.chapter_id = ?
       ORDER BY e.start_time ASC`
    )
    .all(chapter.id);

  const meetings = db
    .prepare(
      `SELECT m.*, u.full_name AS speaker_name
       FROM meetings m
       LEFT JOIN users u ON u.id = m.featured_speaker_id
       WHERE m.chapter_id = ?
       ORDER BY m.meeting_date DESC
       LIMIT 10`
    )
    .all(chapter.id);

  const referralStats = db
    .prepare(
      `SELECT COUNT(*) AS total_referrals,
              SUM(CASE WHEN status IN ('converted', 'closed') THEN 1 ELSE 0 END) AS converted_referrals,
              COALESCE(SUM(CASE WHEN status IN ('converted', 'closed') THEN actual_value ELSE 0 END), 0) AS closed_value,
              COALESCE(SUM(estimated_value), 0) AS pipeline_value
       FROM referrals
       WHERE chapter_id = ?`
    )
    .get(chapter.id) as any;

  const occupiedIds = new Set((members as any[]).map((m) => m.industry_id));
  const allIndustries = db.prepare('SELECT id, name, slug, default_exclusive FROM industries WHERE is_active = 1 ORDER BY sort_order').all() as any[];
  const open_industries = allIndustries.filter((i) => !occupiedIds.has(i.id));

  res.json({
    chapter: {
      ...chapter,
      member_count: members.length,
      referral_stats: referralStats,
    },
    members,
    events,
    meetings,
    open_industries,
    all_industries: allIndustries,
  });
});

// Check category exclusivity for chapter + industry
router.get('/:id/exclusivity-check', (req: Request, res: Response) => {
  const industryId = Number(req.query.industry_id);
  if (!industryId) {
    res.status(400).json({ error: 'industry_id query parameter is required.' });
    return;
  }
  const db = getDb();
  const chapter = db.prepare('SELECT id, name, enforce_exclusivity FROM chapters WHERE id = ?').get(String(req.params.id)) as any;
  if (!chapter) {
    res.status(404).json({ error: 'Chapter not found.' });
    return;
  }
  const ind = db.prepare('SELECT id, name, default_exclusive FROM industries WHERE id = ?').get(industryId) as any;
  if (!ind) {
    res.status(404).json({ error: 'Industry not found.' });
    return;
  }
  const occupant = db
    .prepare(
      `SELECT u.full_name, mp.business_name
       FROM chapter_members cm
       JOIN users u ON u.id = cm.user_id
       LEFT JOIN member_profiles mp ON mp.user_id = u.id
       WHERE cm.chapter_id = ? AND cm.industry_id = ? AND cm.status = 'active'
       LIMIT 1`
    )
    .get(chapter.id, industryId) as { full_name: string; business_name: string } | undefined;

  const isExclusive = Number(chapter.enforce_exclusivity) === 1 && Number(ind.default_exclusive) === 1;
  res.json({
    chapter_name: chapter.name,
    industry_name: ind.name,
    enforce_exclusivity: isExclusive,
    seat_taken: Boolean(occupant),
    conflict: isExclusive && Boolean(occupant),
    occupant: occupant || null,
  });
});

// Visitor invitation request
const visitorSchema = z.object({
  visitor_name: z.string().min(2).max(120),
  visitor_email: z.string().email().max(180),
  visitor_phone: z.string().max(40).optional(),
  business_name: z.string().max(150).optional(),
  industry_id: z.number().int().positive().optional(),
  preferred_date: z.string().max(40).optional(),
  notes: z.string().max(1000).optional(),
});

router.post('/:id/visit', validateBody(visitorSchema), (req: Request, res: Response) => {
  const db = getDb();
  const chapter = db.prepare('SELECT id, name, leader_user_id FROM chapters WHERE id = ?').get(String(req.params.id)) as any;
  if (!chapter) {
    res.status(404).json({ error: 'Chapter not found.' });
    return;
  }
  const id = generateId();
  db.prepare(
    `INSERT INTO visitor_invitations (id, chapter_id, invited_by, visitor_name, visitor_email, visitor_phone, business_name, industry_id, preferred_date, notes, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`
  ).run(
    id,
    chapter.id,
    req.user?.id || null,
    sanitizeText(req.body.visitor_name, 120),
    req.body.visitor_email.toLowerCase().trim(),
    sanitizeText(req.body.visitor_phone, 40) || null,
    sanitizeText(req.body.business_name, 150) || null,
    req.body.industry_id || null,
    req.body.preferred_date || null,
    sanitizeText(req.body.notes, 1000) || null
  );
  if (chapter.leader_user_id) {
    notifyUser({
      userId: chapter.leader_user_id,
      category: 'meeting',
      title: `New Visitor Request — ${chapter.name}`,
      body: `${req.body.visitor_name} (${req.body.business_name || 'Guest'}) requested an invitation to visit ${chapter.name}.`,
      link: '/dashboard?tab=meetings',
      sendEmail: true,
    });
  }
  res.status(201).json({ id, message: `Your request to visit ${chapter.name} has been sent to the chapter leadership team.` });
});

// Create chapter (regional_admin / super_admin)
const chapterCreateSchema = z.object({
  code: z.string().min(3).max(24),
  name: z.string().min(3).max(120),
  region: z.string().min(2).max(100),
  city: z.string().min(2).max(100),
  country: z.string().min(2).max(80).default('India'),
  address: z.string().min(5).max(300),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  meeting_day: z.string().min(3).max(20),
  meeting_time: z.string().min(3).max(60),
  meeting_format: z.enum(['In-Person', 'Hybrid', 'Virtual']).default('In-Person'),
  description: z.string().max(1000).optional(),
  leader_user_id: z.string().optional().nullable(),
  enforce_exclusivity: z.boolean().default(true),
  max_members: z.number().int().min(5).max(200).default(50),
  is_featured: z.boolean().default(false),
});

router.post('/', requireMinRole('regional_admin'), validateBody(chapterCreateSchema), (req: Request, res: Response) => {
  const db = getDb();
  const id = generateId();
  db.prepare(
    `INSERT INTO chapters (
       id, code, name, region, city, country, address, latitude, longitude,
       meeting_day, meeting_time, meeting_format, description, leader_user_id,
       enforce_exclusivity, max_members, is_featured, status, is_demo
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', 0)`
  ).run(
    id,
    req.body.code.toUpperCase().trim(),
    sanitizeText(req.body.name, 120),
    sanitizeText(req.body.region, 100),
    sanitizeText(req.body.city, 100),
    sanitizeText(req.body.country, 80),
    sanitizeText(req.body.address, 300),
    req.body.latitude,
    req.body.longitude,
    req.body.meeting_day,
    req.body.meeting_time,
    req.body.meeting_format,
    sanitizeText(req.body.description, 1000) || null,
    req.body.leader_user_id || null,
    req.body.enforce_exclusivity ? 1 : 0,
    req.body.max_members,
    req.body.is_featured ? 1 : 0
  );
  writeAuditLog({
    actorUserId: req.user!.id,
    action: 'CHAPTER_CREATED',
    entityType: 'chapter',
    entityId: id,
    metadata: { code: req.body.code, name: req.body.name },
    ipAddress: req.ip,
  });
  res.status(201).json({ id, message: 'Chapter created successfully.' });
});

router.patch('/:id', requireAuth, requireMinRole('chapter_leader'), (req: Request, res: Response) => {
  const db = getDb();
  const chapter = db.prepare('SELECT * FROM chapters WHERE id = ?').get(String(req.params.id)) as any;
  if (!chapter) {
    res.status(404).json({ error: 'Chapter not found.' });
    return;
  }
  const isAdmin = req.user!.role === 'super_admin' || req.user!.role === 'regional_admin';
  if (!isAdmin && chapter.leader_user_id !== req.user!.id) {
    res.status(403).json({ error: 'You can only update your own chapter.' });
    return;
  }

  const name = req.body.name !== undefined ? sanitizeText(req.body.name, 120) : chapter.name;
  const meeting_day = req.body.meeting_day ?? chapter.meeting_day;
  const meeting_time = req.body.meeting_time ?? chapter.meeting_time;
  const meeting_format = req.body.meeting_format ?? chapter.meeting_format;
  const address = req.body.address !== undefined ? sanitizeText(req.body.address, 300) : chapter.address;
  const description = req.body.description !== undefined ? sanitizeText(req.body.description, 1000) : chapter.description;
  const enforce_exclusivity =
    isAdmin && req.body.enforce_exclusivity !== undefined ? (req.body.enforce_exclusivity ? 1 : 0) : chapter.enforce_exclusivity;
  const is_featured =
    isAdmin && req.body.is_featured !== undefined ? (req.body.is_featured ? 1 : 0) : chapter.is_featured;
  const status = isAdmin && req.body.status ? req.body.status : chapter.status;
  const leader_user_id = isAdmin && req.body.leader_user_id !== undefined ? req.body.leader_user_id : chapter.leader_user_id;

  db.prepare(
    `UPDATE chapters SET name = ?, meeting_day = ?, meeting_time = ?, meeting_format = ?, address = ?, description = ?,
                         enforce_exclusivity = ?, is_featured = ?, status = ?, leader_user_id = ?, updated_at = datetime('now')
     WHERE id = ?`
  ).run(name, meeting_day, meeting_time, meeting_format, address, description, enforce_exclusivity, is_featured, status, leader_user_id, chapter.id);

  writeAuditLog({
    actorUserId: req.user!.id,
    action: 'CHAPTER_UPDATED',
    entityType: 'chapter',
    entityId: chapter.id,
    metadata: { enforce_exclusivity, status, leader_user_id },
    ipAddress: req.ip,
  });
  res.json({ message: 'Chapter updated successfully.' });
});

export default router;
