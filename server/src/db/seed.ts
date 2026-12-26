import { getDb } from './connection.js';
import { initSchema } from './schema.js';
import {
  calculateProfileCompletion,
  generateId,
  hashPassword,
} from '../utils/security.js';

export function seedDatabase(force = false): void {
  initSchema();
  const db = getDb();

  const existingRoles = db.prepare('SELECT COUNT(*) as count FROM roles').get() as { count: number };
  if (existingRoles.count > 0 && !force) {
    const existingUsers = db.prepare('SELECT COUNT(*) as count FROM users').get() as { count: number };
    if (existingUsers.count > 0) {
      return;
    }
  }

  // Roles
  const roleStmt = db.prepare(
    'INSERT OR IGNORE INTO roles (name, label, description) VALUES (?, ?, ?)'
  );
  const roles = [
    ['visitor', 'Visitor', 'Prospective entrepreneur browsing chapters and events'],
    ['member', 'Member', 'Active chapter member exchanging referrals and connections'],
    ['chapter_leader', 'Chapter Leader', 'President or leadership coordinator managing a chapter'],
    ['regional_admin', 'Regional Administrator', 'Administrator overseeing chapters across a region'],
    ['super_admin', 'Super Administrator', 'Full platform administrator with governance permissions'],
  ];
  for (const r of roles) roleStmt.run(...r);

  const getRoleId = (name: string) =>
    (db.prepare('SELECT id FROM roles WHERE name = ?').get(name) as { id: number }).id;

  // Industries (10 core categories)
  const indStmt = db.prepare(
    'INSERT OR IGNORE INTO industries (name, slug, description, icon, default_exclusive, sort_order) VALUES (?, ?, ?, ?, ?, ?)'
  );
  const industries = [
    ['Technology', 'technology', 'Software engineering, cloud, AI, SaaS, and IT consulting', 'Cpu', 1, 1],
    ['Healthcare', 'healthcare', 'Hospitals, diagnostics, biotech, wellness, and medical devices', 'HeartPulse', 1, 2],
    ['Education', 'education', 'EdTech, higher education, executive coaching, and skilling', 'GraduationCap', 1, 3],
    ['Finance', 'finance', 'Chartered accountancy, wealth advisory, lending, and insurance', 'Landmark', 1, 4],
    ['Real Estate', 'real-estate', 'Commercial development, architecture, interiors, and brokerage', 'Building2', 1, 5],
    ['Manufacturing', 'manufacturing', 'Precision engineering, textiles, automotive, and industrial goods', 'Factory', 1, 6],
    ['Marketing', 'marketing', 'Brand strategy, digital marketing, PR, and creative production', 'Megaphone', 1, 7],
    ['Legal Services', 'legal-services', 'Corporate law, IP, compliance, and dispute resolution', 'Scale', 1, 8],
    ['Consulting', 'consulting', 'Management, HR, supply chain, and sustainability advisory', 'Briefcase', 1, 9],
    ['Other Industries', 'other-industries', 'Hospitality, logistics, agri-business, energy, and retail', 'Globe2', 0, 10],
  ];
  for (const i of industries) indStmt.run(...i);

  const getIndustryId = (slug: string) =>
    (db.prepare('SELECT id FROM industries WHERE slug = ?').get(slug) as { id: number }).id;

  // Platform settings
  const settingsStmt = db.prepare(
    'INSERT OR IGNORE INTO platform_settings (key, value, description) VALUES (?, ?, ?)'
  );
  const settings = [
    ['brand_name', 'Tamil Vanigam', 'Public brand name displayed across the platform'],
    ['tagline', 'Trusted Networks. Shared Growth.', 'Primary brand tagline'],
    ['default_exclusivity', 'true', 'Enforce one active member per industry per chapter by default'],
    ['allow_exclusivity_override', 'true', 'Allow administrators to approve dual-category seats'],
    ['support_email', 'desk@tamilvanigam.org', 'Primary support email address'],
    ['support_phone', '+91 44 4892 7100', 'Primary phone number'],
    ['hq_address', 'Module 402, Guindy Business Towers, Anna Salai, Chennai 600032, Tamil Nadu', 'Global headquarters address'],
    ['demo_notice', 'true', 'Display transparent demo-data indicator on seeded records'],
  ];
  for (const s of settings) settingsStmt.run(...s);

  // Membership plans
  const planCount = (db.prepare('SELECT COUNT(*) as c FROM membership_plans').get() as { c: number }).c;
  let planAnnualId = '';
  let planGrowthId = '';
  let planEnterpriseId = '';
  if (planCount === 0) {
    planAnnualId = generateId();
    planGrowthId = generateId();
    planEnterpriseId = generateId();
    const pStmt = db.prepare(
      `INSERT INTO membership_plans (id, code, name, description, price_inr, billing_cycle, features_json, is_recommended)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    );
    pStmt.run(
      planGrowthId,
      'TV-FOUNDATION',
      'Chapter Associate',
      'Ideal for emerging founders joining their first local Tamil Vanigam chapter.',
      18000,
      'semi_annual',
      JSON.stringify([
        'Exclusive industry seat in 1 home chapter',
        'Weekly structured breakfast meeting access',
        'Digital referral submission & tracking',
        'Searchable business directory profile',
        'Direct messaging with chapter peers',
      ]),
      0
    );
    pStmt.run(
      planAnnualId,
      'TV-ANNUAL',
      'Executive Member',
      'Our flagship annual membership for growth-focused business owners and leaders.',
      32000,
      'annual',
      JSON.stringify([
        'Exclusive industry seat in your home chapter',
        'Priority referral matching across all regions',
        'Cross-chapter visitor passes (up to 6/year)',
        'Member dashboard analytics & ROI tracking',
        '2 Featured Business Spotlight presentations',
        'Annual Tamil Vanigam Leadership Summit pass',
      ]),
      1
    );
    pStmt.run(
      planEnterpriseId,
      'TV-PATRON',
      'Global Patron',
      'Designed for multi-city enterprises seeking regional and diaspora partnerships.',
      65000,
      'annual',
      JSON.stringify([
        'Everything in Executive Member',
        'Cross-regional directory & priority spotlight',
        'Dedicated Regional Admin introductions',
        'Keynote panel eligibility at quarterly summits',
        'Unlimited guest invitations across chapters',
        'Advisory roundtable & export delegation access',
      ]),
      0
    );
  } else {
    planAnnualId = (db.prepare("SELECT id FROM membership_plans WHERE code = 'TV-ANNUAL'").get() as { id: string }).id;
    planGrowthId = (db.prepare("SELECT id FROM membership_plans WHERE code = 'TV-FOUNDATION'").get() as { id: string }).id;
    planEnterpriseId = (db.prepare("SELECT id FROM membership_plans WHERE code = 'TV-PATRON'").get() as { id: string }).id;
  }

  // Demo Users
  const demoPassHash = hashPassword('Demo@2026!');
  const userSeed = [
    {
      key: 'admin',
      email: 'admin@tamilvanigam.org',
      name: 'Aravindhan Sundaram',
      phone: '+91 98401 10001',
      role: 'super_admin',
      business: 'Tamil Vanigam Governance Council',
      designation: 'Chief Network Officer',
      industry: 'consulting',
      city: 'Chennai',
      region: 'Tamil Nadu North',
      country: 'India',
      bio: 'Leading platform governance, chapter excellence, and global expansion initiatives for Tamil Vanigam.',
      services: 'Ecosystem governance, regional partnerships, executive advisory',
      skills: 'Strategic Alliances, Governance, Business Scaling',
      requirements: 'Chapter founding partners in Tier-2 hubs and GCC region',
      interests: 'Global diaspora trade, SME digitization',
      website: 'https://tamilvanigam.org',
      linkedin: 'https://linkedin.com/in/aravindhan-sundaram',
    },
    {
      key: 'regional',
      email: 'regional@tamilvanigam.org',
      name: 'Meenakshi Krishnan',
      phone: '+91 98401 10002',
      role: 'regional_admin',
      business: 'Dakshin Enterprise Advisors',
      designation: 'Regional Director — South India',
      industry: 'consulting',
      city: 'Coimbatore',
      region: 'Tamil Nadu West',
      country: 'India',
      bio: 'Overseeing 6+ high-performing chapters across Coimbatore, Salem, Madurai, and Trichy with a focus on referral quality.',
      services: 'Business strategy, chapter leadership coaching, operational readiness',
      skills: 'Leadership Coaching, Growth Strategy, P&L Review',
      requirements: 'Manufacturing & healthcare founders seeking export linkages',
      interests: 'Women-led enterprises, regional trade corridors',
      website: 'https://dakshinadvisors.example',
      linkedin: 'https://linkedin.com/in/meenakshi-krishnan',
    },
    {
      key: 'leader_chn',
      email: 'karthik@tamilvanigam.org',
      name: 'Karthikeyan Natarajan',
      phone: '+91 98401 20001',
      role: 'chapter_leader',
      business: 'Aruvi Cloud Systems',
      designation: 'Founder & Managing Director',
      industry: 'technology',
      city: 'Chennai',
      region: 'Tamil Nadu North',
      country: 'India',
      bio: 'Cloud architecture and enterprise SaaS partner helping mid-market manufacturers and hospitals modernize operations.',
      services: 'Cloud migration, custom ERP, cybersecurity audits, AI workflow automation',
      skills: 'AWS, Azure, Enterprise SaaS, Digital Transformation',
      requirements: 'Mid-sized factories, diagnostic chains, and logistics firms modernizing legacy systems',
      interests: 'B2B SaaS, industrial IoT, mentoring technical founders',
      website: 'https://aruvicloud.example',
      linkedin: 'https://linkedin.com/in/karthikeyan-natarajan',
    },
    {
      key: 'leader_cbe',
      email: 'priya@tamilvanigam.org',
      name: 'Priya Venkatesh',
      phone: '+91 98401 20002',
      role: 'chapter_leader',
      business: 'Kovai Precision Works',
      designation: 'Director of Operations',
      industry: 'manufacturing',
      city: 'Coimbatore',
      region: 'Tamil Nadu West',
      country: 'India',
      bio: 'ISO-certified CNC components and EV subsystem manufacturer serving automotive and aerospace OEMs globally.',
      services: 'CNC machining, aluminum die casting, EV bracket fabrication, export QA',
      skills: 'Lean Manufacturing, ISO 9001, Export Compliance, CAD/CAM',
      requirements: 'Tier-1 automotive buyers, solar hardware OEMs, industrial distributors',
      interests: 'Clean mobility, Germany/EU export channels',
      website: 'https://kovaiprecision.example',
      linkedin: 'https://linkedin.com/in/priya-venkatesh',
    },
    {
      key: 'm1',
      email: 'senthil@tamilvanigam.org',
      name: 'Senthil Murugan',
      phone: '+91 98401 30001',
      role: 'member',
      business: 'Nalam Diagnostics & Health',
      designation: 'Chief Executive Officer',
      industry: 'healthcare',
      city: 'Chennai',
      region: 'Tamil Nadu North',
      country: 'India',
      bio: 'NABH-accredited multi-center diagnostic network offering preventive corporate health screenings across Chennai.',
      services: 'Corporate health checkups, home sample collection, radiology, pathology',
      skills: 'Healthcare Operations, Preventive Medicine, Corporate Wellness',
      requirements: 'HR heads of IT parks, manufacturing plants, and educational campuses',
      interests: 'Preventive diagnostics, health-tech partnerships',
      website: 'https://nalamhealth.example',
      linkedin: 'https://linkedin.com/in/senthil-murugan',
    },
    {
      key: 'm2',
      email: 'anitha@tamilvanigam.org',
      name: 'Anitha Balasubramanian',
      phone: '+91 98401 30002',
      role: 'member',
      business: 'Bala & Associates Chartered Accountants',
      designation: 'Senior Partner',
      industry: 'finance',
      city: 'Chennai',
      region: 'Tamil Nadu North',
      country: 'India',
      bio: 'Chartered accountancy and CFO advisory firm guiding high-growth SMEs through GST, audits, and fundraising.',
      services: 'Virtual CFO, tax structuring, FEMA/FDI compliance, statutory audit, fundraising prep',
      skills: 'Corporate Taxation, Valuation, M&A Advisory, GST',
      requirements: 'Funded startups, exporters, and family businesses scaling past ₹25 Cr turnover',
      interests: 'Cross-border taxation, founder wealth preservation',
      website: 'https://balaassociates.example',
      linkedin: 'https://linkedin.com/in/anitha-bala',
    },
    {
      key: 'm3',
      email: 'vignesh@tamilvanigam.org',
      name: 'Vignesh Rajendran',
      phone: '+91 98401 30003',
      role: 'member',
      business: 'Marutham Spaces & Realty',
      designation: 'Managing Partner',
      industry: 'real-estate',
      city: 'Chennai',
      region: 'Tamil Nadu North',
      country: 'India',
      bio: 'Commercial real estate advisory specializing in Grade-A offices, warehousing corridors, and industrial land.',
      services: 'Commercial leasing, built-to-suit warehousing, office fit-outs, land advisory',
      skills: 'Commercial Brokerage, Lease Negotiation, Site Feasibility',
      requirements: 'Growing IT firms, 3PL operators, and retail chains expanding in Tamil Nadu',
      interests: 'Green buildings, sustainable industrial parks',
      website: 'https://maruthamspaces.example',
      linkedin: 'https://linkedin.com/in/vignesh-rajendran',
    },
    {
      key: 'm4',
      email: 'divya@tamilvanigam.org',
      name: 'Divya Subramanian',
      phone: '+91 98401 30004',
      role: 'member',
      business: 'Kurinji Brand Collective',
      designation: 'Creative Director',
      industry: 'marketing',
      city: 'Chennai',
      region: 'Tamil Nadu North',
      country: 'India',
      bio: 'B2B brand identity, performance marketing, and corporate storytelling studio powering ambitious South Indian brands.',
      services: 'Brand identity, LinkedIn demand gen, corporate websites, product films',
      skills: 'Brand Strategy, Performance Ads, Content Direction, UI/UX',
      requirements: 'D2C brands, SaaS founders, and real estate developers planning launches',
      interests: 'Design systems, regional consumer insights',
      website: 'https://kurinjibrand.example',
      linkedin: 'https://linkedin.com/in/divya-subramanian',
    },
    {
      key: 'm5',
      email: 'raghav@tamilvanigam.org',
      name: 'Raghavan Iyengar',
      phone: '+91 98401 30005',
      role: 'member',
      business: 'Vetri Corporate Chambers',
      designation: 'Founding Advocate',
      industry: 'legal-services',
      city: 'Coimbatore',
      region: 'Tamil Nadu West',
      country: 'India',
      bio: 'Corporate legal counsel focused on shareholder agreements, trademark/IP protection, and international trade contracts.',
      services: 'Contract drafting, IP & trademarks, joint ventures, arbitration',
      skills: 'Corporate Law, Intellectual Property, Regulatory Compliance',
      requirements: 'Export houses, manufacturing JVs, and tech startups filing IP',
      interests: 'Trade treaties, ethical governance',
      website: 'https://vetrichambers.example',
      linkedin: 'https://linkedin.com/in/raghav-iyengar',
    },
    {
      key: 'm6',
      email: 'lakshmi@tamilvanigam.org',
      name: 'Lakshmi Narayanan',
      phone: '+91 98401 30006',
      role: 'member',
      business: 'Kalam Skill Academy',
      designation: 'Director',
      industry: 'education',
      city: 'Madurai',
      region: 'Tamil Nadu South',
      country: 'India',
      bio: 'Executive leadership training and industry-ready engineering placement programs across southern Tamil Nadu.',
      services: 'Corporate L&D workshops, sales enablement training, campus hiring pipelines',
      skills: 'Instructional Design, Leadership Training, Talent Development',
      requirements: 'SME owners upgrading middle management and sales teams',
      interests: 'Future of work, rural talent empowerment',
      website: 'https://kalamskill.example',
      linkedin: 'https://linkedin.com/in/lakshmi-narayanan',
    },
    {
      key: 'm7',
      email: 'suresh@tamilvanigam.org',
      name: 'Suresh Pandian',
      phone: '+91 98401 30007',
      role: 'member',
      business: 'Vaigai Logistics & Cold Chain',
      designation: 'Managing Director',
      industry: 'other-industries',
      city: 'Madurai',
      region: 'Tamil Nadu South',
      country: 'India',
      bio: 'Temperature-controlled freight and customs brokerage connecting agro-exporters to Chennai and Tuticorin ports.',
      services: 'Cold chain transport, freight forwarding, customs clearance, warehousing',
      skills: 'Supply Chain, Export Logistics, Cold Storage',
      requirements: 'Food processors, pharma distributors, and textile exporters',
      interests: 'Sustainable fleet EVs, port digitization',
      website: 'https://vaigailogistics.example',
      linkedin: 'https://linkedin.com/in/suresh-pandian',
    },
    {
      key: 'm8',
      email: 'kavitha@tamilvanigam.org',
      name: 'Kavitha Selvam',
      phone: '+91 98401 30008',
      role: 'member',
      business: 'Solai FinTech Solutions',
      designation: 'VP — Enterprise Partnerships',
      industry: 'technology',
      city: 'Singapore',
      region: 'Global Diaspora',
      country: 'Singapore',
      bio: 'Cross-border treasury and automated invoicing platform serving Indo-ASEAN trade businesses.',
      services: 'Multi-currency payments, ERP reconciliation, trade finance automation',
      skills: 'FinTech, Cross-Border Payments, Channel Partnerships',
      requirements: 'Exporters, importers, and SaaS companies operating between India & Singapore',
      interests: 'ASEAN trade bridges, angel investing',
      website: 'https://solaifintech.example',
      linkedin: 'https://linkedin.com/in/kavitha-selvam',
    },
    {
      key: 'visitor',
      email: 'visitor@tamilvanigam.org',
      name: 'Harish Kumar',
      phone: '+91 98401 40001',
      role: 'visitor',
      business: 'Harish Packaging Co.',
      designation: 'Founder',
      industry: 'manufacturing',
      city: 'Chennai',
      region: 'Tamil Nadu North',
      country: 'India',
      bio: 'Exploring Tamil Vanigam chapters to build long-term relationships with FMCG and food processing brands.',
      services: 'Eco-friendly corrugated boxes, custom retail packaging',
      skills: 'Packaging Design, Supply Chain',
      requirements: 'FMCG founders and D2C brands needing sustainable packaging',
      interests: 'Chapter visits, B2B networking',
      website: 'https://harishpackaging.example',
      linkedin: '',
    },
  ];

  const userIds: Record<string, string> = {};
  const insertUser = db.prepare(
    `INSERT INTO users (id, email, password_hash, full_name, phone, role_id, email_verified, is_active, is_demo)
     VALUES (?, ?, ?, ?, ?, ?, 1, 1, 1)`
  );
  const insertBiz = db.prepare(
    `INSERT INTO businesses (id, owner_user_id, business_name, industry_id, description, services_offered, website, city, state, country, founded_year, employee_count, is_demo)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`
  );
  const insertProfile = db.prepare(
    `INSERT INTO member_profiles (
       id, user_id, business_id, industry_id, avatar_url, business_name, designation, bio,
       services_offered, location_city, location_region, country, contact_email, contact_phone,
       share_contact_publicly, website, linkedin_url, skills, business_requirements, networking_interests,
       profile_completion, is_demo
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`
  );

  for (const u of userSeed) {
    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(u.email) as { id: string } | undefined;
    if (existing) {
      userIds[u.key] = existing.id;
      continue;
    }
    const uid = generateId();
    const bid = generateId();
    const indId = getIndustryId(u.industry);
    userIds[u.key] = uid;
    insertUser.run(uid, u.email, demoPassHash, u.name, u.phone, getRoleId(u.role));
    insertBiz.run(
      bid,
      uid,
      u.business,
      indId,
      u.bio,
      u.services,
      u.website,
      u.city,
      u.country === 'India' ? 'Tamil Nadu' : 'Central',
      u.country,
      2016 + Math.floor(Math.random() * 6),
      '15-50'
    );
    const completion = calculateProfileCompletion({
      full_name: u.name,
      avatar_url: null,
      business_name: u.business,
      industry_id: indId,
      designation: u.designation,
      bio: u.bio,
      services_offered: u.services,
      location_city: u.city,
      contact_phone: u.phone,
      website: u.website,
      linkedin_url: u.linkedin,
      skills: u.skills,
      business_requirements: u.requirements,
      networking_interests: u.interests,
    });
    insertProfile.run(
      generateId(),
      uid,
      bid,
      indId,
      null,
      u.business,
      u.designation,
      u.bio,
      u.services,
      u.city,
      u.region,
      u.country,
      u.email,
      u.phone,
      u.role === 'visitor' ? 0 : 1,
      u.website,
      u.linkedin,
      u.skills,
      u.requirements,
      u.interests,
      completion
    );
  }

  // Chapters (6 vibrant regional & global hubs)
  const chapterSeed = [
    {
      key: 'chn_guindy',
      code: 'TV-CHN-01',
      name: 'Chennai Coromandel',
      region: 'Tamil Nadu North',
      city: 'Chennai',
      country: 'India',
      address: 'ITC Grand Chola Business Wing, Guindy, Chennai 600032',
      lat: 13.0108,
      lng: 80.2206,
      day: 'Tuesday',
      time: '07:15 AM - 08:45 AM',
      format: 'In-Person',
      desc: 'Flagship Chennai executive chapter uniting SaaS leaders, corporate advisory firms, healthcare pioneers, and commercial realtors.',
      leader: userIds.leader_chn,
      featured: 1,
    },
    {
      key: 'cbe_rs',
      code: 'TV-CBE-01',
      name: 'Coimbatore Kongu',
      region: 'Tamil Nadu West',
      city: 'Coimbatore',
      country: 'India',
      address: 'Residency Towers Boardroom, Avinashi Road, Coimbatore 641018',
      lat: 11.0102,
      lng: 76.9688,
      day: 'Wednesday',
      time: '07:30 AM - 09:00 AM',
      format: 'In-Person',
      desc: 'Industrial and engineering powerhouse chapter connecting precision manufacturers, legal advisors, and textile innovators.',
      leader: userIds.leader_cbe,
      featured: 1,
    },
    {
      key: 'mdu_vaigai',
      code: 'TV-MDU-01',
      name: 'Madurai Vaigai',
      region: 'Tamil Nadu South',
      city: 'Madurai',
      country: 'India',
      address: 'Heritage Executive Suites, Kochadai, Madurai 625016',
      lat: 9.9391,
      lng: 78.1008,
      day: 'Thursday',
      time: '07:30 AM - 09:00 AM',
      format: 'Hybrid',
      desc: 'Dynamic southern Tamil Nadu hub powering logistics, education, agro-exports, and family-owned enterprise transformation.',
      leader: userIds.m6,
      featured: 1,
    },
    {
      key: 'try_cauvery',
      code: 'TV-TRY-01',
      name: 'Trichy Cauvery',
      region: 'Tamil Nadu Central',
      city: 'Tiruchirappalli',
      country: 'India',
      address: 'Courtyard Business Center, Cantonment, Trichy 620001',
      lat: 10.7905,
      lng: 78.7047,
      day: 'Friday',
      time: '07:15 AM - 08:45 AM',
      format: 'In-Person',
      desc: 'Central corridor chapter dedicated to energy fabrication, healthcare services, and regional infrastructure contractors.',
      leader: userIds.regional,
      featured: 0,
    },
    {
      key: 'blr_indira',
      code: 'TV-BLR-01',
      name: 'Bengaluru Sangam',
      region: 'Karnataka',
      city: 'Bengaluru',
      country: 'India',
      address: '91Springboard Executive Loft, Indiranagar, Bengaluru 560038',
      lat: 12.9716,
      lng: 77.6412,
      day: 'Thursday',
      time: '07:45 AM - 09:15 AM',
      format: 'Hybrid',
      desc: 'High-growth startup and enterprise software chapter bridging Bengaluru capital networks with Tamil Nadu manufacturing hubs.',
      leader: userIds.leader_chn,
      featured: 0,
    },
    {
      key: 'sgp_marina',
      code: 'TV-SGP-01',
      name: 'Singapore Marina',
      region: 'Global Diaspora',
      city: 'Singapore',
      country: 'Singapore',
      address: 'One Marina Boulevard, Level 18, Singapore 018989',
      lat: 1.2819,
      lng: 103.8527,
      day: 'Wednesday',
      time: '08:00 AM - 09:30 AM SGT',
      format: 'Hybrid',
      desc: 'International trade chapter enabling Indo-ASEAN partnerships, cross-border treasury, and diaspora angel syndication.',
      leader: userIds.m8,
      featured: 1,
    },
  ];

  const chapterIds: Record<string, string> = {};
  const chStmt = db.prepare(
    `INSERT INTO chapters (
       id, code, name, region, city, country, address, latitude, longitude,
       meeting_day, meeting_time, meeting_format, description, leader_user_id,
       enforce_exclusivity, max_members, is_featured, status, is_demo
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 50, ?, 'active', 1)`
  );
  for (const c of chapterSeed) {
    const existing = db.prepare('SELECT id FROM chapters WHERE code = ?').get(c.code) as { id: string } | undefined;
    if (existing) {
      chapterIds[c.key] = existing.id;
      continue;
    }
    const cid = generateId();
    chapterIds[c.key] = cid;
    chStmt.run(
      cid, c.code, c.name, c.region, c.city, c.country, c.address,
      c.lat, c.lng, c.day, c.time, c.format, c.desc, c.leader, c.featured
    );
  }

  // Chapter memberships
  const cmStmt = db.prepare(
    `INSERT OR IGNORE INTO chapter_members (id, chapter_id, user_id, industry_id, chapter_role, status, renewal_date)
     VALUES (?, ?, ?, ?, ?, 'active', ?)`
  );
  const memberAssignments: Array<[string, string, string, string, string]> = [
    ['chn_guindy', 'leader_chn', 'technology', 'Chapter President', '2027-08-15'],
    ['chn_guindy', 'm1', 'healthcare', 'Membership Chair', '2027-06-30'],
    ['chn_guindy', 'm2', 'finance', 'Secretary & Treasurer', '2027-09-01'],
    ['chn_guindy', 'm3', 'real-estate', 'Member', '2027-07-20'],
    ['chn_guindy', 'm4', 'marketing', 'Visitor Host', '2027-10-12'],
    ['cbe_rs', 'leader_cbe', 'manufacturing', 'Chapter President', '2027-08-30'],
    ['cbe_rs', 'm5', 'legal-services', 'Secretary & Treasurer', '2027-05-18'],
    ['cbe_rs', 'regional', 'consulting', 'Regional Mentor', '2027-11-01'],
    ['mdu_vaigai', 'm6', 'education', 'Chapter President', '2027-09-15'],
    ['mdu_vaigai', 'm7', 'other-industries', 'Logistics Lead', '2027-08-05'],
    ['sgp_marina', 'm8', 'technology', 'Chapter President', '2027-12-01'],
  ];
  for (const [chKey, uKey, indSlug, cRole, renewal] of memberAssignments) {
    cmStmt.run(generateId(), chapterIds[chKey], userIds[uKey], getIndustryId(indSlug), cRole, renewal);
  }

  // Referrals (14 realistic referrals spread across last 6 months)
  const existingRefs = (db.prepare('SELECT COUNT(*) as c FROM referrals').get() as { c: number }).c;
  if (existingRefs === 0) {
    const refData = [
      { code: 'TV-REF-26-1001', ch: 'chn_guindy', from: 'leader_chn', to: 'm1', pName: 'Dr. Balaji Rajagopal', pComp: 'Velan Hospitals', est: 450000, act: 485000, status: 'converted', date: '2026-07-14', notes: 'Annual executive health checkup contract for 180 employees.' },
      { code: 'TV-REF-26-1002', ch: 'chn_guindy', from: 'm1', to: 'm2', pName: 'Sivakumar Pillai', pComp: 'Apex MedEquip', est: 320000, act: 340000, status: 'converted', date: '2026-07-28', notes: 'Virtual CFO retainer and GST restructuring.' },
      { code: 'TV-REF-26-1003', ch: 'chn_guindy', from: 'm2', to: 'm3', pName: 'Nandhini Raman', pComp: 'Orion Biotech', est: 1200000, act: 1150000, status: 'converted', date: '2026-08-11', notes: '12,000 sq ft commercial lease closure in Guindy.' },
      { code: 'TV-REF-26-1004', ch: 'chn_guindy', from: 'm3', to: 'm4', pName: 'Pradeep Menon', pComp: 'SouthCoast Villas', est: 680000, act: 700000, status: 'converted', date: '2026-08-29', notes: 'Brand identity, website, and digital launch campaign.' },
      { code: 'TV-REF-26-1005', ch: 'chn_guindy', from: 'm4', to: 'leader_chn', pName: 'Gayathri Mohan', pComp: 'Kaveri Foods Ltd', est: 850000, act: 820000, status: 'converted', date: '2026-09-12', notes: 'ERP cloud modernization and distributor mobile portal.' },
      { code: 'TV-REF-26-1006', ch: 'cbe_rs', from: 'leader_cbe', to: 'm5', pName: 'Dinesh Kumar', pComp: 'Kongu EV Motors', est: 240000, act: 240000, status: 'converted', date: '2026-09-25', notes: 'Joint venture agreement and patent filing.' },
      { code: 'TV-REF-26-1007', ch: 'mdu_vaigai', from: 'm6', to: 'm7', pName: 'Murugesan K.', pComp: 'Pandian Spices Export', est: 950000, act: 910000, status: 'converted', date: '2026-10-08', notes: 'Year-round cold chain freight to Tuticorin Port.' },
      { code: 'TV-REF-26-1008', ch: 'sgp_marina', from: 'm8', to: 'leader_chn', pName: 'Jason Tan', pComp: 'Meridian Trade Pte', est: 1500000, act: 0, status: 'in_progress', date: '2026-10-21', notes: 'APAC SaaS integration project in technical scoping.' },
      { code: 'TV-REF-26-1009', ch: 'chn_guindy', from: 'm1', to: 'm4', pName: 'Dr. Revathi S.', pComp: 'Serene Dental Care', est: 280000, act: 275000, status: 'closed', date: '2026-11-03', notes: 'Complete multi-clinic brand refresh completed.' },
      { code: 'TV-REF-26-1010', ch: 'chn_guindy', from: 'm2', to: 'leader_chn', pName: 'Subash Chandra', pComp: 'Madras Textiles', est: 760000, act: 0, status: 'contacted', date: '2026-11-18', notes: 'Discovery call completed; proposal scheduled next Tuesday.' },
      { code: 'TV-REF-26-1011', ch: 'chn_guindy', from: 'leader_chn', to: 'm3', pName: 'Srinivas Rao', pComp: 'CloudNine Analytics', est: 900000, act: 0, status: 'accepted', date: '2026-12-01', notes: 'Looking for 8,000 sq ft office in OMR Tech Corridor.' },
      { code: 'TV-REF-26-1012', ch: 'chn_guindy', from: 'm4', to: 'm2', pName: 'Deepika Arjun', pComp: 'Leafy Botanicals', est: 180000, act: 0, status: 'submitted', date: '2026-12-10', notes: 'Seeking Series A readiness audit and financial model.' },
      { code: 'TV-REF-26-1013', ch: 'cbe_rs', from: 'm5', to: 'leader_cbe', pName: 'Rajeshwari M.', pComp: 'Deccan Pumps', est: 1100000, act: 1100000, status: 'converted', date: '2026-12-14', notes: 'Precision housing supply order for Q1 2027.' },
      { code: 'TV-REF-26-1014', ch: 'chn_guindy', from: 'm3', to: 'm1', pName: 'Naveen Prasad', pComp: 'Metro Infra Builders', est: 210000, act: 0, status: 'new', date: '2026-12-22', notes: 'Pre-employment screening for 95 site engineers.' },
    ];
    const rStmt = db.prepare(
      `INSERT INTO referrals (
         id, referral_code, chapter_id, from_user_id, to_user_id, prospect_name, prospect_company,
         prospect_email, prospect_phone, referral_type, estimated_value, actual_value, status,
         notes, referral_date, is_demo
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'warm_intro', ?, ?, ?, ?, ?, 1)`
    );
    const ruStmt = db.prepare(
      `INSERT INTO referral_updates (id, referral_id, updated_by, from_status, to_status, note, actual_value_recorded, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const r of refData) {
      const rid = generateId();
      rStmt.run(
        rid,
        r.code,
        chapterIds[r.ch],
        userIds[r.from],
        userIds[r.to],
        r.pName,
        r.pComp,
        `${r.pName.toLowerCase().replace(/[^a-z]/g, '')}@example.com`,
        '+91 98400 55100',
        r.est,
        r.act,
        r.status,
        r.notes,
        r.date
      );
      ruStmt.run(generateId(), rid, userIds[r.from], null, 'submitted', `Initial referral logged: ${r.notes}`, null, `${r.date} 09:00:00`);
      if (r.status !== 'submitted' && r.status !== 'new') {
        ruStmt.run(
          generateId(),
          rid,
          userIds[r.to],
          'submitted',
          r.status,
          r.act > 0 ? `Closed and verified revenue value of ₹${r.act.toLocaleString('en-IN')}.` : `Moved status to ${r.status.replace('_', ' ')}.`,
          r.act > 0 ? r.act : null,
          `${r.date} 15:30:00`
        );
      }
    }
  }

  // Connections
  const existingConn = (db.prepare('SELECT COUNT(*) as c FROM connections').get() as { c: number }).c;
  if (existingConn === 0) {
    const connStmt = db.prepare(
      `INSERT OR IGNORE INTO connections (id, requester_id, recipient_id, connection_type, message, contact_shared, status)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    );
    connStmt.run(generateId(), userIds.leader_chn, userIds.m1, 'collaboration', 'Let us co-host a corporate wellness & digital health session.', 1, 'accepted');
    connStmt.run(generateId(), userIds.leader_chn, userIds.m2, 'network', 'Great connecting at the Tuesday meeting!', 1, 'accepted');
    connStmt.run(generateId(), userIds.leader_chn, userIds.m8, 'partnership', 'Exploring Indo-Singapore SaaS channel partnership.', 1, 'accepted');
    connStmt.run(generateId(), userIds.m4, userIds.leader_chn, 'collaboration', 'Would love to collaborate on product launch websites.', 0, 'pending');
    connStmt.run(generateId(), userIds.leader_cbe, userIds.m5, 'network', 'Thanks for the EV JV legal insights.', 1, 'accepted');
  }

  // Messages
  const existingMsg = (db.prepare('SELECT COUNT(*) as c FROM messages').get() as { c: number }).c;
  if (existingMsg === 0) {
    const msgStmt = db.prepare(
      `INSERT INTO messages (id, sender_id, recipient_id, subject, body, is_read)
       VALUES (?, ?, ?, ?, ?, ?)`
    );
    msgStmt.run(
      generateId(),
      userIds.m8,
      userIds.leader_chn,
      'Meridian Trade Pte Intro',
      'Hi Karthikeyan, Jason Tan loved your cloud case study. Can we schedule a joint technical scoping call this Thursday at 10 AM IST?',
      0
    );
    msgStmt.run(
      generateId(),
      userIds.leader_chn,
      userIds.m8,
      'Re: Meridian Trade Pte Intro',
      'Thank you Kavitha! Thursday at 10 AM IST works wonderfully. I will share our architecture deck ahead of the call.',
      1
    );
    msgStmt.run(
      generateId(),
      userIds.m2,
      userIds.leader_chn,
      'Madras Textiles Follow-up',
      'Subash requested a quick review of your cloud ERP licensing tiers before Tuesday’s chapter breakfast.',
      0
    );
  }

  // Events & Meetings
  const existingEvents = (db.prepare('SELECT COUNT(*) as c FROM events').get() as { c: number }).c;
  if (existingEvents === 0) {
    const evStmt = db.prepare(
      `INSERT INTO events (id, chapter_id, title, event_type, description, agenda, venue, city, start_time, end_time, capacity, status, created_by, is_demo)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`
    );
    const e1 = generateId();
    const e2 = generateId();
    const e3 = generateId();
    const e4 = generateId();

    evStmt.run(
      e1,
      chapterIds.chn_guindy,
      'Chennai Coromandel — Visitor Open Day',
      'visitor_day',
      'Invite trusted business owners to experience our structured weekly referral format and lock in open industry seats.',
      '07:15 AM Open Networking\n07:35 AM Welcome & Chapter Performance Review\n07:50 AM 60-Second Member Introductions\n08:15 AM Featured Presentation: Scaling B2B Cloud Exports\n08:30 AM Referral Exchange & Visitor Q&A',
      'ITC Grand Chola Business Wing, Guindy',
      'Chennai',
      '2027-01-05T07:15:00+05:30',
      '2027-01-05T09:00:00+05:30',
      65,
      'upcoming',
      userIds.leader_chn
    );
    evStmt.run(
      e2,
      null,
      'Tamil Vanigam Annual Leadership Conclave 2027',
      'summit',
      'Our flagship multi-chapter summit bringing together 400+ founders, investors, and regional directors from India and ASEAN.',
      '09:00 AM Keynote: Trust-Driven Commerce in 2027\n10:30 AM Cross-Chapter Power Team Roundtables\n12:30 PM Executive Networking Luncheon\n02:00 PM Indo-Singapore Export Corridor Panel\n04:00 PM Annual Referral Excellence Awards',
      'Chennai Trade Centre Convention Hall',
      'Chennai',
      '2027-02-19T09:00:00+05:30',
      '2027-02-19T17:30:00+05:30',
      400,
      'upcoming',
      userIds.admin
    );
    evStmt.run(
      e3,
      chapterIds.cbe_rs,
      'Precision Manufacturing & Export Compliance Workshop',
      'workshop',
      'Hands-on session on EU/US vendor qualification, ISO updates, and structuring cross-border distributor contracts.',
      '03:00 PM Opening Notes\n03:20 PM Legal Compliance for Exporters (Vetri Chambers)\n04:15 PM Lean QA Case Study (Kovai Precision)\n05:00 PM Networking High Tea',
      'Residency Towers, Avinashi Road',
      'Coimbatore',
      '2027-01-16T15:00:00+05:30',
      '2027-01-16T18:00:00+05:30',
      80,
      'upcoming',
      userIds.leader_cbe
    );
    evStmt.run(
      e4,
      chapterIds.sgp_marina,
      'Indo-ASEAN Digital Trade Mixer',
      'networking',
      'Hybrid evening networking connecting Singapore diaspora leaders with verified Chennai and Bengaluru technology founders.',
      '06:00 PM Arrivals & Introductions\n06:30 PM Fireside Chat: Cross-Border Treasury\n07:15 PM Curated 1-on-1 Partner Matching',
      'One Marina Boulevard, Level 18',
      'Singapore',
      '2027-01-22T18:00:00+08:00',
      '2027-01-22T20:30:00+08:00',
      50,
      'upcoming',
      userIds.m8
    );

    const regStmt = db.prepare(
      'INSERT OR IGNORE INTO event_registrations (id, event_id, user_id, rsvp_status) VALUES (?, ?, ?, ?)'
    );
    regStmt.run(generateId(), e1, userIds.leader_chn, 'registered');
    regStmt.run(generateId(), e1, userIds.m1, 'registered');
    regStmt.run(generateId(), e1, userIds.m2, 'registered');
    regStmt.run(generateId(), e2, userIds.leader_chn, 'registered');
    regStmt.run(generateId(), e2, userIds.leader_cbe, 'registered');
    regStmt.run(generateId(), e2, userIds.m8, 'registered');
    regStmt.run(generateId(), e3, userIds.leader_cbe, 'registered');

    const mtgStmt = db.prepare(
      `INSERT INTO meetings (id, chapter_id, title, meeting_date, start_time, duration_minutes, venue, agenda, featured_speaker_id, status, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'scheduled', ?)`
    );
    mtgStmt.run(
      generateId(),
      chapterIds.chn_guindy,
      'Weekly Chapter Breakfast — Week 53',
      '2026-12-29',
      '07:15 AM',
      90,
      'ITC Grand Chola Business Wing',
      'Open networking, 60-sec member asks, featured spotlight by Anitha Balasubramanian (Finance), referral slips.',
      userIds.m2,
      userIds.leader_chn
    );
    mtgStmt.run(
      generateId(),
      chapterIds.cbe_rs,
      'Weekly Chapter Breakfast — Kongu Hub',
      '2026-12-30',
      '07:30 AM',
      90,
      'Residency Towers Boardroom',
      'Export inquiry updates, manufacturing power-team huddle, featured talk by Raghavan Iyengar.',
      userIds.m5,
      userIds.leader_cbe
    );
    mtgStmt.run(
      generateId(),
      chapterIds.mdu_vaigai,
      'Weekly Hybrid Meeting — Vaigai Hub',
      '2026-12-31',
      '07:30 AM',
      90,
      'Heritage Executive Suites / Zoom',
      'Cold chain opportunities, visitor intros, leadership training spotlight.',
      userIds.m7,
      userIds.m6
    );
  }

  // Sample Membership Application (pending review for Admin demo)
  const existingApps = (db.prepare('SELECT COUNT(*) as c FROM membership_applications').get() as { c: number }).c;
  if (existingApps === 0) {
    db.prepare(
      `INSERT INTO membership_applications (
         id, user_id, applicant_name, applicant_email, applicant_phone, business_name,
         designation, chapter_id, industry_id, plan_id, business_description, website,
         exclusivity_conflict, exclusivity_override_requested, status
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, 'under_review')`
    ).run(
      generateId(),
      userIds.visitor,
      'Harish Kumar',
      'visitor@tamilvanigam.org',
      '+91 98401 40001',
      'Harish Packaging Co.',
      'Founder',
      chapterIds.chn_guindy,
      getIndustryId('manufacturing'),
      planAnnualId,
      'Sustainable corrugated and retail packaging solutions for FMCG, pharma, and D2C exporters across Tamil Nadu.',
      'https://harishpackaging.example'
    );
  }

  // Payments (demo verified + pending confirmation)
  const existingPayments = (db.prepare('SELECT COUNT(*) as c FROM payments').get() as { c: number }).c;
  if (existingPayments === 0) {
    db.prepare(
      `INSERT INTO payments (id, user_id, plan_id, amount_inr, method, reference_no, status, confirmed_by, confirmed_at, notes)
       VALUES (?, ?, ?, ?, 'bank_transfer', 'NEFT-TV-20260815', 'confirmed', ?, datetime('now', '-4 months'), 'Annual Executive Member renewal verified by treasury.')`
    ).run(generateId(), userIds.leader_chn, planAnnualId, 32000, userIds.admin);
    db.prepare(
      `INSERT INTO payments (id, user_id, plan_id, amount_inr, method, reference_no, status, notes)
       VALUES (?, ?, ?, ?, 'upi_verified', 'PENDING-NEFT-8841', 'pending_confirmation', 'Awaiting manual treasury confirmation before activation.')`
    ).run(generateId(), userIds.m4, planGrowthId, 18000);
  }

  // Testimonials
  const existingTest = (db.prepare('SELECT COUNT(*) as c FROM testimonials').get() as { c: number }).c;
  if (existingTest === 0) {
    const tStmt = db.prepare(
      `INSERT INTO testimonials (id, author_name, author_role, company_name, chapter_name, quote, impact_highlight, rating, featured, is_demo)
       VALUES (?, ?, ?, ?, ?, ?, ?, 5, 1, 1)`
    );
    tStmt.run(
      generateId(),
      'Karthikeyan Natarajan',
      'Founder & MD',
      'Aruvi Cloud Systems',
      'Chennai Coromandel',
      'Within ten months of joining Tamil Vanigam, structured referrals replaced cold outreach as our highest-converting revenue channel. The accountability and category exclusivity mean every member actively champions your growth.',
      '₹20L+ verified pipeline generated',
      
    );
    tStmt.run(
      generateId(),
      'Priya Venkatesh',
      'Director of Operations',
      'Kovai Precision Works',
      'Coimbatore Kongu',
      'Our legal counsel, export logistics partner, and two anchor OEM accounts all came through trusted introductions inside our chapter. Tamil Vanigam feels like an executive advisory board that meets every week.',
      '4 cross-chapter enterprise contracts',
    );
    tStmt.run(
      generateId(),
      'Kavitha Selvam',
      'VP — Partnerships',
      'Solai FinTech Solutions',
      'Singapore Marina',
      'Bridging our Singapore operations with vetted founders in Chennai and Coimbatore used to take years. Through Tamil Vanigam, we built warm, verified commercial relationships in weeks.',
      '3 Indo-ASEAN trade alliances',
    );
  }

  // Success stories
  const existingStories = (db.prepare('SELECT COUNT(*) as c FROM success_stories').get() as { c: number }).c;
  if (existingStories === 0) {
    const ssStmt = db.prepare(
      `INSERT INTO success_stories (id, slug, title, summary, story_body, member_name, company_name, industry_name, chapter_name, impact_value, referrals_count, image_url, featured, is_demo)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1)`
    );
    ssStmt.run(
      generateId(),
      'marutham-spaces-guindy-lease',
      'How a Power-Team Introduction Unlocked a ₹11.5 Lakh Commercial Lease',
      'A single warm referral from a fellow Chartered Accountant turned into a flagship Grade-A lease closure in Guindy within 45 days.',
      'When Orion Biotech prepared to expand its R&D operations in Chennai, Anitha Balasubramanian (Finance Chair) immediately identified the real estate requirement during a quarterly strategy review. Through Tamil Vanigam, she submitted a formal referral to Vignesh Rajendran of Marutham Spaces & Realty.\n\nBecause the chapter had already built months of trust through weekly meetings and 1-to-1 sessions, Vignesh was introduced directly to Orion’s board. Within six weeks, they finalized a 12,000 sq ft commercial facility — and simultaneously referred Kurinji Brand Collective for the launch signage and interiors branding.',
      'Vignesh Rajendran',
      'Marutham Spaces & Realty',
      'Real Estate',
      'Chennai Coromandel',
      1150000,
      3,
      '/images/hero-networking.jpg'
    );
    ssStmt.run(
      generateId(),
      'kovai-precision-deccan-pumps',
      'Building a Resilient Supply Chain Through Local Chapter Trust',
      'Coimbatore Kongu members paired legal structuring with precision manufacturing to close a ₹11 Lakh OEM supply agreement.',
      'Precision engineering buyers rarely switch suppliers on cold calls. Through Coimbatore Kongu’s exclusive category model, Advocate Raghavan Iyengar connected Deccan Pumps with Priya Venkatesh’s CNC facility at Kovai Precision Works.\n\nTransparent status tracking inside Tamil Vanigam allowed every stakeholder to follow the referral from initial discovery to signed PO, delivering a ₹11,00,000 Q1 2027 order and an ongoing annual retainer.',
      'Priya Venkatesh',
      'Kovai Precision Works',
      'Manufacturing',
      'Coimbatore Kongu',
      1100000,
      4,
      '/images/hero-networking.jpg'
    );
    ssStmt.run(
      generateId(),
      'vaigai-cold-chain-export-corridor',
      'Connecting Southern Agro-Exporters to Global Ports',
      'Madurai Vaigai’s collaborative network scaled a seasonal spice exporter into year-round cold chain contracts worth ₹9.1 Lakhs.',
      'Lakshmi Narayanan of Kalam Skill Academy noticed that a training client in Madurai was losing margin due to inconsistent refrigerated logistics. She logged a referral directly inside Tamil Vanigam to Suresh Pandian of Vaigai Logistics & Cold Chain.\n\nWithin three weeks, Vaigai engineered a dedicated Tuticorin port corridor that reduced spoilage by 18% and secured a multi-year freight mandate.',
      'Suresh Pandian',
      'Vaigai Logistics & Cold Chain',
      'Other Industries',
      'Madurai Vaigai',
      910000,
      2,
      '/images/hero-networking.jpg'
    );
  }

  // Notifications
  const existingNotif = (db.prepare('SELECT COUNT(*) as c FROM notifications').get() as { c: number }).c;
  if (existingNotif === 0) {
    const nStmt = db.prepare(
      `INSERT INTO notifications (id, user_id, category, title, body, link, is_read)
       VALUES (?, ?, ?, ?, ?, ?, 0)`
    );
    nStmt.run(generateId(), userIds.leader_chn, 'referral', 'New Cross-Chapter Referral Received', 'Kavitha Selvam (Singapore Marina) referred Jason Tan from Meridian Trade Pte (Est. ₹15,00,000).', '/dashboard?tab=referrals');
    nStmt.run(generateId(), userIds.leader_chn, 'connection', 'Pending Collaboration Request', 'Divya Subramanian sent a collaboration request regarding launch websites.', '/dashboard?tab=connections');
    nStmt.run(generateId(), userIds.leader_chn, 'meeting', 'Upcoming Chapter Meeting', 'Weekly Chapter Breakfast — Week 53 is scheduled for 29 Dec at ITC Grand Chola.', '/dashboard?tab=meetings');
    nStmt.run(generateId(), userIds.admin, 'membership', 'Application Pending Review', 'Harish Kumar (Harish Packaging Co.) applied to Chennai Coromandel.', '/admin?tab=applications');
  }

  // Initial Audit Log
  const existingAudit = (db.prepare('SELECT COUNT(*) as c FROM audit_logs').get() as { c: number }).c;
  if (existingAudit === 0) {
    db.prepare(
      `INSERT INTO audit_logs (id, actor_user_id, action, entity_type, entity_id, metadata_json)
       VALUES (?, ?, 'SEED_INITIALIZED', 'system', 'v1', ?)`
    ).run(generateId(), userIds.admin, JSON.stringify({ note: 'Tamil Vanigam initial demo dataset seeded', is_demo: true }));
  }

  // Avoid unused var warning
  void planEnterpriseId;
}

// Allow direct CLI execution: `npm run seed`
const isDirect = process.argv[1]?.endsWith('seed.ts') || process.argv[1]?.endsWith('seed.js');
if (isDirect) {
  seedDatabase(true);
  console.log('Tamil Vanigam database seeded successfully.');
}
