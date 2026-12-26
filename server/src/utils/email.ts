import nodemailer, { type Transporter } from 'nodemailer';
import { getDb } from '../db/connection.js';
import { escapeHtml, generateId } from './security.js';
import { config } from '../config.js';

export interface EmailPayload {
  to: string;
  subject: string;
  body: string;
  template?: string;
  ctaLabel?: string;
  ctaUrl?: string;
  otpCode?: string;
}

function buildBrandedHtml(payload: EmailPayload): string {
  const safeBody = escapeHtml(payload.body).replace(/\n/g, '<br/>');
  const otpBlock = payload.otpCode
    ? `<div style="margin:24px 0;padding:18px;border-radius:10px;background:#FBF5E8;border:1px solid #D9A441;text-align:center;">
         <div style="font-size:11px;font-weight:700;letter-spacing:0.14em;color:#8a6219;text-transform:uppercase;">Verification Code</div>
         <div style="margin-top:6px;font-size:32px;font-weight:800;letter-spacing:0.28em;color:#101D35;font-family:monospace;">${escapeHtml(payload.otpCode)}</div>
         <div style="margin-top:6px;font-size:11px;color:#64748b;">This code expires in 24 hours. Never share it with anyone.</div>
       </div>`
    : '';
  const ctaBlock =
    payload.ctaLabel && payload.ctaUrl
      ? `<div style="margin:24px 0;text-align:center;">
           <a href="${escapeHtml(payload.ctaUrl)}" style="display:inline-block;background:#2457A7;color:#ffffff;text-decoration:none;font-weight:700;font-size:14px;padding:12px 28px;border-radius:8px;">
             ${escapeHtml(payload.ctaLabel)}
           </a>
         </div>`
      : '';

  return `<!doctype html>
<html>
  <body style="margin:0;padding:0;background:#F4F6FA;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#252B36;">
    <table width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px;">
      <tr>
        <td align="center">
          <table width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #E2E8F0;">
            <tr>
              <td style="background:#101D35;padding:24px 28px;">
                <span style="font-size:18px;font-weight:800;letter-spacing:0.04em;color:#ffffff;">TAMIL <span style="color:#D9A441;">VANIGAM</span></span>
                <div style="font-size:11px;letter-spacing:0.12em;text-transform:uppercase;color:#ABB8CE;margin-top:3px;">Business Network &bull; Security Notification</div>
              </td>
            </tr>
            <tr>
              <td style="padding:28px;">
                <h2 style="margin:0 0 14px;font-size:18px;color:#101D35;">${escapeHtml(payload.subject)}</h2>
                <p style="margin:0;font-size:14px;line-height:1.65;color:#334155;">${safeBody}</p>
                ${otpBlock}
                ${ctaBlock}
                <hr style="border:none;border-top:1px solid #E2E8F0;margin:26px 0 16px;" />
                <p style="margin:0;font-size:11px;line-height:1.5;color:#64748b;">
                  Security notice: Tamil Vanigam will never ask for your password over email or phone.
                  If you did not initiate this request, you can safely ignore this message or secure your account at
                  <a href="${escapeHtml(config.appUrl)}" style="color:#2457A7;">${escapeHtml(config.appUrl)}</a>.
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

let cachedTransporter: Transporter | null = null;

function getSmtpTransporter(): Transporter | null {
  const host = process.env.SMTP_HOST;
  if (!host) return null;
  if (!cachedTransporter) {
    const port = Number(process.env.SMTP_PORT || 587);
    const secure = process.env.SMTP_SECURE === 'true' || port === 465;
    cachedTransporter = nodemailer.createTransport({
      host,
      port,
      secure,
      auth: process.env.SMTP_USER
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS || '' }
        : undefined,
    });
  }
  return cachedTransporter;
}

async function deliverEmail(id: string, payload: EmailPayload): Promise<void> {
  const db = getDb();
  const from = process.env.EMAIL_FROM || 'Tamil Vanigam <no-reply@tamilvanigam.org>';
  const html = buildBrandedHtml(payload);

  // 1. Prefer Resend HTTPS API (works reliably on Render Free Tier where port 25/SMTP may be blocked)
  const resendKey = process.env.RESEND_API_KEY;
  if (resendKey) {
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from,
          to: [payload.to],
          subject: payload.subject,
          text: payload.body,
          html,
        }),
      });
      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`Resend HTTP ${res.status}: ${errText.slice(0, 200)}`);
      }
      db.prepare(
        "UPDATE email_outbox SET status = 'sent', provider = 'resend', sent_at = datetime('now'), error_message = NULL WHERE id = ?"
      ).run(id);
      return;
    } catch (err: any) {
      db.prepare(
        "UPDATE email_outbox SET status = 'failed', provider = 'resend', error_message = ? WHERE id = ?"
      ).run(String(err?.message || err).slice(0, 300), id);
      return;
    }
  }

  // 2. Fallback to SMTP via nodemailer
  const transporter = getSmtpTransporter();
  if (transporter) {
    try {
      await transporter.sendMail({
        from,
        to: payload.to,
        subject: payload.subject,
        text: payload.body,
        html,
      });
      db.prepare(
        "UPDATE email_outbox SET status = 'sent', provider = 'smtp', sent_at = datetime('now'), error_message = NULL WHERE id = ?"
      ).run(id);
      return;
    } catch (err: any) {
      db.prepare(
        "UPDATE email_outbox SET status = 'failed', provider = 'smtp', error_message = ? WHERE id = ?"
      ).run(String(err?.message || err).slice(0, 300), id);
      return;
    }
  }

  // 3. No external mail provider configured — remain inspectable in Admin Email Outbox
  db.prepare("UPDATE email_outbox SET provider = 'local_outbox' WHERE id = ?").run(id);
}

/**
 * Always writes to `email_outbox` for auditability and attempts live delivery
 * asynchronously via Resend API or SMTP when configured via env vars.
 */
export function queueEmail(payload: EmailPayload): string {
  const db = getDb();
  const id = generateId();
  const hasProvider = Boolean(process.env.RESEND_API_KEY || process.env.SMTP_HOST);
  const provider = process.env.RESEND_API_KEY
    ? 'resend'
    : process.env.SMTP_HOST
      ? 'smtp'
      : 'local_outbox';

  db.prepare(
    `INSERT INTO email_outbox (id, to_email, subject, body_text, template, status, provider)
     VALUES (?, ?, ?, ?, ?, 'queued_local', ?)`
  ).run(id, payload.to, payload.subject, payload.body, payload.template || 'general', provider);

  if (hasProvider) {
    deliverEmail(id, payload).catch((err) => {
      console.error('[Tamil Vanigam Email Error]', err?.message || err);
    });
  }
  return id;
}

export function getActiveEmailProvider(): { configured: boolean; provider: 'resend' | 'smtp' | 'local_outbox' } {
  if (process.env.RESEND_API_KEY) return { configured: true, provider: 'resend' };
  if (process.env.SMTP_HOST) return { configured: true, provider: 'smtp' };
  return { configured: false, provider: 'local_outbox' };
}
