import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { getDb } from '../db/connection.js';
import { requireAuth, requireMinRole } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { writeAuditLog } from '../middleware/audit.js';
import { generateId, sanitizeText } from '../utils/security.js';
import { notifyUser } from '../utils/notifications.js';

const router = Router();

// List events (public + personalized registration status)
router.get('/', (req: Request, res: Response) => {
  const db = getDb();
  const chapterId = String(req.query.chapter_id || '').trim();
  const eventType = String(req.query.type || '').trim();
  const status = String(req.query.status || '').trim();

  const clauses: string[] = [];
  const params: Array<string> = [];
  if (chapterId) {
    clauses.push('e.chapter_id = ?');
    params.push(chapterId);
  }
  if (eventType) {
    clauses.push('e.event_type = ?');
    params.push(eventType);
  }
  if (status) {
    clauses.push('e.status = ?');
    params.push(status);
  }

  const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  const rows = db
    .prepare(
      `SELECT e.*,
              c.name AS chapter_name,
              u.full_name AS organizer_name,
              (SELECT COUNT(*) FROM event_registrations er WHERE er.event_id = e.id AND er.rsvp_status IN ('registered','attended')) AS registered_count
       FROM events e
       LEFT JOIN chapters c ON c.id = e.chapter_id
       LEFT JOIN users u ON u.id = e.created_by
       ${where}
       ORDER BY e.start_time ASC`
    )
    .all(...params) as any[];

  const myRegs = req.user
    ? new Map(
        (
          db.prepare('SELECT event_id, rsvp_status FROM event_registrations WHERE user_id = ?').all(req.user.id) as Array<{
            event_id: string;
            rsvp_status: string;
          }>
        ).map((r) => [r.event_id, r.rsvp_status])
      )
    : new Map<string, string>();

  const events = rows.map((ev) => ({
    ...ev,
    my_rsvp: myRegs.get(ev.id) || null,
  }));

  res.json({ events });
});

const createEventSchema = z.object({
  chapter_id: z.string().optional().nullable(),
  title: z.string().min(4).max(160),
  event_type: z.enum(['chapter_meeting', 'networking', 'workshop', 'summit', 'visitor_day']),
  description: z.string().max(2000).optional(),
  agenda: z.string().max(2000).optional(),
  venue: z.string().min(3).max(200),
  city: z.string().min(2).max(100),
  start_time: z.string().min(8),
  end_time: z.string().min(8),
  capacity: z.number().int().min(5).max(5000).default(60),
});

router.post('/', requireAuth, requireMinRole('chapter_leader'), validateBody(createEventSchema), (req: Request, res: Response) => {
  const db = getDb();
  const id = generateId();
  const targetChapter = req.body.chapter_id || (req.user!.role === 'chapter_leader' ? req.user!.chapter_id : null);

  db.prepare(
    `INSERT INTO events (id, chapter_id, title, event_type, description, agenda, venue, city, start_time, end_time, capacity, status, created_by, is_demo)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'upcoming', ?, 0)`
  ).run(
    id,
    targetChapter,
    sanitizeText(req.body.title, 160),
    req.body.event_type,
    sanitizeText(req.body.description, 2000) || null,
    sanitizeText(req.body.agenda, 2000) || null,
    sanitizeText(req.body.venue, 200),
    sanitizeText(req.body.city, 100),
    req.body.start_time,
    req.body.end_time,
    req.body.capacity,
    req.user!.id
  );

  // Notify chapter members if scoped to a chapter
  if (targetChapter) {
    const members = db
      .prepare("SELECT user_id FROM chapter_members WHERE chapter_id = ? AND status = 'active' AND user_id != ?")
      .all(targetChapter, req.user!.id) as Array<{ user_id: string }>;
    for (const m of members) {
      notifyUser({
        userId: m.user_id,
        category: 'event',
        title: `New Event: ${req.body.title}`,
        body: `Scheduled at ${req.body.venue}, ${req.body.city}. Register now to reserve your seat.`,
        link: '/events',
      });
    }
  }

  writeAuditLog({
    actorUserId: req.user!.id,
    action: 'EVENT_CREATED',
    entityType: 'event',
    entityId: id,
    metadata: { title: req.body.title, chapter_id: targetChapter },
    ipAddress: req.ip,
  });

  res.status(201).json({ id, message: 'Event published successfully.' });
});

