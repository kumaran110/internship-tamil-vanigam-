import { Router, Request, Response } from 'express';
import multer from 'multer';
import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { getDb } from '../db/connection.js';
import { config } from '../config.js';
import { requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { writeAuditLog } from '../middleware/audit.js';
import {
  calculateProfileCompletion,
  generateId,
  normalizeSafeUrl,
  sanitizeText,
  verifyImageMagicBytes,
} from '../utils/security.js';

const router = Router();

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, config.uploadsDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safeExt = ['.png', '.jpg', '.jpeg', '.webp'].includes(ext) ? ext : '.png';
    cb(null, `avatar-${generateId()}${safeExt}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (['image/png', 'image/jpeg', 'image/webp'].includes(file.mimetype)) cb(null, true);
    else cb(new Error('Only PNG, JPEG, or WebP images under 2 MB are allowed.'));
  },
});

// Public / authenticated business directory
router.get('/', (req: Request, res: Response) => {
  const db = getDb();
  const q = String(req.query.q || '').trim().toLowerCase();
  const industryId = req.query.industry_id ? Number(req.query.industry_id) : null;
  const city = String(req.query.city || '').trim().toLowerCase();
  const chapterId = String(req.query.chapter_id || '').trim();
  const onlyFavs = req.query.favorites === '1' && Boolean(req.user);

  const clauses = ["u.is_active = 1", "r.name IN ('member', 'chapter_leader', 'regional_admin', 'super_admin')"];
  const params: Array<string | number> = [];

  if (q) {
    clauses.push(
      '(LOWER(u.full_name) LIKE ? OR LOWER(COALESCE(mp.business_name, "")) LIKE ? OR LOWER(COALESCE(mp.services_offered, "")) LIKE ? OR LOWER(COALESCE(mp.skills, "")) LIKE ? OR LOWER(COALESCE(mp.designation, "")) LIKE ?)'
    );
    const like = `%${q}%`;
    params.push(like, like, like, like, like);
  }
  if (industryId) {
    clauses.push('mp.industry_id = ?');
    params.push(industryId);
  }
  if (city) {
    clauses.push('LOWER(COALESCE(mp.location_city, "")) = ?');
    params.push(city);
  }
  if (chapterId) {
    clauses.push('cm.chapter_id = ?');
    params.push(chapterId);
  }
  if (onlyFavs && req.user) {
    clauses.push('EXISTS (SELECT 1 FROM favorites f WHERE f.user_id = ? AND f.target_user_id = u.id)');
    params.push(req.user.id);
  }

  const rows = db
    .prepare(
      `SELECT u.id, u.full_name, u.is_demo, r.name AS role,
              mp.avatar_url, mp.business_name, mp.designation, mp.bio, mp.services_offered,
              mp.location_city, mp.location_region, mp.country, mp.website, mp.linkedin_url,
              mp.skills, mp.business_requirements, mp.networking_interests, mp.profile_completion,
              mp.share_contact_publicly,
              CASE WHEN mp.share_contact_publicly = 1 THEN mp.contact_email ELSE NULL END AS contact_email,
              CASE WHEN mp.share_contact_publicly = 1 THEN mp.contact_phone ELSE NULL END AS contact_phone,
              i.id AS industry_id, i.name AS industry_name, i.slug AS industry_slug,
              cm.chapter_id, c.name AS chapter_name, cm.chapter_role,
              (SELECT COUNT(*) FROM referrals ref WHERE ref.from_user_id = u.id) AS referrals_given,
              (SELECT COUNT(*) FROM referrals ref WHERE ref.to_user_id = u.id AND ref.status IN ('converted','closed')) AS referrals_converted
       FROM users u
       JOIN roles r ON r.id = u.role_id
       LEFT JOIN member_profiles mp ON mp.user_id = u.id
       LEFT JOIN industries i ON i.id = mp.industry_id
       LEFT JOIN chapter_members cm ON cm.user_id = u.id AND cm.status = 'active'
       LEFT JOIN chapters c ON c.id = cm.chapter_id
       WHERE ${clauses.join(' AND ')}
       ORDER BY u.full_name ASC`
    )
    .all(...params) as any[];

  const favIds = req.user
    ? new Set(
        (db.prepare('SELECT target_user_id FROM favorites WHERE user_id = ?').all(req.user.id) as any[]).map(
          (f) => f.target_user_id
        )
      )
    : new Set<string>();

  const members = rows.map((m) => ({
    ...m,
    is_favorite: favIds.has(m.id),
  }));

  res.json({ members });
});

// Smart industry matching suggestions for logged-in member
router.get('/me/matches', requireAuth, (req: Request, res: Response) => {
  const db = getDb();
  const me = db.prepare('SELECT * FROM member_profiles WHERE user_id = ?').get(req.user!.id) as any;
  const reqText = `${me?.business_requirements || ''} ${me?.networking_interests || ''}`.toLowerCase();

  const candidates = db
    .prepare(
      `SELECT u.id, u.full_name, mp.business_name, mp.designation, mp.services_offered, mp.location_city,
              mp.business_requirements, mp.avatar_url, i.name AS industry_name, c.name AS chapter_name
       FROM users u
       JOIN roles r ON r.id = u.role_id
       LEFT JOIN member_profiles mp ON mp.user_id = u.id
       LEFT JOIN industries i ON i.id = mp.industry_id
       LEFT JOIN chapter_members cm ON cm.user_id = u.id AND cm.status = 'active'
       LEFT JOIN chapters c ON c.id = cm.chapter_id
       WHERE u.id != ? AND u.is_active = 1 AND r.name IN ('member', 'chapter_leader', 'regional_admin')
       LIMIT 30`
    )
    .all(req.user!.id) as any[];

  const scored = candidates
    .map((c) => {
      let score = 40;
      const reasonParts: string[] = [];
      if (me?.location_city && c.location_city === me.location_city) {
        score += 25;
        reasonParts.push('Same city');
      }
      if (me?.industry_id && c.industry_name && !reqText.includes(String(c.industry_name).toLowerCase())) {
        score += 15;
        reasonParts.push('Complementary category');
      }
      const cWords = `${c.services_offered || ''} ${c.industry_name || ''}`.toLowerCase().split(/\W+/).filter((w) => w.length > 4);
      const overlap = cWords.filter((w) => reqText.includes(w));
      if (overlap.length > 0) {
        score += Math.min(20, overlap.length * 8);
        reasonParts.push(`Matches "${overlap[0]}"`);
      }
      return {
        ...c,
        match_score: Math.min(98, score),
        match_reason: reasonParts.length > 0 ? reasonParts.join(' · ') : 'Active cross-category partner',
      };
    })
    .sort((a, b) => b.match_score - a.match_score)
    .slice(0, 6);

  res.json({ matches: scored });
});

// Profile Check — detailed verification & completeness audit
router.get('/me/profile-check', requireAuth, (req: Request, res: Response) => {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT u.id, u.email, u.full_name, u.phone, u.email_verified, r.name AS role,
              mp.avatar_url, mp.business_name, mp.designation, mp.bio, mp.services_offered,
              mp.location_city, mp.contact_phone, mp.website, mp.linkedin_url,
              mp.skills, mp.business_requirements, mp.networking_interests, mp.industry_id,
              cm.chapter_id, c.name AS chapter_name
       FROM users u
       JOIN roles r ON r.id = u.role_id
       LEFT JOIN member_profiles mp ON mp.user_id = u.id
       LEFT JOIN chapter_members cm ON cm.user_id = u.id AND cm.status = 'active'
       LEFT JOIN chapters c ON c.id = cm.chapter_id
       WHERE u.id = ?`
    )
    .get(req.user!.id) as any;

  const has = (v: unknown) => v !== null && v !== undefined && String(v).trim().length > 0;
  const checks = [
    {
      key: 'email_verified',
      label: 'Email address verified',
      label_ta: 'மின்னஞ்சல் சரிபார்க்கப்பட்டது',
      passed: Number(row?.email_verified) === 1,
      weight: 15,
      action_link: '/verify-email',
      hint: 'Verify using the 6-digit OTP code or link sent to your inbox.',
    },
    {
      key: 'identity',
      label: 'Full name & business name',
      label_ta: 'முழு பெயர் & வணிகப் பெயர்',
      passed: has(row?.full_name) && has(row?.business_name),
      weight: 10,
      action_link: '/dashboard?tab=profile',
      hint: 'Add your legal/full name and registered business name.',
    },
    {
      key: 'photo',
      label: 'Profile photo uploaded',
      label_ta: 'சுயவிவரப் புகைப்படம்',
      passed: has(row?.avatar_url),
      weight: 10,
      action_link: '/dashboard?tab=profile',
      hint: 'Upload a professional PNG/JPEG/WebP headshot to build trust.',
    },
    {
      key: 'category',
      label: 'Industry category & designation',
      label_ta: 'தொழில் பிரிவு & பதவி',
      passed: has(row?.industry_id) && has(row?.designation),
      weight: 15,
      action_link: '/dashboard?tab=profile',
      hint: 'Select your industry category and leadership role.',
    },
    {
      key: 'description',
      label: 'Business description & services',
      label_ta: 'வணிக விவரம் & சேவைகள்',
      passed: has(row?.bio) && has(row?.services_offered),
      weight: 15,
      action_link: '/dashboard?tab=profile',
      hint: 'Explain what you offer so members know when to refer you.',
    },
    {
      key: 'location_contact',
      label: 'City location & phone number',
      label_ta: 'நகரம் & தொலைபேசி எண்',
      passed: has(row?.location_city) && (has(row?.contact_phone) || has(row?.phone)),
      weight: 10,
      action_link: '/dashboard?tab=profile',
      hint: 'Add your city and preferred business phone number.',
    },
    {
      key: 'presence',
      label: 'Website & LinkedIn profile',
      label_ta: 'இணையதளம் & LinkedIn சுயவிவரம்',
      passed: has(row?.website) && has(row?.linkedin_url),
      weight: 10,
      action_link: '/dashboard?tab=profile',
      hint: 'Link your verified website and LinkedIn URL.',
    },
    {
      key: 'networking',
      label: 'Skills, asks & networking interests',
      label_ta: 'திறன்கள் & வணிக தேவைகள்',
      passed: has(row?.skills) && has(row?.business_requirements) && has(row?.networking_interests),
      weight: 10,
      action_link: '/dashboard?tab=profile',
      hint: 'Tell smart-matching what ideal clients you are seeking.',
    },
    {
      key: 'chapter',
      label: 'Active chapter seat assigned',
      label_ta: 'கிளை உறுப்பினர் இடம்',
      passed: has(row?.chapter_id),
      weight: 5,
      action_link: '/membership',
      hint: 'Join a Tamil Vanigam chapter to lock your exclusive category seat.',
    },
  ];

  const score = checks.reduce((sum, c) => sum + (c.passed ? c.weight : 0), 0);
  const status = score >= 90 && checks[0].passed ? 'verified' : score >= 60 ? 'almost_ready' : 'needs_attention';
  res.json({
    score,
    status,
    verified_badge: status === 'verified',
    passed_count: checks.filter((c) => c.passed).length,
    total_count: checks.length,
    chapter_name: row?.chapter_name || null,
    checks,
  });
});

