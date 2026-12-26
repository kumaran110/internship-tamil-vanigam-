import express, { Request, Response, NextFunction } from 'express';
import compression from 'compression';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

import { config } from './config.js';
import { seedDatabase } from './db/seed.js';
import { attachUser, csrfOriginCheck } from './middleware/auth.js';
import { apiLimiter } from './middleware/rateLimit.js';

import authRoutes from './routes/auth.js';
import publicRoutes from './routes/public.js';
import chaptersRoutes from './routes/chapters.js';
import membersRoutes from './routes/members.js';
import referralsRoutes from './routes/referrals.js';
import connectionsRoutes from './routes/connections.js';
import eventsRoutes from './routes/events.js';
import membershipRoutes from './routes/membership.js';
import dashboardRoutes from './routes/dashboard.js';
import notificationsRoutes from './routes/notifications.js';
import adminRoutes from './routes/admin.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Initialize schema and seed realistic Tamil Vanigam demo records if empty
seedDatabase(false);

const app = express();

app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
        imgSrc: ["'self'", 'data:', 'blob:', 'https://*.tile.openstreetmap.org', 'https://*.onrender.com'],
        connectSrc: ["'self'", ...config.corsOrigins, 'https://api.resend.com'],
        frameAncestors: ["'none'"],
        objectSrc: ["'none'"],
      },
    },
    frameguard: { action: 'deny' },
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    hsts: config.nodeEnv === 'production' ? { maxAge: 31536000, includeSubDomains: true } : false,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      const clean = origin.replace(/\/+$/, '');
      if (config.corsOrigins.includes(clean)) return callback(null, true);
      if (config.allowVercelPreviews && /^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(clean)) {
        return callback(null, true);
      }
      callback(new Error(`Origin ${origin} not allowed by CORS policy.`));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);
app.use(compression({ threshold: 512 }));
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());
app.use(attachUser);
app.use('/api', (req: Request, res: Response, next: NextFunction) => {
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  const isPublicCacheable =
    req.method === 'GET' &&
    (req.path.startsWith('/public/') || req.path === '/membership/plans' || req.path === '/health');
  if (isPublicCacheable && !req.user) {
    res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
  } else {
    res.setHeader('Cache-Control', 'no-store');
  }
  next();
});
app.use('/api', csrfOriginCheck);
app.use('/api', apiLimiter);

// Security contact metadata (RFC 9116)
app.get('/.well-known/security.txt', (_req: Request, res: Response) => {
  res.type('text/plain').send(
    `Contact: mailto:security@tamilvanigam.org\nPreferred-Languages: en, ta\nPolicy: ${config.appUrl}/contact\n`
  );
});

// Uploaded avatars
app.use('/uploads', express.static(config.uploadsDir));

// Health check
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', brand: config.brandName, timestamp: new Date().toISOString() });
});

// REST API routes
app.use('/api/auth', authRoutes);
app.use('/api/public', publicRoutes);
app.use('/api/chapters', chaptersRoutes);
app.use('/api/members', membersRoutes);
app.use('/api/referrals', referralsRoutes);
app.use('/api/connections', connectionsRoutes);
app.use('/api/events', eventsRoutes);
app.use('/api/membership', membershipRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/notifications', notificationsRoutes);
app.use('/api/admin', adminRoutes);

// Production static SPA serving
const clientDist = path.resolve(__dirname, '../../client/dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('*', (req: Request, res: Response, next: NextFunction) => {
    if (req.path.startsWith('/api')) return next();
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

// 404 handler for API routes
app.use('/api/*', (_req: Request, res: Response) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

// Central error handler
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error('[Tamil Vanigam API Error]', err.message);
  res.status(500).json({ error: config.nodeEnv === 'production' ? 'Internal server error' : err.message });
});

app.listen(config.port, config.host, () => {
  console.log(`Tamil Vanigam API running at http://${config.host}:${config.port}`);
});