router.post('/:id/rsvp', requireAuth, (req: Request, res: Response) => {
  const db = getDb();
  const event = db.prepare('SELECT id, title, capacity FROM events WHERE id = ?').get(String(req.params.id)) as any;
  if (!event) {
    res.status(404).json({ error: 'Event not found.' });
    return;
  }
  const desired = String(req.body?.rsvp_status || 'registered');
  if (!['registered', 'declined', 'cancelled'].includes(desired)) {
    res.status(400).json({ error: 'Invalid RSVP status.' });
    return;
  }

  if (desired === 'registered') {
    const currentCount = (
      db.prepare("SELECT COUNT(*) as c FROM event_registrations WHERE event_id = ? AND rsvp_status IN ('registered','attended')").get(event.id) as {
        c: number;
      }
    ).c;
    if (currentCount >= event.capacity) {
      res.status(400).json({ error: 'This event has reached capacity.' });
      return;
    }
  }

  const existing = db
    .prepare('SELECT id FROM event_registrations WHERE event_id = ? AND user_id = ?')
    .get(event.id, req.user!.id) as { id: string } | undefined;

  if (existing) {
    db.prepare('UPDATE event_registrations SET rsvp_status = ? WHERE id = ?').run(desired, existing.id);
  } else {
    db.prepare(
      'INSERT INTO event_registrations (id, event_id, user_id, rsvp_status) VALUES (?, ?, ?, ?)'
    ).run(generateId(), event.id, req.user!.id, desired);
  }

  res.json({ message: desired === 'registered' ? `You are registered for ${event.title}.` : 'RSVP updated.', rsvp_status: desired });
});

router.get('/:id/attendees', requireAuth, requireMinRole('chapter_leader'), (req: Request, res: Response) => {
  const db = getDb();
  const attendees = db
    .prepare(
      `SELECT er.*, u.full_name, u.email, mp.business_name
       FROM event_registrations er
       JOIN users u ON u.id = er.user_id
       LEFT JOIN member_profiles mp ON mp.user_id = u.id
       WHERE er.event_id = ?
       ORDER BY er.registered_at ASC`
    )
    .all(String(req.params.id));
  res.json({ attendees });
});

router.patch('/:id/attendance', requireAuth, requireMinRole('chapter_leader'), (req: Request, res: Response) => {
  const { user_id, rsvp_status } = req.body || {};
  if (!user_id || !['registered', 'attended', 'declined', 'cancelled'].includes(rsvp_status)) {
    res.status(400).json({ error: 'Valid user_id and rsvp_status are required.' });
    return;
  }
  const db = getDb();
  db.prepare('UPDATE event_registrations SET rsvp_status = ? WHERE event_id = ? AND user_id = ?').run(
    rsvp_status,
    String(req.params.id),
    user_id
  );
  res.json({ message: 'Attendance updated.' });
});

// Chapter meetings
router.get('/meetings/list', requireAuth, (req: Request, res: Response) => {
  const db = getDb();
  const chapterId = String(req.query.chapter_id || req.user!.chapter_id || '').trim();
  const isAdmin = ['super_admin', 'regional_admin'].includes(req.user!.role);

  const rows =
    isAdmin && !req.query.chapter_id
      ? db
          .prepare(
            `SELECT m.*, c.name AS chapter_name, u.full_name AS speaker_name
             FROM meetings m
             JOIN chapters c ON c.id = m.chapter_id
             LEFT JOIN users u ON u.id = m.featured_speaker_id
             ORDER BY m.meeting_date DESC`
          )
          .all()
      : db
          .prepare(
            `SELECT m.*, c.name AS chapter_name, u.full_name AS speaker_name
             FROM meetings m
             JOIN chapters c ON c.id = m.chapter_id
             LEFT JOIN users u ON u.id = m.featured_speaker_id
             WHERE m.chapter_id = ?
             ORDER BY m.meeting_date DESC`
          )
          .all(chapterId);

  const visitors = db
    .prepare(
      `SELECT vi.*, c.name AS chapter_name, i.name AS industry_name
       FROM visitor_invitations vi
       JOIN chapters c ON c.id = vi.chapter_id
       LEFT JOIN industries i ON i.id = vi.industry_id
       ${isAdmin && !req.query.chapter_id ? '' : 'WHERE vi.chapter_id = ?'}
       ORDER BY vi.created_at DESC
       LIMIT 30`
    )
    .all(...(isAdmin && !req.query.chapter_id ? [] : [chapterId]));

  res.json({ meetings: rows, visitors });
});

const meetingSchema = z.object({
  chapter_id: z.string().min(1),
  title: z.string().min(3).max(160),
  meeting_date: z.string().min(8),
  start_time: z.string().min(3).max(30),
  duration_minutes: z.number().int().min(30).max(480).default(90),
  venue: z.string().min(3).max(200),
  agenda: z.string().max(2000).optional(),
  featured_speaker_id: z.string().optional().nullable(),
});

router.post('/meetings', requireAuth, requireMinRole('chapter_leader'), validateBody(meetingSchema), (req: Request, res: Response) => {
  const db = getDb();
  const id = generateId();
  db.prepare(
    `INSERT INTO meetings (id, chapter_id, title, meeting_date, start_time, duration_minutes, venue, agenda, featured_speaker_id, status, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'scheduled', ?)`
  ).run(
    id,
    req.body.chapter_id,
    sanitizeText(req.body.title, 160),
    req.body.meeting_date,
    req.body.start_time,
    req.body.duration_minutes,
    sanitizeText(req.body.venue, 200),
    sanitizeText(req.body.agenda, 2000) || null,
    req.body.featured_speaker_id || null,
    req.user!.id
  );
  res.status(201).json({ id, message: 'Chapter meeting scheduled.' });
});

export default router;
