import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const serverRoot = path.resolve(__dirname, '..');
const dataDir = process.env.DATA_DIR || path.join(serverRoot, 'data');
const uploadsDir = process.env.UPLOADS_DIR || path.join(serverRoot, 'uploads');

if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

const defaultOrigins = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4000',
];

const configuredOrigins = (process.env.CORS_ORIGINS || '')
  .split(',')
  .map((o) => o.trim().replace(/\/+$/, ''))
  .filter(Boolean);

const appUrl = (process.env.APP_URL || 'http://localhost:5173').replace(/\/+$/, '');
if (appUrl && !configuredOrigins.includes(appUrl)) configuredOrigins.push(appUrl);

const sameSiteEnv = (process.env.COOKIE_SAMESITE || '').toLowerCase();
const cookieSameSite: 'lax' | 'none' | 'strict' =
  sameSiteEnv === 'none' || sameSiteEnv === 'strict' || sameSiteEnv === 'lax'
    ? sameSiteEnv
    : process.env.NODE_ENV === 'production'
      ? 'none'
      : 'lax';

export const config = {
  port: Number(process.env.PORT || 4000),
  host: process.env.HOST || '0.0.0.0',
  nodeEnv: process.env.NODE_ENV || 'development',
  dbPath: process.env.DB_PATH || path.join(dataDir, 'tamil_vanigam.sqlite'),
  uploadsDir,
  sessionCookieName: 'tv_session',
  sessionDurationMs: 1000 * 60 * 60 * 24 * 7, // 7 days
  cookieSecure: process.env.COOKIE_SECURE === 'true' || cookieSameSite === 'none',
  cookieSameSite,
  corsOrigins: Array.from(new Set([...defaultOrigins, ...configuredOrigins])),
  allowVercelPreviews: process.env.ALLOW_VERCEL_PREVIEWS === 'true',
  appUrl,
  brandName: 'Tamil Vanigam',
};
