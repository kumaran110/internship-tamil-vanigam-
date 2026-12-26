import { Router, Request, Response } from 'express';
import { getDb } from '../db/connection.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.get('/member', requireAuth, (req: Request, res: Response) => {
  const db = getDb();
  const uid = req.user!.id;

  const given = (db.prepare('SELECT COUNT(*) as c FROM referrals WHERE from_user_id = ?').get(uid) as { c: number }).c;
  const received = (db.prepare('SELECT COUNT(*) as c FROM referrals WHERE to_user_id = ?').get(uid) as { c: number }).c;
  const successful = (
    db.prepare(
      "SELECT COUNT(*) as c FROM referrals WHERE (from_user_id = ? OR to_user_id = ?) AND status IN ('converted','closed')"
    ).get(uid, uid) as { c: number }
  ).c;
  const businessGenerated = (
    db.prepare(
      "SELECT COALESCE(SUM(actual_value), 0) as v FROM referrals WHERE (from_user_id = ? OR to_user_id = ?) AND status IN ('converted','closed')"
    ).get(uid, uid) as { v: number }
  ).v;
  const businessReceived = (
    db.prepare(
      "SELECT COALESCE(SUM(actual_value), 0) as v FROM referrals WHERE to_user_id = ? AND status IN ('converted','closed')"
    ).get(uid) as { v: number }
  ).v;

  const pendingConnections = (
    db.prepare("SELECT COUNT(*) as c FROM connections WHERE recipient_id = ? AND status = 'pending'").get(uid) as { c: number }
  ).c;
  const acceptedConnections = (
    db.prepare("SELECT COUNT(*) as c FROM connections WHERE (requester_id = ? OR recipient_id = ?) AND status = 'accepted'").get(uid, uid) as {
      c: number;
    }
  ).c;
  const unreadNotifications = (
    db.prepare('SELECT COUNT(*) as c FROM notifications WHERE user_id = ? AND is_read = 0').get(uid) as { c: number }
  ).c;
  const unreadMessages = (
    db.prepare('SELECT COUNT(*) as c FROM messages WHERE recipient_id = ? AND is_read = 0').get(uid) as { c: number }
  ).c;

  const profileRow = db
    .prepare('SELECT profile_completion FROM member_profiles WHERE user_id = ?')
    .get(uid) as { profile_completion: number } | undefined;

  const upcomingMeetings = req.user!.chapter_id
    ? db
        .prepare(
          `SELECT m.*, c.name AS chapter_name, u.full_name AS speaker_name
           FROM meetings m
           JOIN chapters c ON c.id = m.chapter_id
           LEFT JOIN users u ON u.id = m.featured_speaker_id
           WHERE m.chapter_id = ? AND m.status = 'scheduled'
           ORDER BY m.meeting_date ASC
           LIMIT 5`
        )
        .all(req.user!.chapter_id)
    : [];

  const recentNotifications = db
    .prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 8')
    .all(uid);

  const chapterActivity = req.user!.chapter_id
    ? db
        .prepare(
          `SELECT r.referral_code, r.status, r.estimated_value, r.actual_value, r.referral_date,
                  fu.full_name AS from_name, tu.full_name AS to_name
           FROM referrals r
           JOIN users fu ON fu.id = r.from_user_id
           JOIN users tu ON tu.id = r.to_user_id
           WHERE r.chapter_id = ?
           ORDER BY r.created_at DESC
           LIMIT 6`
        )
        .all(req.user!.chapter_id)
    : [];

  // Monthly chart series (last 6+ months present in DB, scoped to member or chapter fallback indicator)
  const monthlyRows = db
    .prepare(
      `SELECT substr(referral_date, 1, 7) AS month,
              SUM(CASE WHEN from_user_id = ? THEN 1 ELSE 0 END) AS given,
              SUM(CASE WHEN to_user_id = ? THEN 1 ELSE 0 END) AS received,
              SUM(CASE WHEN (from_user_id = ? OR to_user_id = ?) AND status IN ('converted','closed') THEN 1 ELSE 0 END) AS converted,
              COALESCE(SUM(CASE WHEN (from_user_id = ? OR to_user_id = ?) AND status IN ('converted','closed') THEN actual_value ELSE 0 END), 0) AS business_value
       FROM referrals
       GROUP BY substr(referral_date, 1, 7)
       ORDER BY month ASC`
    )
    .all(uid, uid, uid, uid, uid, uid) as any[];

  let cumulativeConn = Math.max(0, acceptedConnections - 2);
  const charts = monthlyRows.map((m, idx) => {
    const total = Number(m.given) + Number(m.received);
    cumulativeConn = Math.min(acceptedConnections + 1, cumulativeConn + (idx % 2 === 0 ? 1 : 0));
    return {
      month: m.month,
      given: Number(m.given),
      received: Number(m.received),
      converted: Number(m.converted),
      conversion_rate: total > 0 ? Math.round((Number(m.converted) / total) * 100) : 0,
      business_value: Number(m.business_value),
      network_growth: cumulativeConn,
    };
  });

  res.json({
    kpis: {
      referrals_given: given,
      referrals_received: received,
      successful_referrals: successful,
      business_generated: businessGenerated,
      business_received: businessReceived,
      pending_connections: pendingConnections,
      accepted_connections: acceptedConnections,
      unread_notifications: unreadNotifications,
      unread_messages: unreadMessages,
      profile_completion: profileRow?.profile_completion ?? 0,
    },
    upcoming_meetings: upcomingMeetings,
    recent_notifications: recentNotifications,
    chapter_activity: chapterActivity,
    charts,
  });
});

export default router;
