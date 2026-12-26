import { getDb } from './connection.js';

export function initSchema(): void {
  const db = getDb();

  db.exec(`
    CREATE TABLE IF NOT EXISTS roles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE CHECK (name IN ('visitor', 'member', 'chapter_leader', 'regional_admin', 'super_admin')),
      label TEXT NOT NULL,
      description TEXT
    );

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT NOT NULL,
      full_name TEXT NOT NULL,
      phone TEXT,
      role_id INTEGER NOT NULL REFERENCES roles(id),
      email_verified INTEGER NOT NULL DEFAULT 0,
      email_verify_token_hash TEXT,
      email_verify_otp_hash TEXT,
      verify_otp_attempts INTEGER NOT NULL DEFAULT 0,
      email_verify_last_sent_at TEXT,
      email_verify_expires_at TEXT,
      reset_token_hash TEXT,
      reset_expires_at TEXT,
      failed_login_attempts INTEGER NOT NULL DEFAULT 0,
      locked_until TEXT,
      password_changed_at TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      is_demo INTEGER NOT NULL DEFAULT 0,
      last_login_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_users_role ON users(role_id);

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL UNIQUE,
      expires_at TEXT NOT NULL,
      user_agent TEXT,
      ip_address TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

    CREATE TABLE IF NOT EXISTS industries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      slug TEXT NOT NULL UNIQUE,
      description TEXT,
      icon TEXT DEFAULT 'Briefcase',
      default_exclusive INTEGER NOT NULL DEFAULT 1,
      is_active INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS businesses (
      id TEXT PRIMARY KEY,
      owner_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      business_name TEXT NOT NULL,
      industry_id INTEGER NOT NULL REFERENCES industries(id),
      description TEXT,
      services_offered TEXT,
      website TEXT,
      city TEXT,
      state TEXT,
      country TEXT DEFAULT 'India',
      founded_year INTEGER,
      employee_count TEXT,
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS member_profiles (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      business_id TEXT REFERENCES businesses(id) ON DELETE SET NULL,
      industry_id INTEGER REFERENCES industries(id) ON DELETE SET NULL,
      avatar_url TEXT,
      business_name TEXT,
      designation TEXT,
      bio TEXT,
      services_offered TEXT,
      location_city TEXT,
      location_region TEXT,
      country TEXT DEFAULT 'India',
      contact_email TEXT,
      contact_phone TEXT,
      share_contact_publicly INTEGER NOT NULL DEFAULT 0,
      website TEXT,
      linkedin_url TEXT,
      skills TEXT,
      business_requirements TEXT,
      networking_interests TEXT,
      profile_completion INTEGER NOT NULL DEFAULT 0,
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_profiles_industry ON member_profiles(industry_id);
    CREATE INDEX IF NOT EXISTS idx_profiles_city ON member_profiles(location_city);

    CREATE TABLE IF NOT EXISTS chapters (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      region TEXT NOT NULL,
      city TEXT NOT NULL,
      country TEXT NOT NULL DEFAULT 'India',
      address TEXT NOT NULL,
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      meeting_day TEXT NOT NULL,
      meeting_time TEXT NOT NULL,
      meeting_format TEXT NOT NULL DEFAULT 'In-Person',
      description TEXT,
      leader_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      enforce_exclusivity INTEGER NOT NULL DEFAULT 1,
      max_members INTEGER NOT NULL DEFAULT 50,
      is_featured INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'forming', 'inactive')),
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS chapter_members (
      id TEXT PRIMARY KEY,
      chapter_id TEXT NOT NULL REFERENCES chapters(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      industry_id INTEGER NOT NULL REFERENCES industries(id),
      chapter_role TEXT NOT NULL DEFAULT 'Member',
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'pending', 'paused', 'removed')),
      exclusivity_override INTEGER NOT NULL DEFAULT 0,
      joined_at TEXT NOT NULL DEFAULT (datetime('now')),
      renewal_date TEXT,
      UNIQUE(chapter_id, user_id)
    );
    CREATE INDEX IF NOT EXISTS idx_chapter_members_chapter ON chapter_members(chapter_id, status);

    CREATE TABLE IF NOT EXISTS membership_plans (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      description TEXT,
      price_inr REAL NOT NULL,
      billing_cycle TEXT NOT NULL CHECK (billing_cycle IN ('annual', 'semi_annual', 'quarterly')),
      features_json TEXT NOT NULL,
      is_recommended INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS membership_applications (
      id TEXT PRIMARY KEY,
      user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      applicant_name TEXT NOT NULL,
      applicant_email TEXT NOT NULL,
      applicant_phone TEXT,
      business_name TEXT NOT NULL,
      designation TEXT,
      chapter_id TEXT NOT NULL REFERENCES chapters(id),
      industry_id INTEGER NOT NULL REFERENCES industries(id),
      plan_id TEXT NOT NULL REFERENCES membership_plans(id),
      business_description TEXT,
      website TEXT,
      exclusivity_conflict INTEGER NOT NULL DEFAULT 0,
      exclusivity_override_requested INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted', 'under_review', 'approved', 'rejected', 'withdrawn')),
      reviewer_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      reviewer_notes TEXT,
      reviewed_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS referrals (
      id TEXT PRIMARY KEY,
      referral_code TEXT NOT NULL UNIQUE,
      chapter_id TEXT REFERENCES chapters(id) ON DELETE SET NULL,
      from_user_id TEXT NOT NULL REFERENCES users(id),
      to_user_id TEXT NOT NULL REFERENCES users(id),
      prospect_name TEXT NOT NULL,
      prospect_company TEXT,
      prospect_email TEXT,
      prospect_phone TEXT,
      referral_type TEXT NOT NULL DEFAULT 'warm_intro' CHECK (referral_type IN ('warm_intro', 'tier_1', 'tier_2', 'tier_3')),
      estimated_value REAL NOT NULL DEFAULT 0,
      actual_value REAL NOT NULL DEFAULT 0,
      currency TEXT NOT NULL DEFAULT 'INR',
      status TEXT NOT NULL DEFAULT 'submitted' CHECK (status IN ('new', 'submitted', 'accepted', 'contacted', 'in_progress', 'converted', 'closed', 'rejected')),
      notes TEXT,
      referral_date TEXT NOT NULL DEFAULT (date('now')),
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_referrals_from ON referrals(from_user_id);
    CREATE INDEX IF NOT EXISTS idx_referrals_to ON referrals(to_user_id);
    CREATE INDEX IF NOT EXISTS idx_referrals_status ON referrals(status);

    CREATE TABLE IF NOT EXISTS referral_updates (
      id TEXT PRIMARY KEY,
      referral_id TEXT NOT NULL REFERENCES referrals(id) ON DELETE CASCADE,
      updated_by TEXT NOT NULL REFERENCES users(id),
      from_status TEXT,
      to_status TEXT NOT NULL,
      note TEXT,
      actual_value_recorded REAL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS connections (
      id TEXT PRIMARY KEY,
      requester_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      recipient_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      connection_type TEXT NOT NULL DEFAULT 'network' CHECK (connection_type IN ('network', 'collaboration', 'partnership')),
      message TEXT,
      contact_shared INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(requester_id, recipient_id)
    );

    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      sender_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      recipient_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      subject TEXT,
      body TEXT NOT NULL,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_messages_pair ON messages(sender_id, recipient_id);

    CREATE TABLE IF NOT EXISTS events (
      id TEXT PRIMARY KEY,
      chapter_id TEXT REFERENCES chapters(id) ON DELETE SET NULL,
      title TEXT NOT NULL,
      event_type TEXT NOT NULL CHECK (event_type IN ('chapter_meeting', 'networking', 'workshop', 'summit', 'visitor_day')),
      description TEXT,
      agenda TEXT,
      venue TEXT NOT NULL,
      city TEXT NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      capacity INTEGER NOT NULL DEFAULT 60,
      status TEXT NOT NULL DEFAULT 'upcoming' CHECK (status IN ('upcoming', 'ongoing', 'completed', 'cancelled')),
      created_by TEXT NOT NULL REFERENCES users(id),
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS event_registrations (
      id TEXT PRIMARY KEY,
      event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      rsvp_status TEXT NOT NULL DEFAULT 'registered' CHECK (rsvp_status IN ('invited', 'registered', 'attended', 'declined', 'cancelled')),
      notes TEXT,
      registered_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(event_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS meetings (
      id TEXT PRIMARY KEY,
      chapter_id TEXT NOT NULL REFERENCES chapters(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      meeting_date TEXT NOT NULL,
      start_time TEXT NOT NULL,
      duration_minutes INTEGER NOT NULL DEFAULT 90,
      venue TEXT NOT NULL,
      agenda TEXT,
      featured_speaker_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      status TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'completed', 'cancelled')),
      created_by TEXT NOT NULL REFERENCES users(id),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS visitor_invitations (
      id TEXT PRIMARY KEY,
      chapter_id TEXT NOT NULL REFERENCES chapters(id) ON DELETE CASCADE,
      invited_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      visitor_name TEXT NOT NULL,
      visitor_email TEXT NOT NULL,
      visitor_phone TEXT,
      business_name TEXT,
      industry_id INTEGER REFERENCES industries(id),
      preferred_date TEXT,
      notes TEXT,
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'invited', 'confirmed', 'attended', 'declined')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS favorites (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      target_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (user_id, target_user_id)
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      category TEXT NOT NULL CHECK (category IN ('referral', 'connection', 'meeting', 'event', 'membership', 'renewal', 'announcement', 'message', 'system')),
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      link TEXT,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, is_read);

    CREATE TABLE IF NOT EXISTS email_outbox (
      id TEXT PRIMARY KEY,
      to_email TEXT NOT NULL,
      subject TEXT NOT NULL,
      body_text TEXT NOT NULL,
      template TEXT,
      provider TEXT DEFAULT 'local_outbox',
      error_message TEXT,
      sent_at TEXT,
      status TEXT NOT NULL DEFAULT 'queued_local' CHECK (status IN ('queued_local', 'sent', 'failed')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS payments (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id),
      application_id TEXT REFERENCES membership_applications(id),
      plan_id TEXT NOT NULL REFERENCES membership_plans(id),
      amount_inr REAL NOT NULL,
      currency TEXT NOT NULL DEFAULT 'INR',
      method TEXT NOT NULL DEFAULT 'bank_transfer' CHECK (method IN ('bank_transfer', 'upi_verified', 'cheque', 'gateway_pending', 'manual_admin')),
      reference_no TEXT,
      status TEXT NOT NULL DEFAULT 'pending_confirmation' CHECK (status IN ('pending_confirmation', 'confirmed', 'failed', 'refunded')),
      confirmed_by TEXT REFERENCES users(id),
      confirmed_at TEXT,
      notes TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS testimonials (
      id TEXT PRIMARY KEY,
      author_name TEXT NOT NULL,
      author_role TEXT NOT NULL,
      company_name TEXT NOT NULL,
      chapter_name TEXT,
      quote TEXT NOT NULL,
      impact_highlight TEXT,
      rating INTEGER NOT NULL DEFAULT 5,
      featured INTEGER NOT NULL DEFAULT 1,
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS success_stories (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      summary TEXT NOT NULL,
      story_body TEXT NOT NULL,
      member_name TEXT NOT NULL,
      company_name TEXT NOT NULL,
      industry_name TEXT NOT NULL,
      chapter_name TEXT NOT NULL,
      impact_value REAL NOT NULL DEFAULT 0,
      referrals_count INTEGER NOT NULL DEFAULT 0,
      image_url TEXT,
      featured INTEGER NOT NULL DEFAULT 1,
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS contact_inquiries (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT,
      company TEXT,
      subject TEXT NOT NULL,
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'in_progress', 'resolved')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS platform_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      description TEXT,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      actor_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT,
      metadata_json TEXT,
      ip_address TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at DESC);
  `);

  // Safe idempotent migrations for existing SQLite databases
  const ensureColumn = (table: string, column: string, definition: string) => {
    const cols = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
    if (!cols.some((c) => c.name === column)) {
      db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
    }
  };
  ensureColumn('users', 'email_verify_otp_hash', 'TEXT');
  ensureColumn('users', 'verify_otp_attempts', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn('users', 'email_verify_last_sent_at', 'TEXT');
  ensureColumn('users', 'failed_login_attempts', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn('users', 'locked_until', 'TEXT');
  ensureColumn('users', 'password_changed_at', 'TEXT');
  ensureColumn('email_outbox', 'provider', "TEXT DEFAULT 'local_outbox'");
  ensureColumn('email_outbox', 'error_message', 'TEXT');
  ensureColumn('email_outbox', 'sent_at', 'TEXT');
}
