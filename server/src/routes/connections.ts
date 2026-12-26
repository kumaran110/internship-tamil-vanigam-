import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { getDb } from '../db/connection.js';
import { requireAuth, requireVerifiedEmail } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { generateId, sanitizeText } from '../utils/security.js';
import { notifyUser } from '../utils/notifications.js';

const router = Router();

router.get('/', requireAuth, (req: Request, res: Response) => {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT c.*,
              CASE WHEN c.requester_id = ? THEN c.recipient_id ELSE c.requester_id END AS peer_id,
              CASE WHEN c.requester_id = ? THEN 'outgoing' ELSE 'incoming' END AS direction,
              u.full_name AS peer_name,
              mp.business_name AS peer_business,
              mp.designation AS peer_designation,
              mp.avatar_url AS peer_avatar,
              mp.location_city AS peer_city,
              i.name AS peer_industry,
              ch.name AS peer_chapter,
              CASE WHEN c.status = 'accepted' AND c.contact_shared = 1 THEN mp.contact_email ELSE NULL END AS peer_email,
              CASE WHEN c.status = 'accepted' AND c.contact_shared = 1 THEN mp.contact_phone ELSE NULL END AS peer_phone
       FROM connections c
       JOIN users u ON u.id = CASE WHEN c.requester_id = ? THEN c.recipient_id ELSE c.requester_id END
       LEFT JOIN member_profiles mp ON mp.user_id = u.id
       LEFT JOIN industries i ON i.id = mp.industry_id
       LEFT JOIN chapter_members cm ON cm.user_id = u.id AND cm.status = 'active'
       LEFT JOIN chapters ch ON ch.id = cm.chapter_id
       WHERE c.requester_id = ? OR c.recipient_id = ?
       ORDER BY c.updated_at DESC`
    )
    .all(req.user!.id, req.user!.id, req.user!.id, req.user!.id, req.user!.id);

  res.json({ connections: rows });
});

const requestSchema = z.object({
  recipient_id: z.string().min(1),
  connection_type: z.enum(['network', 'collaboration', 'partnership']).default('network'),
  message: z.string().max(1000).optional(),
  share_contact: z.boolean().default(false),
});

router.post('/', requireAuth, requireVerifiedEmail, validateBody(requestSchema), (req: Request, res: Response) => {
  const { recipient_id, connection_type, message, share_contact } = req.body;
  if (recipient_id === req.user!.id) {
    res.status(400).json({ error: 'Cannot connect with yourself.' });
    return;
  }
  const db = getDb();
  const recipient = db.prepare('SELECT id, full_name FROM users WHERE id = ? AND is_active = 1').get(recipient_id) as
    | { id: string; full_name: string }
    | undefined;
  if (!recipient) {
    res.status(404).json({ error: 'Member not found.' });
    return;
  }

  const existing = db
    .prepare(
      `SELECT id, status FROM connections
       WHERE (requester_id = ? AND recipient_id = ?) OR (requester_id = ? AND recipient_id = ?)`
    )
    .get(req.user!.id, recipient_id, recipient_id, req.user!.id) as { id: string; status: string } | undefined;

  if (existing) {
    res.status(409).json({ error: `A connection record already exists (${existing.status}).` });
    return;
  }

  const id = generateId();
  db.prepare(
    `INSERT INTO connections (id, requester_id, recipient_id, connection_type, message, contact_shared, status)
     VALUES (?, ?, ?, ?, ?, ?, 'pending')`
  ).run(id, req.user!.id, recipient_id, connection_type, sanitizeText(message, 1000) || null, share_contact ? 1 : 0);

  notifyUser({
    userId: recipient_id,
    category: 'connection',
    title: `New ${connection_type} request`,
    body: `${req.user!.full_name} sent you a ${connection_type} request${message ? `: "${sanitizeText(message, 160)}"` : '.'}`,
    link: '/dashboard?tab=connections',
    sendEmail: true,
  });

  res.status(201).json({ id, message: `Connection request sent to ${recipient.full_name}.` });
});

router.patch('/:id', requireAuth, (req: Request, res: Response) => {
  const status = String(req.body?.status || '');
  const contactShared = req.body?.contact_shared;
  const db = getDb();
  const conn = db.prepare('SELECT * FROM connections WHERE id = ?').get(String(req.params.id)) as any;
  if (!conn) {
    res.status(404).json({ error: 'Connection request not found.' });
    return;
  }
  if (conn.requester_id !== req.user!.id && conn.recipient_id !== req.user!.id) {
    res.status(403).json({ error: 'Not authorized.' });
    return;
  }

  let nextStatus = conn.status;
  if (['accepted', 'declined'].includes(status)) {
    if (conn.recipient_id !== req.user!.id) {
      res.status(403).json({ error: 'Only the recipient can accept or decline this request.' });
      return;
    }
    nextStatus = status;
  }
  const nextShared = contactShared !== undefined ? (contactShared ? 1 : 0) : conn.contact_shared;

  db.prepare("UPDATE connections SET status = ?, contact_shared = ?, updated_at = datetime('now') WHERE id = ?").run(
    nextStatus,
    nextShared,
    conn.id
  );

  if (nextStatus === 'accepted' && conn.status !== 'accepted') {
    notifyUser({
      userId: conn.requester_id,
      category: 'connection',
      title: 'Connection Request Accepted',
      body: `${req.user!.full_name} accepted your ${conn.connection_type} request.`,
      link: '/dashboard?tab=connections',
    });
  }

  res.json({ message: 'Connection updated.', status: nextStatus, contact_shared: Boolean(nextShared) });
});

// Direct messaging
router.get('/messages/inbox', requireAuth, (req: Request, res: Response) => {
  const db = getDb();
  const peerId = String(req.query.peer_id || '').trim();

  if (peerId) {
    const thread = db
      .prepare(
        `SELECT m.*, su.full_name AS sender_name, ru.full_name AS recipient_name
         FROM messages m
         JOIN users su ON su.id = m.sender_id
         JOIN users ru ON ru.id = m.recipient_id
         WHERE (m.sender_id = ? AND m.recipient_id = ?) OR (m.sender_id = ? AND m.recipient_id = ?)
         ORDER BY m.created_at ASC`
      )
      .all(req.user!.id, peerId, peerId, req.user!.id);

    db.prepare('UPDATE messages SET is_read = 1 WHERE sender_id = ? AND recipient_id = ? AND is_read = 0').run(
      peerId,
      req.user!.id
    );
    res.json({ messages: thread });
    return;
  }

  const rows = db
    .prepare(
      `SELECT m.*, su.full_name AS sender_name, ru.full_name AS recipient_name
       FROM messages m
       JOIN users su ON su.id = m.sender_id
       JOIN users ru ON ru.id = m.recipient_id
       WHERE m.sender_id = ? OR m.recipient_id = ?
       ORDER BY m.created_at DESC`
    )
    .all(req.user!.id, req.user!.id);

  res.json({ messages: rows });
});

const messageSchema = z.object({
  recipient_id: z.string().min(1),
  subject: z.string().max(150).optional(),
  body: z.string().min(1).max(3000),
});

router.post('/messages', requireAuth, requireVerifiedEmail, validateBody(messageSchema), (req: Request, res: Response) => {
  const { recipient_id, subject, body } = req.body;
  if (recipient_id === req.user!.id) {
    res.status(400).json({ error: 'Cannot message yourself.' });
    return;
  }
  const db = getDb();
  const recipient = db.prepare('SELECT id, full_name FROM users WHERE id = ? AND is_active = 1').get(recipient_id);
  if (!recipient) {
    res.status(404).json({ error: 'Recipient not found.' });
    return;
  }
  const id = generateId();
  db.prepare(
    'INSERT INTO messages (id, sender_id, recipient_id, subject, body, is_read) VALUES (?, ?, ?, ?, ?, 0)'
  ).run(id, req.user!.id, recipient_id, sanitizeText(subject, 150) || null, sanitizeText(body, 3000));

  notifyUser({
    userId: recipient_id,
    category: 'message',
    title: `New Message from ${req.user!.full_name}`,
    body: sanitizeText(body, 140),
    link: '/dashboard?tab=messages',
  });

  res.status(201).json({ id, message: 'Message sent.' });
});

export default router;