// Get own full profile
router.get('/me/profile', requireAuth, (req: Request, res: Response) => {
  const db = getDb();
  const profile = db
    .prepare(
      `SELECT u.id, u.email, u.full_name, u.phone, u.email_verified, r.name AS role, r.label AS role_label,
              mp.avatar_url, mp.business_name, mp.designation, mp.bio, mp.services_offered,
              mp.location_city, mp.location_region, mp.country, mp.contact_email, mp.contact_phone,
              mp.share_contact_publicly, mp.website, mp.linkedin_url, mp.skills,
              mp.business_requirements, mp.networking_interests, mp.profile_completion,
              mp.industry_id, i.name AS industry_name,
              cm.chapter_id, c.name AS chapter_name, cm.chapter_role, cm.renewal_date
       FROM users u
       JOIN roles r ON r.id = u.role_id
       LEFT JOIN member_profiles mp ON mp.user_id = u.id
       LEFT JOIN industries i ON i.id = mp.industry_id
       LEFT JOIN chapter_members cm ON cm.user_id = u.id AND cm.status = 'active'
       LEFT JOIN chapters c ON c.id = cm.chapter_id
       WHERE u.id = ?`
    )
    .get(req.user!.id);
  res.json({ profile });
});

const profileUpdateSchema = z.object({
  full_name: z.string().min(2).max(120).optional(),
  phone: z.string().max(40).optional().nullable(),
  business_name: z.string().max(150).optional().nullable(),
  industry_id: z.number().int().positive().optional().nullable(),
  designation: z.string().max(120).optional().nullable(),
  bio: z.string().max(2000).optional().nullable(),
  services_offered: z.string().max(1000).optional().nullable(),
  location_city: z.string().max(100).optional().nullable(),
  location_region: z.string().max(100).optional().nullable(),
  country: z.string().max(80).optional().nullable(),
  contact_email: z.string().email().max(180).optional().nullable(),
  contact_phone: z.string().max(40).optional().nullable(),
  share_contact_publicly: z.boolean().optional(),
  website: z.string().max(250).optional().nullable(),
  linkedin_url: z.string().max(250).optional().nullable(),
  skills: z.string().max(500).optional().nullable(),
  business_requirements: z.string().max(1000).optional().nullable(),
  networking_interests: z.string().max(1000).optional().nullable(),
});

