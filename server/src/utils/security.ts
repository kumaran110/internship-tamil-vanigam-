import crypto from 'node:crypto';

export function generateId(): string {
  return crypto.randomUUID();
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, originalHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const original = Buffer.from(originalHex, 'hex');
  if (derived.length !== original.length) return false;
  return crypto.timingSafeEqual(derived, original);
}

export function generateSecureToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString('hex');
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function sanitizeText(input: string | null | undefined, maxLen = 2000): string {
  if (!input) return '';
  return input
    .replace(/\u0000/g, '')
    .trim()
    .slice(0, maxLen);
}

export function generateReferralCode(): string {
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  const yr = new Date().getFullYear().toString().slice(-2);
  return `TV-REF-${yr}-${rand}`;
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

export function calculateProfileCompletion(profile: {
  full_name?: string | null;
  avatar_url?: string | null;
  business_name?: string | null;
  industry_id?: number | null;
  designation?: string | null;
  bio?: string | null;
  services_offered?: string | null;
  location_city?: string | null;
  contact_phone?: string | null;
  website?: string | null;
  linkedin_url?: string | null;
  skills?: string | null;
  business_requirements?: string | null;
  networking_interests?: string | null;
}): number {
  const fields = [
    profile.full_name,
    profile.avatar_url,
    profile.business_name,
    profile.industry_id,
    profile.designation,
    profile.bio,
    profile.services_offered,
    profile.location_city,
    profile.contact_phone,
    profile.website,
    profile.linkedin_url,
    profile.skills,
    profile.business_requirements,
    profile.networking_interests,
  ];
  const filled = fields.filter((v) => v !== null && v !== undefined && String(v).trim().length > 0).length;
  return Math.round((filled / fields.length) * 100);
}
