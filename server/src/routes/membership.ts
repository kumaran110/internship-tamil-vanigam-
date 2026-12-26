import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { getDb, runInTransaction } from '../db/connection.js';
import { requireAuth, requireMinRole } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { writeAuditLog } from '../middleware/audit.js';
import { generateId, sanitizeText } from '../utils/security.js';
import { notifyUser } from '../utils/notifications.js';
import { queueEmail } from '../utils/email.js';

const router = Router();

router.get('/plans', (_req: Request, res: Response) => {
  const db = getDb();
  const rows = db
    .prepare('SELECT * FROM membership_plans WHERE is_active = 1 ORDER BY price_inr ASC')
    .all() as any[];
  res.json({
    plans: rows.map((p) => ({
      ...p,
      features: JSON.parse(p.features_json || '[]'),
    })),
  });
});

const applySchema = z.object({
  applicant_name: z.string().min(2).max(120),
  applicant_email: z.string().email().max(180),
  applicant_phone: z.string().max(40).optional(),
  business_name: z.string().min(2).max(150),
  designation: z.string().max(120).optional(),
  chapter_id: z.string().min(1),
  industry_id: z.number().int().positive(),
  plan_id: z.string().min(1),
  business_description: z.string().min(10).max(2000),
  website: z.string().max(250).optional(),
  exclusivity_override_requested: z.boolean().default(false),
});

router.post('/apply', validateBody(applySchema), (req: Request, res: Response) => {
  const db = getDb();
  const {
    applicant_name,
    applicant_email,
    applicant_phone,
    business_name,
    designation,
    chapter_id,
    industry_id,
    plan_id,
    business_description,
    website,
    exclusivity_override_requested,
  } = req.body;

  const chapter = db.prepare('SELECT id, name, leader_user_id, enforce_exclusivity FROM chapters WHERE id = ?').get(chapter_id) as any;
  if (!chapter) {
    res.status(404).json({ error: 'Selected chapter does not exist.' });
    return;
  }
  const industry = db.prepare('SELECT id, name, default_exclusive FROM industries WHERE id = ?').get(industry_id) as any;
  if (!industry) {
    res.status(404).json({ error: 'Selected industry does not exist.' });
    return;
  }
  const plan = db.prepare('SELECT id, name, price_inr FROM membership_plans WHERE id = ?').get(plan_id) as any;
  if (!plan) {
    res.status(404).json({ error: 'Selected membership plan does not exist.' });
    return;
  }

  const occupant = db
    .prepare(
      "SELECT id FROM chapter_members WHERE chapter_id = ? AND industry_id = ? AND status = 'active' LIMIT 1"
    )
    .get(chapter.id, industry.id);

  const conflict =
    Number(chapter.enforce_exclusivity) === 1 &&
    Number(industry.default_exclusive) === 1 &&
    Boolean(occupant);

  if (conflict && !exclusivity_override_requested) {
    res.status(409).json({
      error: `The "${industry.name}" seat is currently held in ${chapter.name}. You may choose another chapter or request an administrator exclusivity override.`,
      exclusivity_conflict: true,
    });
    return;
  }

  const appId = generateId();
  db.prepare(
    `INSERT INTO membership_applications (
       id, user_id, applicant_name, applicant_email, applicant_phone, business_name, designation,
       chapter_id, industry_id, plan_id, business_description, website,
       exclusivity_conflict, exclusivity_override_requested, status
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'submitted')`
  ).run(
    appId,
    req.user?.id || null,
    sanitizeText(applicant_name, 120),
    applicant_email.toLowerCase().trim(),
    sanitizeText(applicant_phone, 40) || null,
    sanitizeText(business_name, 150),
    sanitizeText(designation, 120) || null,
    chapter.id,
    industry.id,
    plan.id,
    sanitizeText(business_description, 2000),
    sanitizeText(website, 250) || null,
    conflict ? 1 : 0,
    exclusivity_override_requested ? 1 : 0
  );

  // Notify applicant email outbox
  queueEmail({
    to: applicant_email.toLowerCase().trim(),
    subject: `Membership Application Received — ${chapter.name}`,
    body: `Dear ${applicant_name},\n\nThank you for applying to ${chapter.name} (${industry.name}) under the ${plan.name} plan (₹${Number(plan.price_inr).toLocaleString('en-IN')}).\nNo payment will be charged until your application is approved and you explicitly confirm payment.\n\nReference ID: ${appId}`,
    template: 'membership_application',
  });

  if (chapter.leader_user_id) {
    notifyUser({
      userId: chapter.leader_user_id,
      category: 'membership',
      title: `New Application: ${business_name}`,
      body: `${applicant_name} applied for the ${industry.name} seat in ${chapter.name}.`,
      link: '/admin?tab=applications',
    });
  }

  const admins = db
    .prepare("SELECT u.id FROM users u JOIN roles r ON r.id = u.role_id WHERE r.name = 'super_admin'")
    .all() as Array<{ id: string }>;
  for (const a of admins) {
    notifyUser({
      userId: a.id,
      category: 'membership',
      title: `Membership Application (${chapter.name})`,
      body: `${applicant_name} — ${business_name} (${industry.name})${conflict ? ' [Exclusivity Override Requested]' : ''}.`,
      link: '/admin?tab=applications',
    });
  }

  res.status(201).json({
    id: appId,
    exclusivity_conflict: conflict,
    message:
      'Application submitted successfully! No payment has been processed. Our chapter leadership will review your application and contact you.',
  });
});

