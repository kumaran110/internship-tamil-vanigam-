import { getDb } from '../db/connection.js';
import { generateId } from './security.js';

export interface EmailPayload {
  to: string;
  subject: string;
  body: string;
  template?: string;
}

/**
 * Records outbound emails into `email_outbox` so verification links,
 * password resets, referral alerts, and approvals are inspectable in local
 * dev (Admin -> Email Outbox) and ready for SMTP wiring in production.
 */
export function queueEmail(payload: EmailPayload): string {
  const db = getDb();
  const id = generateId();
  const status = process.env.SMTP_HOST ? 'sent' : 'queued_local';
  db.prepare(
    `INSERT INTO email_outbox (id, to_email, subject, body_text, template, status)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(id, payload.to, payload.subject, payload.body, payload.template || 'general', status);
  return id;
}