router.patch('/me/profile', requireAuth, validateBody(profileUpdateSchema), (req: Request, res: Response) => {
  const db = getDb();
  const user = db.prepare('SELECT full_name, phone FROM users WHERE id = ?').get(req.user!.id) as any;
  const current = db.prepare('SELECT * FROM member_profiles WHERE user_id = ?').get(req.user!.id) as any;

  const fullName = req.body.full_name !== undefined ? sanitizeText(req.body.full_name, 120) : user.full_name;
  const phone = req.body.phone !== undefined ? sanitizeText(req.body.phone, 40) : user.phone;

  db.prepare("UPDATE users SET full_name = ?, phone = ?, updated_at = datetime('now') WHERE id = ?").run(
    fullName,
    phone || null,
    req.user!.id
  );

  const merged = {
    full_name: fullName,
    avatar_url: current?.avatar_url || null,
    business_name: req.body.business_name !== undefined ? sanitizeText(req.body.business_name, 150) : current?.business_name,
    industry_id: req.body.industry_id !== undefined ? req.body.industry_id : current?.industry_id,
    designation: req.body.designation !== undefined ? sanitizeText(req.body.designation, 120) : current?.designation,
    bio: req.body.bio !== undefined ? sanitizeText(req.body.bio, 2000) : current?.bio,
    services_offered: req.body.services_offered !== undefined ? sanitizeText(req.body.services_offered, 1000) : current?.services_offered,
    location_city: req.body.location_city !== undefined ? sanitizeText(req.body.location_city, 100) : current?.location_city,
    location_region: req.body.location_region !== undefined ? sanitizeText(req.body.location_region, 100) : current?.location_region,
    country: req.body.country !== undefined ? sanitizeText(req.body.country, 80) : current?.country || 'India',
    contact_email: req.body.contact_email !== undefined ? req.body.contact_email : current?.contact_email,
    contact_phone: req.body.contact_phone !== undefined ? sanitizeText(req.body.contact_phone, 40) : current?.contact_phone,
    share_contact_publicly:
      req.body.share_contact_publicly !== undefined ? (req.body.share_contact_publicly ? 1 : 0) : current?.share_contact_publicly || 0,
    website: req.body.website !== undefined ? normalizeSafeUrl(req.body.website) : current?.website,
    linkedin_url: req.body.linkedin_url !== undefined ? normalizeSafeUrl(req.body.linkedin_url) : current?.linkedin_url,
    skills: req.body.skills !== undefined ? sanitizeText(req.body.skills, 500) : current?.skills,
    business_requirements:
      req.body.business_requirements !== undefined ? sanitizeText(req.body.business_requirements, 1000) : current?.business_requirements,
    networking_interests:
      req.body.networking_interests !== undefined ? sanitizeText(req.body.networking_interests, 1000) : current?.networking_interests,
  };

  const completion = calculateProfileCompletion(merged);

  if (current) {
    db.prepare(
      `UPDATE member_profiles
       SET business_name = ?, industry_id = ?, designation = ?, bio = ?, services_offered = ?,
           location_city = ?, location_region = ?, country = ?, contact_email = ?, contact_phone = ?,
           share_contact_publicly = ?, website = ?, linkedin_url = ?, skills = ?,
           business_requirements = ?, networking_interests = ?, profile_completion = ?, updated_at = datetime('now')
       WHERE user_id = ?`
    ).run(
      merged.business_name || null,
      merged.industry_id || null,
      merged.designation || null,
      merged.bio || null,
      merged.services_offered || null,
      merged.location_city || null,
      merged.location_region || null,
      merged.country || 'India',
      merged.contact_email || null,
      merged.contact_phone || null,
      merged.share_contact_publicly,
      merged.website || null,
      merged.linkedin_url || null,
      merged.skills || null,
      merged.business_requirements || null,
      merged.networking_interests || null,
      completion,
      req.user!.id
    );
  } else {
    db.prepare(
      `INSERT INTO member_profiles (
         id, user_id, business_name, industry_id, designation, bio, services_offered,
         location_city, location_region, country, contact_email, contact_phone,
         share_contact_publicly, website, linkedin_url, skills,
         business_requirements, networking_interests, profile_completion
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      generateId(),
      req.user!.id,
      merged.business_name || null,
      merged.industry_id || null,
      merged.designation || null,
      merged.bio || null,
      merged.services_offered || null,
      merged.location_city || null,
      merged.location_region || null,
      merged.country || 'India',
      merged.contact_email || null,
      merged.contact_phone || null,
      merged.share_contact_publicly,
      merged.website || null,
      merged.linkedin_url || null,
      merged.skills || null,
      merged.business_requirements || null,
      merged.networking_interests || null,
      completion
    );
  }

  res.json({ message: 'Profile saved successfully.', profile_completion: completion });
});

router.post('/me/avatar', requireAuth, upload.single('avatar'), (req: Request, res: Response) => {
  if (!req.file) {
    res.status(400).json({ error: 'Please select an image file to upload.' });
    return;
  }
  const fileBuf = fs.readFileSync(req.file.path);
  const detectedType = verifyImageMagicBytes(fileBuf);
  if (!detectedType) {
    fs.unlinkSync(req.file.path);
    writeAuditLog({
      actorUserId: req.user!.id,
      action: 'INVALID_UPLOAD_REJECTED',
      entityType: 'security',
      metadata: { originalname: req.file.originalname, mimetype: req.file.mimetype },
      ipAddress: req.ip,
    });
    res.status(400).json({ error: 'Uploaded file failed image signature verification. Only genuine PNG, JPEG, or WebP images are accepted.' });
    return;
  }
  const avatarUrl = `/uploads/${req.file.filename}`;
  const db = getDb();
  db.prepare("UPDATE member_profiles SET avatar_url = ?, updated_at = datetime('now') WHERE user_id = ?").run(
    avatarUrl,
    req.user!.id
  );
  res.json({ avatar_url: avatarUrl, message: 'Profile photo updated.' });
});

// Toggle favourite business
router.post('/:id/favorite', requireAuth, (req: Request, res: Response) => {
  const targetId = String(req.params.id);
  if (targetId === req.user!.id) {
    res.status(400).json({ error: 'You cannot favorite your own profile.' });
    return;
  }
  const db = getDb();
  const existing = db
    .prepare('SELECT 1 FROM favorites WHERE user_id = ? AND target_user_id = ?')
    .get(req.user!.id, targetId);
  if (existing) {
    db.prepare('DELETE FROM favorites WHERE user_id = ? AND target_user_id = ?').run(req.user!.id, targetId);
    res.json({ is_favorite: false, message: 'Removed from saved businesses.' });
  } else {
    db.prepare('INSERT INTO favorites (user_id, target_user_id) VALUES (?, ?)').run(req.user!.id, targetId);
    res.json({ is_favorite: true, message: 'Saved to favourite businesses.' });
  }
});

// Single member profile view (with privacy & consent checks)
router.get('/:id', (req: Request, res: Response) => {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT u.id, u.full_name, u.is_demo, r.name AS role,
              mp.avatar_url, mp.business_name, mp.designation, mp.bio, mp.services_offered,
              mp.location_city, mp.location_region, mp.country, mp.website, mp.linkedin_url,
              mp.skills, mp.business_requirements, mp.networking_interests, mp.profile_completion,
              mp.share_contact_publicly, mp.contact_email AS raw_email, mp.contact_phone AS raw_phone,
              i.id AS industry_id, i.name AS industry_name,
              cm.chapter_id, c.name AS chapter_name, cm.chapter_role, cm.joined_at,
              (SELECT COUNT(*) FROM referrals ref WHERE ref.from_user_id = u.id) AS referrals_given,
              (SELECT COUNT(*) FROM referrals ref WHERE ref.to_user_id = u.id AND ref.status IN ('converted','closed')) AS referrals_converted
       FROM users u
       JOIN roles r ON r.id = u.role_id
       LEFT JOIN member_profiles mp ON mp.user_id = u.id
       LEFT JOIN industries i ON i.id = mp.industry_id
       LEFT JOIN chapter_members cm ON cm.user_id = u.id AND cm.status = 'active'
       LEFT JOIN chapters c ON c.id = cm.chapter_id
       WHERE u.id = ? AND u.is_active = 1
       LIMIT 1`
    )
    .get(String(req.params.id)) as any;

  if (!row) {
    res.status(404).json({ error: 'Member profile not found.' });
    return;
  }

  let canViewContact = Number(row.share_contact_publicly) === 1;
  let connectionStatus: string | null = null;
  let isFavorite = false;

  if (req.user) {
    if (req.user.id === row.id || ['super_admin', 'regional_admin'].includes(req.user.role)) {
      canViewContact = true;
    }
    const conn = db
      .prepare(
        `SELECT status, contact_shared FROM connections
         WHERE (requester_id = ? AND recipient_id = ?) OR (requester_id = ? AND recipient_id = ?)
         LIMIT 1`
      )
      .get(req.user.id, row.id, row.id, req.user.id) as any;
    if (conn) {
      connectionStatus = conn.status;
      if (conn.status === 'accepted' && Number(conn.contact_shared) === 1) {
        canViewContact = true;
      }
    }
    const fav = db
      .prepare('SELECT 1 FROM favorites WHERE user_id = ? AND target_user_id = ?')
      .get(req.user.id, row.id);
    isFavorite = Boolean(fav);
  }

  res.json({
    member: {
      id: row.id,
      full_name: row.full_name,
      is_demo: row.is_demo,
      role: row.role,
      avatar_url: row.avatar_url,
      business_name: row.business_name,
      designation: row.designation,
      bio: row.bio,
      services_offered: row.services_offered,
      location_city: row.location_city,
      location_region: row.location_region,
      country: row.country,
      website: row.website,
      linkedin_url: row.linkedin_url,
      skills: row.skills,
      business_requirements: row.business_requirements,
      networking_interests: row.networking_interests,
      profile_completion: row.profile_completion,
      industry_id: row.industry_id,
      industry_name: row.industry_name,
      chapter_id: row.chapter_id,
      chapter_name: row.chapter_name,
      chapter_role: row.chapter_role,
      joined_at: row.joined_at,
      referrals_given: row.referrals_given,
      referrals_converted: row.referrals_converted,
      contact_email: canViewContact ? row.raw_email : null,
      contact_phone: canViewContact ? row.raw_phone : null,
      can_view_contact: canViewContact,
      connection_status: connectionStatus,
      is_favorite: isFavorite,
    },
  });
});

export default router;