// Own applications & membership status
router.get('/my', requireAuth, (req: Request, res: Response) => {
  const db = getDb();
  const memberships = db
    .prepare(
      `SELECT cm.*, c.name AS chapter_name, c.city, c.meeting_day, c.meeting_time, i.name AS industry_name
       FROM chapter_members cm
       JOIN chapters c ON c.id = cm.chapter_id
       JOIN industries i ON i.id = cm.industry_id
       WHERE cm.user_id = ?`
    )
    .all(req.user!.id);

  const applications = db
    .prepare(
      `SELECT ma.*, c.name AS chapter_name, i.name AS industry_name, mp.name AS plan_name, mp.price_inr
       FROM membership_applications ma
       JOIN chapters c ON c.id = ma.chapter_id
       JOIN industries i ON i.id = ma.industry_id
       JOIN membership_plans mp ON mp.id = ma.plan_id
       WHERE ma.user_id = ? OR LOWER(ma.applicant_email) = LOWER(?)
       ORDER BY ma.created_at DESC`
    )
    .all(req.user!.id, req.user!.email);

  const payments = db
    .prepare(
      `SELECT p.*, mp.name AS plan_name
       FROM payments p
       JOIN membership_plans mp ON mp.id = p.plan_id
       WHERE p.user_id = ?
       ORDER BY p.created_at DESC`
    )
    .all(req.user!.id);

  res.json({ memberships, applications, payments });
});

// Record an explicit manual payment confirmation request (never auto-charges!)
const paymentRequestSchema = z.object({
  plan_id: z.string().min(1),
  application_id: z.string().optional().nullable(),
  method: z.enum(['bank_transfer', 'upi_verified', 'cheque']),
  reference_no: z.string().min(4).max(100),
  explicit_confirmation: z.literal(true),
  notes: z.string().max(500).optional(),
});

router.post('/payments/confirm-request', requireAuth, validateBody(paymentRequestSchema), (req: Request, res: Response) => {
  const db = getDb();
  const plan = db.prepare('SELECT id, name, price_inr FROM membership_plans WHERE id = ?').get(req.body.plan_id) as any;
  if (!plan) {
    res.status(404).json({ error: 'Plan not found.' });
    return;
  }
  const id = generateId();
  db.prepare(
    `INSERT INTO payments (id, user_id, application_id, plan_id, amount_inr, method, reference_no, status, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'pending_confirmation', ?)`
  ).run(
    id,
    req.user!.id,
    req.body.application_id || null,
    plan.id,
    plan.price_inr,
    req.body.method,
    sanitizeText(req.body.reference_no, 100),
    sanitizeText(req.body.notes, 500) || 'Submitted by member for manual treasury verification.'
  );
  res.status(201).json({
    id,
    message: 'Payment reference recorded for manual treasury verification. No automatic charge was performed.',
  });
});

