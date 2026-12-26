import { getDb } from '../db/connection.js';
import { generateId } from './security.js';
import { queueEmail } from './email.js';

export type NotificationCategory =
  | 'referral'
  | 'connection'
  | 'meeting'
  | 'event'
  | 'membership'
  | 'renewal'
  | 'announcement'
  | 'message'
  | 'system';

export function notifyUser(params: {
  userId: string;
  category: NotificationCategory;
  title: string;
  body: string;
  link?: string;
  sendEmail?: boolean;
}): string {
  const db = getDb();
  const id = generateId();
  db.prepare(
    `INSERT INTO notifications (id, user_id, category, title, body, link)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(id, params.userId, params.category, params.title, params.body, params.link || null);

  if (params.sendEmail) {
    const user = db.prepare('SELECT email FROM users WHERE id = ?').get(params.userId) as
      | { email: string }
      | undefined;
    if (user?.email) {
      queueEmail({
        to: user.email,
        subject: `[Tamil Vanigam] ${params.title}`,
        body: `${params.body}${params.link ? `\n\nOpen: ${params.link}` : ''}`,
        template: params.category,
      });
    }
  }
  return id;
}