// Review application (chapter leader for own chapter, regional/super admin for all)
router.patch('/applications/:id/review', requireAuth, requireMinRole('chapter_leader'), (req: Request, res: Response) => {
  const db = getDb();
  const { status, reviewer_notes, grant_override } = req.body || {};
  if (!['under_review', 'approved', 'rejected'].includes(status)) {
    res.status(400).json({ error: 'Invalid status.' });
    return;
  }

  const app = db
    .prepare(
      `SELECT ma.*, c.name AS chapter_name, c.leader_user_id, c.enforce_exclusivity, i.name AS industry_name, i.default_exclusive
       FROM membership_applications ma
       JOIN chapters c ON c.id = ma.chapter_id
       JOIN industries i ON i.id = ma.industry_id
       WHERE ma.id = ?`
    )
    .get(String(req.params.id)) as any;

  if (!app) {
    res.status(404).json({ error: 'Application not found.' });
    return;
  }

  const isAdmin = ['super_admin', 'regional_admin'].includes(req.user!.role);
  if (!isAdmin && app.leader_user_id !== req.user!.id) {
    res.status(403).json({ error: 'Only admins or the chapter leader can review this application.' });
    return;
  }

  runInTransaction(() => {
    db.prepare(
      `UPDATE membership_applications
       SET status = ?, reviewer_user_id = ?, reviewer_notes = ?, reviewed_at = datetime('now')
       WHERE id = ?`
    ).run(status, req.user!.id, sanitizeText(reviewer_notes, 1000) || null, app.id);

    if (status === 'approved' && app.user_id) {
      const renewalDate = new Date(Date.now() + 1000 * 60 * 60 * 24 * 365).toISOString().slice(0, 10);
      db.prepare(
        `INSERT OR REPLACE INTO chapter_members (id, chapter_id, user_id, industry_id, chapter_role, status, exclusivity_override, renewal_date)
         VALUES (?, ?, ?, ?, 'Member', 'active', ?, ?)`
      ).run(generateId(), app.chapter_id, app.user_id, app.industry_id, grant_override ? 1 : 0, renewalDate);

      // Upgrade visitor role -> member
      const memberRole = db.prepare("SELECT id FROM roles WHERE name = 'member'").get() as { id: number };
      db.prepare(
        `UPDATE users SET role_id = ? WHERE id = ? AND role_id = (SELECT id FROM roles WHERE name = 'visitor')`
      ).run(memberRole.id, app.user_id);

      notifyUser({
        userId: app.user_id,
        category: 'membership',
        title: `Welcome to ${app.chapter_name}!`,
        body: `Your membership application for ${app.business_name} (${app.industry_name}) has been approved.`,
        link: '/dashboard?tab=membership',
        sendEmail: true,
      });
    } else if (status === 'rejected' && app.user_id) {
      notifyUser({
        userId: app.user_id,
        category: 'membership',
        title: `Application Update — ${app.chapter_name}`,
        body: reviewer_notes || `Your application was not approved at this time. Contact our regional desk for alternatives.`,
        link: '/dashboard?tab=membership',
        sendEmail: true,
      });
    }
  });

  if (!app.user_id) {
    queueEmail({
      to: app.applicant_email,
      subject: `Tamil Vanigam Application ${status.toUpperCase()} — ${app.chapter_name}`,
      body: `Dear ${app.applicant_name},\n\nYour application status is now: ${status}.\nNotes: ${reviewer_notes || 'None'}`,
      template: 'membership_review',
    });
  }

  writeAuditLog({
    actorUserId: req.user!.id,
    action: `APPLICATION_${status.toUpperCase()}`,
    entityType: 'membership_application',
    entityId: app.id,
    metadata: { chapter: app.chapter_name, industry: app.industry_name, grant_override: Boolean(grant_override) },
    ipAddress: req.ip,
  });

  res.json({ message: `Application marked as ${status}.` });
});

export default router;
