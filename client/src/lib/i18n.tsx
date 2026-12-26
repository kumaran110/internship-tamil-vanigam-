import React, { createContext, useContext, useEffect, useState } from 'react';

export type Lang = 'en' | 'ta';

const LANG_KEY = 'tv_lang';

const INDUSTRY_TA: Record<string, string> = {
  technology: 'தொழில்நுட்பம்',
  healthcare: 'மருத்துவம் & நலம்',
  education: 'கல்வி & பயிற்சி',
  finance: 'நிதி & கணக்கு',
  'real estate': 'ரியல் எஸ்டேட்',
  manufacturing: 'உற்பத்தி துறை',
  marketing: 'சந்தைப்படுத்தல்',
  'legal services': 'சட்ட சேவைகள்',
  consulting: 'ஆலோசனை சேவைகள்',
  'other industries': 'பிற துறைகள்',
};

const DAY_FORMAT_TA: Record<string, string> = {
  monday: 'திங்கள்',
  tuesday: 'செவ்வாய்',
  wednesday: 'புதன்',
  thursday: 'வியாழன்',
  friday: 'வெள்ளி',
  saturday: 'சனி',
  sunday: 'ஞாயிறு',
  'in-person': 'நேரடி சந்திப்பு',
  hybrid: 'நேரடி & இணையம்',
  virtual: 'இணையவழி',
};

const STATUS_TA: Record<string, string> = {
  new: 'புதியது',
  submitted: 'சமர்ப்பிக்கப்பட்டது',
  accepted: 'ஏற்கப்பட்டது',
  contacted: 'தொடர்பு கொள்ளப்பட்டது',
  in_progress: 'செயல்பாட்டில்',
  converted: 'வெற்றி பெற்றது',
  closed: 'முடிவடைந்தது',
  rejected: 'நிராகரிக்கப்பட்டது',
  pending: 'நிலுவையில்',
  declined: 'மறுக்கப்பட்டது',
  under_review: 'ஆய்வில் உள்ளது',
  approved: 'அனுமதிக்கப்பட்டது',
  withdrawn: 'திரும்பப் பெறப்பட்டது',
  active: 'செயலில்',
  suspended: 'இடைநிறுத்தம்',
  inactive: 'செயலற்றது',
  resolved: 'தீர்க்கப்பட்டது',
  pending_confirmation: 'உறுதிப்படுத்தல் நிலுவை',
  confirmed: 'உறுதி செய்யப்பட்டது',
  failed: 'தோல்வி',
  refunded: 'திருப்பி அளிக்கப்பட்டது',
  sent: 'அனுப்பப்பட்டது',
  queued_local: 'வரிசையில் (உள்ளூர்)',
  registered: 'பதிவு செய்யப்பட்டது',
  attended: 'பங்கேற்றார்',
  cancelled: 'ரத்து செய்யப்பட்டது',
  scheduled: 'திட்டமிடப்பட்டது',
};

const EVENT_TYPE_TA: Record<string, string> = {
  chapter_meeting: 'கிளை சந்திப்பு',
  networking: 'வணிக இணைப்பு சந்திப்பு',
  workshop: 'பயிலரங்கம்',
  summit: 'தலைமை மாநாடு',
  visitor_day: 'விருந்தினர் திறந்த நாள்',
};

const ROLE_TA: Record<string, string> = {
  visitor: 'விருந்தினர்',
  member: 'உறுப்பினர்',
  chapter_leader: 'கிளைத் தலைவர்',
  regional_admin: 'பிராந்திய நிர்வாகி',
  super_admin: 'முதன்மை நிர்வாகி',
  'chapter president': 'கிளைத் தலைவர்',
  'membership chair': 'உறுப்பினர் பிரிவுத் தலைவர்',
  'secretary & treasurer': 'செயலாளர் & பொருளாளர்',
  'visitor host': 'விருந்தினர் பொறுப்பாளர்',
  'regional mentor': 'பிராந்திய வழிகாட்டி',
  'logistics lead': 'தளவாடப் பொறுப்பாளர்',
};

const TRANSLATIONS: Record<string, { en: string; ta: string }> = {
  // Common
  all: { en: 'All', ta: 'அனைத்தும்' },
  search: { en: 'Search', ta: 'தேடு' },
  filter: { en: 'Filter', ta: 'வடிகட்டு' },
  reset: { en: 'Reset Filters', ta: 'வடிகட்டலை மீட்டமை' },
  cancel: { en: 'Cancel', ta: 'ரத்து செய்' },
  close: { en: 'Close', ta: 'மூடு' },
  save: { en: 'Save', ta: 'சேமி' },
  saved: { en: 'Saved', ta: 'சேமிக்கப்பட்டது' },
  submit: { en: 'Submit', ta: 'சமர்ப்பி' },
  update: { en: 'Update', ta: 'புதுப்பி' },
  approve: { en: 'Approve', ta: 'அனுமதி' },
  reject: { en: 'Reject', ta: 'நிராகரி' },
  delete: { en: 'Delete', ta: 'நீக்கு' },
  view_all: { en: 'View all', ta: 'அனைத்தும் காண்க' },
  view_details: { en: 'View Details', ta: 'விவரங்கள்' },
  back: { en: 'Back', ta: 'பின்செல்' },
  actions: { en: 'Actions', ta: 'செயல்கள்' },
  status: { en: 'Status', ta: 'நிலை' },
  date: { en: 'Date', ta: 'தேதி' },
  city: { en: 'City', ta: 'நகரம்' },
  phone: { en: 'Phone', ta: 'தொலைபேசி' },
  email: { en: 'Email', ta: 'மின்னஞ்சல்' },
  password: { en: 'Password', ta: 'கடவுச்சொல்' },
  company: { en: 'Company', ta: 'நிறுவனம்' },
  industry: { en: 'Industry', ta: 'தொழில் பிரிவு' },
  chapter: { en: 'Chapter', ta: 'கிளை' },
  venue: { en: 'Venue', ta: 'இடம்' },
  notes: { en: 'Notes', ta: 'குறிப்புகள்' },
  loading: { en: 'Loading...', ta: 'ஏற்றுகிறது...' },
  waking_server: {
    en: 'Connecting to server (first load may take a moment)...',
    ta: 'சேவையகத்துடன் இணைகிறது (முதல் முறை சற்று நேரம் எடுக்கலாம்)...',
  },
  full_name: { en: 'Full Name', ta: 'முழு பெயர்' },
  business_name: { en: 'Business Name', ta: 'வணிகப் பெயர்' },
  designation: { en: 'Designation', ta: 'பதவி' },
  website: { en: 'Website', ta: 'இணையதளம்' },
  linkedin: { en: 'LinkedIn Profile', ta: 'LinkedIn சுயவிவரம்' },
  verified_profile: { en: 'Verified Profile', ta: 'சரிபார்க்கப்பட்ட சுயவிவரம்' },
  demo_case: { en: 'Demo Case', ta: 'மாதிரி வழக்கு' },

  // Brand & Nav
  brand_sub: { en: 'Business Network', ta: 'வணிக வலையமைப்பு' },
  nav_how: { en: 'How It Works', ta: 'செயல்படும் விதம்' },
  nav_chapters: { en: 'Find a Chapter', ta: 'கிளைகளை அறிக' },
  nav_directory: { en: 'Directory', ta: 'வணிக அடைவு' },
  nav_membership: { en: 'Membership', ta: 'உறுப்பினர் திட்டம்' },
  nav_events: { en: 'Events', ta: 'நிகழ்வுகள்' },
  nav_stories: { en: 'Stories', ta: 'வெற்றிக் கதைகள்' },
  nav_about: { en: 'About Us', ta: 'எங்களை பற்றி' },
  nav_contact: { en: 'Contact', ta: 'தொடர்பு' },
  nav_signin: { en: 'Sign In', ta: 'உள்நுழைக' },
  nav_join: { en: 'Join the Network', ta: 'இணைக' },
  nav_dashboard: { en: 'Member Dashboard', ta: 'உறுப்பினர் டாஷ்போர்டு' },
  nav_profile_check: { en: 'Profile Check', ta: 'சுயவிவர சரிபார்ப்பு' },
  nav_admin: { en: 'Admin Console', ta: 'நிர்வாகப் பலகம்' },
  nav_signout: { en: 'Sign Out', ta: 'வெளியேறு' },

  // Email verify banner
  verify_banner_prefix: { en: 'Action required:', ta: 'கவனம் தேவை:' },
  verify_banner_text: {
    en: 'to unlock referrals, connections, and messaging.',
    ta: 'பரிந்துரைகள், இணைப்புகள் மற்றும் செய்திகளைத் திறக்க மின்னஞ்சலை சரிபார்க்கவும்.',
  },
  verify_banner_cta: { en: 'Verify Now →', ta: 'இப்போதே சரிபார்க்கவும் →' },

  // Hero & Home
  hero_badge: { en: 'Exclusive Category-Based Network', ta: 'பிரத்யேக தொழில் பிரிவு வலையமைப்பு' },
  hero_title: {
    en: 'Build Trusted Business Relationships That Convert.',
    ta: 'வணிக வளர்ச்சியைத் தரும் நம்பகமான உறவுகளை உருவாக்குங்கள்.',
  },
  hero_desc: {
    en: 'Tamil Vanigam brings together vetted founders, executives, and industry specialists in structured local and global chapters — turning warm introductions into measurable, accountable growth.',
    ta: 'தமிழ் வணிகம், நம்பகமான தொழில்முனைவோர் மற்றும் நிபுணர்களை உள்ளூர் மற்றும் உலகளாவிய கிளைகளில் இணைத்து, பரிந்துரைகளை அளவிடக்கூடிய வணிக வளர்ச்சியாக மாற்றுகிறது.',
  },
  hero_cta_primary: { en: 'Join the Network', ta: 'இப்போதே இணையுங்கள்' },
  hero_cta_secondary: { en: 'Find a Chapter', ta: 'கிளையைத் தேடுங்கள்' },
  hero_check_1: { en: 'One member per category per chapter', ta: 'ஒரு கிளையில் ஒரு பிரிவிற்கு ஒரு உறுப்பினர்' },
  hero_check_2: { en: 'Full referral lifecycle tracking', ta: 'முழுமையான பரிந்துரை கண்காணிப்பு' },
  stat_members: { en: 'Active Members', ta: 'செயலில் உள்ள உறுப்பினர்கள்' },
  stat_members_sub: { en: 'Vetted professionals & leaders', ta: 'சரிபார்க்கப்பட்ட வணிகத் தலைவர்கள்' },
  stat_chapters: { en: 'Active Chapters', ta: 'செயலில் உள்ள கிளைகள்' },
  stat_chapters_sub: { en: 'India & global diaspora hubs', ta: 'இந்தியா & உலகளாவிய மையங்கள்' },
  stat_referrals: { en: 'Referrals Exchanged', ta: 'பரிமாறப்பட்ட பரிந்துரைகள்' },
  stat_business: { en: 'Business Generated', ta: 'உருவான வணிக மதிப்பு' },
  stat_conversion: { en: 'conversion', ta: 'மாற்ற விகிதம்' },
  stat_pipeline: { en: 'Pipeline', ta: 'செயல்பாட்டில் உள்ள மதிப்பு' },
  stat_demo_note: {
    en: 'Live database metrics currently include clearly marked demo seed records.',
    ta: 'இந்தத் தரவுகளில் மாதிரி (Demo) பதிவுகள் சேர்க்கப்பட்டுள்ளன.',
  },
  hiw_eyebrow: { en: 'Structured Methodology', ta: 'திட்டமிட்ட செயல்முறை' },
  hiw_title: { en: 'How Tamil Vanigam Turns Connections Into Growth', ta: 'தமிழ் வணிகம் இணைப்புகளை வளர்ச்சியாக மாற்றும் விதம்' },
  hiw_sub: {
    en: 'Replace unpredictable cold outreach with a repeatable, accountable referral system powered by weekly chapter trust.',
    ta: 'வாராந்திர கிளை சந்திப்புகள் மூலம் நம்பகமான, தொடர்ச்சியான பரிந்துரை அமைப்பை உருவாக்குங்கள்.',
  },
  hiw_btn: { en: 'Explore Full Process', ta: 'முழு செயல்முறையை அறிக' },
  step_1_t: { en: 'Discover a Network', ta: 'கிளையைக் கண்டறியவும்' },
  step_1_d: {
    en: 'Locate an active chapter near you or across our hybrid global hubs where your industry category is open.',
    ta: 'உங்கள் தொழில் பிரிவு காலியாக உள்ள அருகிலுள்ள அல்லது உலகளாவிய கிளையைத் தேர்ந்தெடுக்கவும்.',
  },
  step_2_t: { en: 'Connect With Professionals', ta: 'வல்லுநர்களுடன் இணையுங்கள்' },
  step_2_d: {
    en: 'Attend structured weekly sessions, hold 1-to-1 discovery meetings, and build lasting credibility.',
    ta: 'வாராந்திர சந்திப்புகள் மற்றும் 1-க்கு-1 உரையாடல்களில் பங்கேற்று நம்பகத்தன்மையை வளர்க்கவும்.',
  },
  step_3_t: { en: 'Exchange Referrals', ta: 'பரிந்துரைகளைப் பரிமாறுங்கள்' },
  step_3_d: {
    en: 'Submit warm prospect introductions digitally with clear context, estimated value, and real-time updates.',
    ta: 'மதிப்பிடப்பட்ட வணிக மதிப்பு மற்றும் தெளிவான விவரங்களுடன் டிஜிட்டல் பரிந்துரைகளை அனுப்புங்கள்.',
  },
  step_4_t: { en: 'Generate Opportunities', ta: 'வணிக வாய்ப்புகளை உருவாக்குங்கள்' },
  step_4_d: {
    en: 'Track every stage from contact to closed contract and measure tangible return on membership.',
    ta: 'முதல் தொடர்பிலிருந்து ஒப்பந்தம் முடியும் வரை அனைத்து நிலைகளையும் கண்காணியுங்கள்.',
  },
  cat_eyebrow: { en: 'Industry Exclusivity', ta: 'பிரத்யேக தொழில் பிரிவுகள்' },
  cat_title: { en: 'Diverse Categories. Zero Internal Competition.', ta: 'பல்வேறு துறைகள். உட்போட்டி இல்லாத வளர்ச்சி.' },
  cat_sub: {
    en: 'By default, each Tamil Vanigam chapter locks one active seat per professional category — ensuring fellow members actively champion your business.',
    ta: 'ஒவ்வொரு கிளையிலும் ஒரு தொழில் பிரிவுக்கு ஒரு உறுப்பினர் மட்டுமே அனுமதிக்கப்படுவதால், சக உறுப்பினர்கள் உங்கள் வணிகத்தை முழுமையாக ஆதரிக்கின்றனர்.',
  },
  cat_profiles: { en: 'profiles', ta: 'சுயவிவரங்கள்' },
  ch_eyebrow: { en: 'Chapter Ecosystem', ta: 'கிளை அமைப்பு' },
  ch_title: { en: 'Featured Regional & Global Chapters', ta: 'சிறப்பு பிராந்திய மற்றும் உலகளாவிய கிளைகள்' },
  ch_sub: {
    en: 'Visit a live chapter meeting in Chennai, Coimbatore, Madurai, or connect across our global diaspora chapters.',
    ta: 'சென்னை, கோயம்புத்தூர், மதுரை மற்றும் சிங்கப்பூர் கிளைகளில் நடைபெறும் சந்திப்புகளில் பங்கேற்கவும்.',
  },
  ch_btn: { en: 'View All Chapters & Map', ta: 'அனைத்து கிளைகள் & வரைபடம்' },
  ch_members: { en: 'Members', ta: 'உறுப்பினர்கள்' },
  ch_open_seats: { en: 'Open Seats', ta: 'காலி இடங்கள்' },
  ch_closed: { en: 'closed', ta: 'முடிந்தது' },
  ch_explore: { en: 'Explore →', ta: 'விவரங்கள் →' },
  test_eyebrow: { en: 'Member Voices', ta: 'உறுப்பினர் கருத்துகள்' },
  test_title: { en: 'Built on Trust. Proven by Outcomes.', ta: 'நம்பிக்கையில் கட்டப்பட்டது. முடிவுகளால் நிரூபிக்கப்பட்டது.' },
  test_sub: {
    en: 'Hear directly from entrepreneurs and executives scaling through structured Tamil Vanigam chapters.',
    ta: 'தமிழ் வணிகம் கிளைகள் மூலம் வளர்ந்த தொழில்முனைவோரின் நேரடி அனுபவங்களைப் படியுங்கள்.',
  },
  story_eyebrow: { en: 'Documented Case Studies', ta: 'பதிவு செய்யப்பட்ட வெற்றி அனுபவங்கள்' },
  story_title: { en: 'Success Stories Across Our Chapters', ta: 'எங்கள் கிளைகளின் வெற்றிக் கதைகள்' },
  story_sub: {
    en: 'Real-world examples of how warm chapter collaboration unlocks high-value contracts.',
    ta: 'நம்பகமான கிளை ஒத்துழைப்பு எவ்வாறு உயர்மதிப்பு ஒப்பந்தங்களைப் பெற்றுத்தருகிறது என்பதைக் காணுங்கள்.',
  },
  story_btn: { en: 'All Success Stories', ta: 'அனைத்து வெற்றிக் கதைகள்' },
  impact_label: { en: 'impact', ta: 'மதிப்பு' },
  cta_eyebrow: { en: 'Lock Your Category Seat', ta: 'உங்கள் தொழில் இடத்தைப் பெறுங்கள்' },
  cta_title: { en: 'Ready to Grow With a Trusted Executive Circle?', ta: 'நம்பகமான வணிகக் குழுவுடன் வளரத் தயாரா?' },
  cta_sub: {
    en: 'Request an invitation to visit an upcoming morning chapter meeting or apply directly for an open industry seat in your city.',
    ta: 'அடுத்த காலை கிளை சந்திப்பிற்கான அழைப்பைப் பெறுங்கள் அல்லது உங்கள் நகரத்தின் காலி தொழில் இடத்திற்கு விண்ணப்பியுங்கள்.',
  },
  cta_plans: { en: 'View Membership Plans', ta: 'உறுப்பினர் திட்டங்களைக் காண்க' },
  cta_visit: { en: 'Visit a Chapter', ta: 'கிளையைப் பார்வையிடுக' },

  // Footer
  footer_desc: {
    en: 'An enterprise business networking and referral ecosystem built to connect trusted founders, executives, and category leaders across Tamil Nadu and global Tamil business hubs.',
    ta: 'தமிழ்நாடு மற்றும் உலகளாவிய தமிழ் வணிக மையங்களில் உள்ள நம்பகமான நிறுவனர்கள் மற்றும் தலைவர்களை இணைக்கும் வணிக வலையமைப்பு தளம்.',
  },
  footer_platform: { en: 'Platform', ta: 'தளம்' },
  footer_growth: { en: 'Growth', ta: 'வளர்ச்சி' },
  footer_access: { en: 'Member Access', ta: 'உறுப்பினர் அணுகல்' },
  footer_rights: { en: 'Tamil Vanigam. Original business networking platform.', ta: 'தமிழ் வணிகம். அசல் வணிக வலையமைப்பு தளம்.' },
  footer_demo: { en: 'Demo metrics displayed reflect live seeded database records.', ta: 'காண்பிக்கப்படும் தரவுகள் நேரடி தரவுத்தளப் பதிவுகள் ஆகும்.' },

  // About Page
  about_eyebrow: { en: 'About Tamil Vanigam', ta: 'தமிழ் வணிகம் பற்றி' },
  about_title: { en: 'Reimagining Relationship-Led Commerce for Modern Entrepreneurs.', ta: 'நவீன தொழில்முனைவோருக்கான நம்பிக்கை அடிப்படையிலான வணிகம்.' },
  about_sub: {
    en: 'Tamil Vanigam was created with a singular conviction: when ethical founders commit to mutually accountable collaboration, word-of-mouth transforms from luck into a dependable growth engine.',
    ta: 'நேர்மையான தொழில்முனைவோர் பொறுப்புடன் ஒத்துழைக்கும்போது, வாய்வழிப் பரிந்துரை நம்பகமான வணிக வளர்ச்சி இயந்திரமாக மாறுகிறது என்பதே எங்கள் நம்பிக்கை.',
  },
  about_phil_eyebrow: { en: 'Our Philosophy', ta: 'எங்கள் தத்துவம்' },
  about_phil_title: { en: 'Give First. Measure Trust. Grow Together.', ta: 'முதலில் உதவுங்கள். நம்பிக்கையை அளவிடுங்கள். ஒன்றாக வளருங்கள்.' },
  about_phil_sub: {
    en: 'Our chapter model blends timeless Tamil mercantile ethics—integrity, word-of-honor commitments, and community uplift—with enterprise-grade digital referral tracking.',
    ta: 'பழமையான தமிழ் வணிக அறநெறியுடன் நவீன டிஜிட்டல் பரிந்துரை கண்காணிப்புத் தொழில்நுட்பத்தை இணைக்கிறோம்.',
  },
  about_p1_t: { en: 'Category Exclusivity', ta: 'தொழில் பிரிவு தனித்துவம்' },
  about_p1_d: { en: 'One seat per professional category per chapter eliminates friction and fuels trust.', ta: 'ஒரு கிளையில் ஒரு தொழில் பிரிவுக்கு ஒரு இடம் மட்டுமே என்பதால் நம்பிக்கை உயரும்.' },
  about_p2_t: { en: 'Structured Accountability', ta: 'திட்டமிட்ட பொறுப்புணர்வு' },
  about_p2_d: { en: 'Weekly 90-minute agendas keep relationships warm and referrals progressing.', ta: 'வாராந்திர 90 நிமிட சந்திப்புகள் உறவுகளையும் பரிந்துரைகளையும் வலுப்படுத்தும்.' },
  about_p3_t: { en: 'Local + Global Reach', ta: 'உள்ளூர் + உலகளாவிய இணைப்பு' },
  about_p3_d: { en: 'Chapters in Chennai, Coimbatore, Madurai, Trichy, Bengaluru, and Singapore.', ta: 'சென்னை, கோவை, மதுரை, திருச்சி, பெங்களூரு மற்றும் சிங்கப்பூரில் கிளைகள்.' },
  about_p4_t: { en: 'Transparent ROI', ta: 'வெளிப்படையான பயன்' },
  about_p4_d: { en: 'Every referral is recorded with estimated value, status logs, and closed outcomes.', ta: 'ஒவ்வொரு பரிந்துரையும் மதிப்பு மற்றும் முடிந்த வருவாயுடன் பதிவு செய்யப்படுகிறது.' },
  about_gov_eyebrow: { en: 'Governance Values', ta: 'ஆளுமைக் கொள்கைகள்' },
  about_gov_title: { en: 'Standards That Protect Every Member', ta: 'ஒவ்வொரு உறுப்பினரையும் பாதுகாக்கும் தரநிலைகள்' },
  about_g1_t: { en: 'Vetted Membership', ta: 'சரிபார்க்கப்பட்ட உறுப்பினர் தேர்வு' },
  about_g1_d: { en: 'Every applicant is reviewed by chapter leadership for service quality, ethics, and business readiness.', ta: 'அனைத்து விண்ணப்பங்களும் தரம் மற்றும் நேர்மைக்காகக் கிளைத் தலைவர்களால் ஆய்வு செய்யப்படுகின்றன.' },
  about_g2_t: { en: 'Privacy & Consent First', ta: 'தனியுரிமை & ஒப்புதல் பாதுகாப்பு' },
  about_g2_d: { en: 'Contact details are protected behind consent-based sharing and role-based access controls.', ta: 'தொடர்பு விவரங்கள் ஒப்புதல் அடிப்படையிலும் பாதுகாப்பு கட்டுப்பாடுகளுடனும் பாதுகாக்கப்படுகின்றன.' },
  about_g3_t: { en: 'Real Performance Metrics', ta: 'உண்மையான செயல்திறன் தரவு' },
  about_g3_d: { en: 'We never fabricate growth numbers — all statistics on Tamil Vanigam come live from our database.', ta: 'போலி எண்கள் ஏதுமில்லை — அனைத்து புள்ளிவிவரங்களும் தரவுத்தளத்திலிருந்து நேரடியாக வருகின்றன.' },
  about_explore_btn: { en: 'Explore Membership', ta: 'உறுப்பினர் திட்டங்களைக் காண்க' },

  // How It Works Page
  how_page_title: { en: 'A Proven Weekly Operating System for Warm Referrals.', ta: 'நம்பகமான பரிந்துரைகளுக்கான வாராந்திர செயல்முறை.' },
  how_page_sub: {
    en: 'Tamil Vanigam replaces awkward mingling with a crisp, time-tested cadence that helps busy founders earn consistent high-trust introductions.',
    ta: 'சிறப்பாக திட்டமிடப்பட்ட வாராந்திர சந்திப்புகள் மூலம் தொடர்ந்து நம்பகமான வணிக அறிமுகங்களைப் பெறுங்கள்.',
  },
  how_journey_eyebrow: { en: 'Onboarding Journey', ta: 'இணையும் பயணம்' },
  how_journey_title: { en: 'Four Clear Steps to Measurable Growth', ta: 'வளர்ச்சிக்கான நான்கு தெளிவான படிகள்' },
  how_s1_t: { en: 'Visit a Local Chapter', ta: 'உள்ளூர் கிளையைப் பார்வையிடுக' },
  how_s1_d: { en: 'Explore our interactive chapter map and request a visitor pass for an upcoming morning session.', ta: 'வரைபடத்தில் கிளையைத் தேர்ந்தெடுத்து விருந்தினர் அழைப்பைப் பெறுங்கள்.' },
  how_s2_t: { en: 'Apply for Your Seat', ta: 'உங்கள் இடத்திற்கு விண்ணப்பியுங்கள்' },
  how_s2_d: { en: 'Submit your business details and check live category availability under our exclusivity rule.', ta: 'உங்கள் வணிக விவரங்களைப் பதிவு செய்து பிரிவு கிடைப்பைச் சரிபார்க்கவும்.' },
  how_s3_t: { en: 'Build Weekly Trust', ta: 'வாராந்திர நம்பிக்கையை வளர்க்கவும்' },
  how_s3_d: { en: 'Present your ideal client profile, host 1-to-1 meetings, and collaborate with complementary peers.', ta: 'உங்கள் இலக்கு வாடிக்கையாளர்களை அறிமுகப்படுத்தி சக உறுப்பினர்களுடன் இணையவும்.' },
  how_s4_t: { en: 'Exchange & Track ROI', ta: 'பரிந்துரை & வருவாய் கண்காணிப்பு' },
  how_s4_d: { en: 'Log referrals digitally, track status changes from Submitted to Converted, and record closed revenue.', ta: 'பரிந்துரைகளைப் பதிவு செய்து முடிந்த வருவாயை நேரடியாகக் கண்காணிக்கவும்.' },
  how_agenda_eyebrow: { en: '90-Minute Structured Agenda', ta: '90 நிமிட சந்திப்பு நிரல்' },
  how_agenda_title: { en: 'Every Minute Respects a Founder’s Calendar', ta: 'ஒவ்வொரு நிமிடமும் மதிப்புமிக்கது' },
  how_agenda_sub: { en: 'Chapters meet consistently once a week (in-person or hybrid) following a focused business agenda.', ta: 'அனைத்து கிளைகளும் வாரந்தோறும் ஒருமுறை நேரடியாகவோ இணையம் வழியாகவோ சந்திக்கின்றன.' },
  how_excl_title: { en: 'Configurable Industry Exclusivity', ta: 'தொழில் பிரிவு தனித்துவக் கொள்கை' },
  how_excl_desc: {
    en: 'By default, only one active member represents each industry category inside a chapter. Dual-category seats require explicit administrator override review to protect member trust.',
    ta: 'இயல்பாகவே ஒரு கிளையில் ஒரு பிரிவிற்கு ஒரு உறுப்பினர் மட்டுமே. கூடுதல் இடங்களுக்கு நிர்வாகியின் சிறப்பு அனுமதி தேவை.',
  },
  how_ref_eyebrow: { en: 'Referral Management Engine', ta: 'பரிந்துரை மேலாண்மை அமைப்பு' },
  how_ref_title: { en: 'Complete Transparency From Introduction to Revenue', ta: 'அறிமுகத்திலிருந்து வருவாய் வரை முழு வெளிப்படைத்தன்மை' },
  how_ag1_t: { en: 'Open Executive Networking', ta: 'திறந்த வணிக அறிமுகம்' },
  how_ag1_d: { en: 'Arrive early, meet visitors, and deepen informal relationships.', ta: 'விருந்தினர்களைச் சந்தித்து உறவுகளை வலுப்படுத்துங்கள்.' },
  how_ag2_t: { en: 'Welcome & Chapter Metrics', ta: 'வரவேற்பு & கிளை புள்ளிவிவரம்' },
  how_ag2_d: { en: 'Leadership shares weekly referral counts and verified revenue updates.', ta: 'வாராந்திர பரிந்துரை மற்றும் வருவாய் விவரங்கள் பகிரப்படும்.' },
  how_ag3_t: { en: '60-Second Business Briefs', ta: '60 வினாடி வணிக அறிமுகம்' },
  how_ag3_d: { en: 'Each member pitches their exact target introduction for the week.', ta: 'ஒவ்வொரு உறுப்பினரும் தங்களுக்குத் தேவையான அறிமுகத்தை கூறுவர்.' },
  how_ag4_t: { en: 'Featured Member Spotlight', ta: 'சிறப்பு உறுப்பினர் உரை' },
  how_ag4_d: { en: 'One scheduled member delivers an in-depth case study presentation.', ta: 'ஒரு உறுப்பினர் தமது வணிக வெற்றிக் கதையைப் பகிர்வார்.' },
  how_ag5_t: { en: 'Referral Exchange & Testimonials', ta: 'பரிந்துரை பரிமாற்றம் & நன்றியுரை' },
  how_ag5_d: { en: 'Members publicly confirm passed referrals and thank peers for closed business.', ta: 'பரிந்துரைகள் மற்றும் முடிந்த வணிகங்களுக்கு நன்றி தெரிவிக்கப்படும்.' },
  how_ag6_t: { en: 'Visitor Q&A & Next Steps', ta: 'விருந்தினர் கேள்வி-பதில்' },
  how_ag6_d: { en: 'Welcome guests and invite qualified applicants to lock open seats.', ta: 'புதிய விருந்தினர்களுக்கு உறுப்பினர் வாய்ப்புகள் விளக்கப்படும்.' },

  // Chapters & Detail
  chapters_title: { en: 'Discover Active Tamil Vanigam Chapters', ta: 'செயலில் உள்ள தமிழ் வணிகம் கிளைகளைக் கண்டறியவும்' },
  chapters_sub: {
    en: 'Browse local and global hybrid chapters on the map, inspect open industry seats, and request a visitor pass.',
    ta: 'வரைபடத்தில் உள்ளூர் மற்றும் உலகளாவிய கிளைகளைப் பார்த்து, காலி இடங்களை அறிந்து விருந்தினர் அழைப்பைப் பெறுங்கள்.',
  },
  chapters_search_ph: { en: 'Search chapter name, city, or code...', ta: 'கிளை பெயர், நகரம் அல்லது குறியீட்டைத் தேடு...' },
  chapters_all_days: { en: 'All Meeting Days', ta: 'அனைத்து சந்திப்பு நாட்களும்' },
  chapters_all_regions: { en: 'All Regions', ta: 'அனைத்து பிராந்தியங்களும்' },
  chapters_map_title: { en: 'Interactive Chapter Map', ta: 'ஊடாடும் கிளை வரைபடம்' },
  chapters_exclusive_seats: { en: 'Exclusive seats', ta: 'தனித்துவ இடங்கள்' },
  chapters_open_cats: { en: 'Open categories', ta: 'திறந்த பிரிவுகள்' },
  chapters_view_btn: { en: 'View Chapter', ta: 'கிளையைக் காண்க' },
  chapters_all_link: { en: 'All Chapters', ta: 'அனைத்து கிளைகள்' },
  ch_req_visit: { en: 'Request Visitor Invite', ta: 'விருந்தினர் அழைப்பு கோரு' },
  ch_apply_seat: { en: 'Apply for Seat', ta: 'இடத்திற்கு விண்ணப்பி' },
  ch_about_title: { en: 'About This Chapter', ta: 'இந்தக் கிளையைப் பற்றி' },
  ch_members_title: { en: 'Chapter Members & Leadership', ta: 'கிளை உறுப்பினர்கள் & தலைவர்கள்' },
  ch_events_title: { en: 'Chapter Events', ta: 'கிளை நிகழ்வுகள்' },
  ch_map_label: { en: 'Meeting Location', ta: 'சந்திப்பு இடம்' },
  ch_open_title: { en: 'Open Industry Seats', ta: 'காலி தொழில் பிரிவு இடங்கள்' },
  ch_open_sub: { en: 'Available exclusive categories currently accepting applications.', ta: 'விண்ணப்பிக்கத் திறந்திருக்கும் பிரத்யேக பிரிவுகள்.' },
  ch_submit_visit: { en: 'Submit Visitor Request', ta: 'விருந்தினர் கோரிக்கையை அனுப்பு' },
  ch_total_refs: { en: 'Total Referrals', ta: 'மொத்த பரிந்துரைகள்' },
  ch_not_found: { en: 'Chapter not found', ta: 'கிளை கிடைக்கவில்லை' },
  ch_back_btn: { en: 'Back to Chapters', ta: 'கிளைகளுக்குத் திரும்பு' },

  // Directory & Profile
  directory_title: { en: 'Connect With Vetted Business Leaders', ta: 'சரிபார்க்கப்பட்ட வணிகத் தலைவர்களுடன் இணையுங்கள்' },
  directory_sub: {
    en: 'Search members by expertise, industry category, city, or chapter to spark trusted collaborations and referrals.',
    ta: 'நிபுணத்துவம், தொழில் பிரிவு, நகரம் அல்லது கிளை அடிப்படையில் உறுப்பினர்களைத் தேடி இணையுங்கள்.',
  },
  dir_search_ph: { en: 'Search name, business, skills, services...', ta: 'பெயர், வணிகம், திறன்கள், சேவைகளைத் தேடு...' },
  dir_all_ind: { en: 'All Industries', ta: 'அனைத்து துறைகளும்' },
  dir_all_ch: { en: 'All Chapters', ta: 'அனைத்து கிளைகளும்' },
  dir_all_cities: { en: 'All Cities', ta: 'அனைத்து நகரங்களும்' },
  dir_saved_filter: { en: 'Filter Saved Businesses', ta: 'சேமித்த வணிகங்கள் மட்டும்' },
  dir_showing_saved: { en: 'Showing Saved Businesses', ta: 'சேமித்த வணிகங்கள் காண்பிக்கப்படுகின்றன' },
  dir_matching: { en: 'profiles matching', ta: 'சுயவிவரங்கள் பொருந்துகின்றன' },
  dir_recommended: { en: 'Recommended Partners for You', ta: 'உங்களுக்கான பரிந்துரைக்கப்பட்ட பங்காளிகள்' },
  dir_view_profile: { en: 'View Profile →', ta: 'சுயவிவரம் காண்க →' },
  dir_no_match_t: { en: 'No businesses matched your filters', ta: 'பொருந்தும் வணிகங்கள் கிடைக்கவில்லை' },
  dir_no_match_d: { en: 'Try clearing your search term or switching city/industry filters.', ta: 'தேடல் அல்லது வடிகட்டல்களை மாற்றி மீண்டும் முயற்சிக்கவும்.' },
  prof_back: { en: 'Back to Business Directory', ta: 'வணிக அடைவுக்குத் திரும்பு' },
  prof_about: { en: 'About the Business', ta: 'வணிகம் பற்றி' },
  prof_services: { en: 'Services Offered', ta: 'வழங்கப்படும் சேவைகள்' },
  prof_skills: { en: 'Core Skills', ta: 'முக்கிய திறன்கள்' },
  prof_asks: { en: 'Ideal Referral & Collaboration Requests', ta: 'விரும்பும் பரிந்துரைகள் & ஒத்துழைப்பு' },
  prof_interests: { en: 'Networking Interests', ta: 'வலையமைப்பு ஆர்வங்கள்' },
  prof_track: { en: 'Referral Track Record', ta: 'பரிந்துரை சாதனை' },
  prof_given: { en: 'Given', ta: 'வழங்கியது' },
  prof_converted: { en: 'Converted', ta: 'வெற்றி' },
  prof_contact_links: { en: 'Contact & Links', ta: 'தொடர்பு & இணைப்புகள்' },
  prof_locked_contact: {
    en: 'Direct contact details are consent-protected. Connect to share contact information.',
    ta: 'தொடர்பு விவரங்கள் பாதுகாக்கப்பட்டுள்ளன. தொடர்பு கொள்ள இணைப்பு கோரிக்கை அனுப்பவும்.',
  },
  prof_visit_web: { en: 'Visit Website', ta: 'இணையதளம் செல்க' },
  prof_connect: { en: 'Connect', ta: 'இணை' },
  prof_message: { en: 'Message', ta: 'செய்தி' },
  prof_send_ref: { en: 'Submit Referral', ta: 'பரிந்துரை அனுப்பு' },
  prof_send_req: { en: 'Send Request', ta: 'கோரிக்கையை அனுப்பு' },
  prof_send_msg: { en: 'Send Message', ta: 'செய்தி அனுப்பு' },

  // Membership
  membership_title: { en: 'Invest in Structured, Accountable Growth', ta: 'திட்டமிட்ட வணிக வளர்ச்சியில் முதலீடு செய்யுங்கள்' },
  membership_sub: {
    en: 'Select a membership tier, check live category availability in your target chapter, and submit your application. No payment is ever charged without approval and explicit confirmation.',
    ta: 'உறுப்பினர் திட்டத்தைத் தேர்ந்தெடுத்து, உங்கள் கிளையின் காலி இடத்தைச் சரிபார்த்து விண்ணப்பிக்கவும். அனுமதி மற்றும் உறுதிப்படுத்தலின்றி கட்டணம் வசூலிக்கப்படாது.',
  },
  mem_tiers_eyebrow: { en: 'Membership Tiers', ta: 'உறுப்பினர் திட்டங்கள்' },
  mem_tiers_title: { en: 'Transparent Plans Backed by Real ROI', ta: 'வெளிப்படையான கட்டணத் திட்டங்கள்' },
  mem_recommended: { en: 'Recommended', ta: 'பரிந்துரைக்கப்பட்டது' },
  mem_selected: { en: 'Selected Plan', ta: 'தேர்ந்தெடுத்த திட்டம்' },
  mem_choose: { en: 'Choose', ta: 'தேர்ந்தெடு' },
  mem_app_title: { en: 'Membership Application', ta: 'உறுப்பினர் விண்ணப்பம்' },
  mem_app_sub: { en: 'Reviewed by Chapter Leadership & Regional Administration', ta: 'கிளைத் தலைவர்கள் & பிராந்திய நிர்வாகிகளால் ஆய்வு செய்யப்படும்' },
  mem_step_ch: { en: '1. Target Chapter *', ta: '1. விரும்பும் கிளை *' },
  mem_step_ind: { en: '2. Industry Category *', ta: '2. தொழில் பிரிவு *' },
  mem_seat_open: { en: 'seat is currently OPEN in', ta: 'இடம் தற்போது காலியாக உள்ளது:' },
  mem_seat_taken: { en: 'Category Seat Currently Held', ta: 'இந்தத் தொழில் இடம் தற்போது நிரம்பியுள்ளது' },
  mem_override_req: { en: 'Request administrator review for dual-category exception', ta: 'இரு-பிரிவு சிறப்பு அனுமதிக்கு நிர்வாகியிடம் கோருக' },
  mem_plan_label: { en: 'Membership Plan *', ta: 'உறுப்பினர் திட்டம் *' },
  mem_desc_label: { en: 'Business Description & Ideal Clients *', ta: 'வணிக விவரம் & இலக்கு வாடிக்கையாளர்கள் *' },
  mem_pay_notice: {
    en: 'Payment Safety Notice: Submitting this application does not charge any fee. Once your application is approved, payment is confirmed explicitly via bank transfer / verified gateway.',
    ta: 'கட்டணப் பாதுகாப்பு அறிவிப்பு: விண்ணப்பிக்கும்போது கட்டணம் வசூலிக்கப்படாது. அனுமதிக்குப் பிறகு உங்கள் உறுதிப்படுத்தலுடன் மட்டுமே கட்டணம் பெறப்படும்.',
  },
  mem_submit_btn: { en: 'Submit Membership Application', ta: 'விண்ணப்பத்தைச் சமர்ப்பி' },
  mem_submitting: { en: 'Submitting Application...', ta: 'சமர்ப்பிக்கிறது...' },

  // Events
  events_title: { en: 'Upcoming Summits, Workshops & Open Days', ta: 'வரவிருக்கும் மாநாடுகள், பயிலரங்குகள் & சந்திப்புகள்' },
  events_sub: {
    en: 'Reserve your seat at curated networking mixers, regional conclaves, and chapter visitor open days.',
    ta: 'சிறப்பு வணிக சந்திப்புகள், மாநாடுகள் மற்றும் விருந்தினர் திறந்த நாட்களில் உங்கள் இடத்தைப் பதிவு செய்யுங்கள்.',
  },
  ev_all: { en: 'All Events', ta: 'அனைத்து நிகழ்வுகளும்' },
  ev_visitor_day: { en: 'Visitor Open Days', ta: 'விருந்தினர் திறந்த நாட்கள்' },
  ev_summit: { en: 'Summits', ta: 'மாநாடுகள்' },
  ev_workshop: { en: 'Workshops', ta: 'பயிலரங்குகள்' },
  ev_networking: { en: 'Networking Mixers', ta: 'வணிக இணைப்பு' },
  ev_seats_reserved: { en: 'seats reserved', ta: 'இடங்கள் பதிவு' },
  ev_view_agenda: { en: 'View Agenda', ta: 'நிகழ்ச்சி நிரல்' },
  ev_register: { en: 'Register Now', ta: 'பதிவு செய்' },
  ev_signin_register: { en: 'Sign In to Register', ta: 'பதிவு செய்ய உள்நுழைக' },
  ev_agenda_title: { en: 'Event Agenda', ta: 'நிகழ்ச்சி நிரல்' },

  // Success Stories
  stories_eyebrow: { en: 'Impact & Case Studies', ta: 'வணிகத் தாக்கம் & வெற்றிக் கதைகள்' },
  stories_title: { en: 'Member Success Stories', ta: 'உறுப்பினர் வெற்றிக் கதைகள்' },
  stories_sub: {
    en: 'Explore documented partnerships and revenue milestones made possible through Tamil Vanigam chapters.',
    ta: 'தமிழ் வணிகம் கிளைகள் மூலம் சாத்தியமான கூட்டாண்மைகள் மற்றும் வருவாய் சாதனைகளைக் காணுங்கள்.',
  },
  stories_read_btn: { en: 'Read Full Case Study', ta: 'முழுக் கதையைப் படிக்கவும்' },
  stories_linked: { en: 'referrals linked', ta: 'இணைக்கப்பட்ட பரிந்துரைகள்' },
  stories_doc_impact: { en: 'Documented Business Impact', ta: 'பதிவான வணிக மதிப்பு' },
  stories_conn_refs: { en: 'Connected Referrals', ta: 'தொடர்புடைய பரிந்துரைகள்' },

  // Contact
  contact_eyebrow: { en: 'Connect With Us', ta: 'எங்களைத் தொடர்பு கொள்ள' },
  contact_title: { en: 'Contact Tamil Vanigam', ta: 'தமிழ் வணிகத்தைத் தொடர்பு கொள்ள' },
  contact_sub: {
    en: 'Questions about launching a chapter, membership eligibility, or regional partnerships? Our desk responds within one business day.',
    ta: 'புதிய கிளை தொடக்கம், உறுப்பினர் தகுதி அல்லது கூட்டாண்மை பற்றிய கேள்விகளுக்கு ஒரு பணி நாளில் பதிலளிப்போம்.',
  },
  contact_hq: { en: 'Global Headquarters', ta: 'தலைமையகம்' },
  contact_email_desk: { en: 'Email Desk', ta: 'மின்னஞ்சல் பிரிவு' },
  contact_phone_desk: { en: 'Telephone', ta: 'தொலைபேசி' },
  contact_form_title: { en: 'Send an Inquiry', ta: 'விசாரணை அனுப்புங்கள்' },
  contact_subject: { en: 'Subject *', ta: 'தலைப்பு *' },
  contact_message: { en: 'Message *', ta: 'செய்தி *' },
  contact_submit: { en: 'Submit Inquiry', ta: 'விசாரணையை அனுப்பு' },
  contact_sending: { en: 'Sending...', ta: 'அனுப்புகிறது...' },

  // Auth Pages
  login_title: { en: 'Sign In to Tamil Vanigam', ta: 'தமிழ் வணிகத்தில் உள்நுழைக' },
  login_sub: { en: 'Access your referrals, chapter meetings, directory, and analytics.', ta: 'உங்கள் பரிந்துரைகள், கிளை சந்திப்புகள், அடைவு மற்றும் பகுப்பாய்வுகளை அணுகவும்.' },
  login_forgot: { en: 'Forgot password?', ta: 'கடவுச்சொல் மறந்ததா?' },
  login_signing_in: { en: 'Signing in...', ta: 'உள்நுழைகிறது...' },
  login_new: { en: 'New to Tamil Vanigam?', ta: 'தமிழ் வணிகத்திற்கு புதியவரா?' },
  login_create: { en: 'Create an account', ta: 'கணக்கை உருவாக்கவும்' },
  login_demo_title: { en: 'Demo Sandbox Accounts', ta: 'மாதிரி (Demo) கணக்குகள்' },
  login_demo_desc: { en: 'Select any seeded role below to explore end-to-end features. Shared password:', ta: 'கீழே உள்ள எந்தக் கணக்கையும் தேர்ந்தெடுத்து சோதிக்கவும். பொது கடவுச்சொல்:' },

  reg_title: { en: 'Join Tamil Vanigam', ta: 'தமிழ் வணிகத்தில் இணைக' },
  reg_sub: { en: 'Create your secured account to verify your email, explore chapters, and apply for membership.', ta: 'உங்கள் பாதுகாப்பான கணக்கை உருவாக்கி மின்னஞ்சலைச் சரிபார்த்து கிளைகளில் இணையுங்கள்.' },
  reg_btn: { en: 'Create Account', ta: 'கணக்கை உருவாக்கு' },
  reg_creating: { en: 'Creating secured account...', ta: 'கணக்கு உருவாகிறது...' },
  reg_already: { en: 'Already a member?', ta: 'ஏற்கனவே உறுப்பினரா?' },

  verify_title: { en: 'Verify Your Email', ta: 'மின்னஞ்சலை சரிபார்க்கவும்' },
  verify_done_title: { en: 'Email Verified', ta: 'மின்னஞ்சல் சரிபார்க்கப்பட்டது' },
  verify_done_sub: { en: 'Your account email is confirmed and protected.', ta: 'உங்கள் கணக்கு மின்னஞ்சல் உறுதி செய்யப்பட்டு பாதுகாக்கப்பட்டுள்ளது.' },
  verify_otp_label: { en: '6-Digit Verification Code', ta: '6 இலக்க சரிபார்ப்புக் குறியீடு' },
  verify_btn: { en: 'Verify Email', ta: 'மின்னஞ்சலை சரிபார்' },
  verify_resend: { en: 'Resend Verification Email / Code', ta: 'சரிபார்ப்பு குறியீட்டை மீண்டும் அனுப்பு' },
  verify_continue: { en: 'Continue to Dashboard', ta: 'டாஷ்போர்டுக்குச் செல்க' },

  forgot_title: { en: 'Forgot Password', ta: 'கடவுச்சொல் மீட்டமைப்பு' },
  forgot_sub: { en: 'Enter your registered email to receive a secure reset link.', ta: 'மீட்டமைப்பு இணைப்பைப் பெற பதிவு செய்த மின்னஞ்சலை உள்ளிடவும்.' },
  forgot_btn: { en: 'Send Reset Link', ta: 'மீட்டமைப்பு இணைப்பை அனுப்பு' },
  reset_title: { en: 'Reset Password', ta: 'புதிய கடவுச்சொல் அமை' },
  reset_new_pw: { en: 'New Password', ta: 'புதிய கடவுச்சொல்' },
  reset_btn: { en: 'Update Password', ta: 'கடவுச்சொல்லைப் புதுப்பி' },

  // Password Strength
  pw_strength: { en: 'Password strength', ta: 'கடவுச்சொல் வலிமை' },
  pw_weak: { en: 'Weak', ta: 'பலவீனம்' },
  pw_fair: { en: 'Fair', ta: 'சாதாரணம்' },
  pw_good: { en: 'Good', ta: 'நன்று' },
  pw_strong: { en: 'Strong', ta: 'மிக வலுவானது' },
  pw_c1: { en: 'At least 8 characters', ta: 'குறைந்தது 8 எழுத்துகள்' },
  pw_c2: { en: 'Uppercase letter (A-Z)', ta: 'பெரிய எழுத்து (A-Z)' },
  pw_c3: { en: 'Lowercase letter (a-z)', ta: 'சிறிய எழுத்து (a-z)' },
  pw_c4: { en: 'Number (0-9)', ta: 'எண் (0-9)' },
  pw_c5: { en: 'Special symbol (!@#$...)', ta: 'சிறப்புக் குறியீடு (!@#$...)' },

  // Dashboard tabs & KPIs
  tab_overview: { en: 'Overview', ta: 'மேலோட்டம்' },
  tab_referrals: { en: 'Referrals', ta: 'பரிந்துரைகள்' },
  tab_connections: { en: 'Connections', ta: 'இணைப்புகள்' },
  tab_messages: { en: 'Messages', ta: 'செய்திகள்' },
  tab_meetings: { en: 'Meetings', ta: 'சந்திப்புகள்' },
  tab_profile: { en: 'Profile', ta: 'சுயவிவரம்' },
  tab_profile_check: { en: 'Profile Check', ta: 'சுயவிவர சரிபார்ப்பு' },
  tab_membership: { en: 'Membership', ta: 'உறுப்பினர்' },
  tab_security: { en: 'Security', ta: 'பாதுகாப்பு' },
  tab_notifications: { en: 'Notifications', ta: 'அறிவிப்புகள்' },
  btn_submit_referral: { en: 'Submit Referral', ta: 'பரிந்துரை அனுப்பு' },
  btn_apply_seat: { en: 'Apply for Chapter Seat', ta: 'கிளை இடத்திற்கு விண்ணப்பி' },
  btn_verify_email: { en: 'Verify Email', ta: 'மின்னஞ்சல் சரிபார்' },
  kpi_ref_given: { en: 'Referrals Given', ta: 'வழங்கிய பரிந்துரைகள்' },
  kpi_ref_recv: { en: 'Referrals Received', ta: 'பெற்ற பரிந்துரைகள்' },
  kpi_success: { en: 'Successful', ta: 'வெற்றி பெற்றவை' },
  kpi_biz_gen: { en: 'Business Generated', ta: 'உருவான வணிகம்' },
  kpi_conn_req: { en: 'Conn. Requests', ta: 'இணைப்பு கோரிக்கைகள்' },
  kpi_prof_comp: { en: 'Profile Complete', ta: 'சுயவிவர முழுமை' },
  chart_monthly_ref: { en: 'Monthly Referral Activity', ta: 'மாதாந்திர பரிந்துரை செயல்பாடு' },
  chart_biz_gen: { en: 'Business Generated (₹)', ta: 'உருவான வணிக மதிப்பு (₹)' },
  chart_conv_rate: { en: 'Referral Conversion Rate (%)', ta: 'பரிந்துரை மாற்ற விகிதம் (%)' },
  chart_net_growth: { en: 'Networking Growth', ta: 'வலையமைப்பு வளர்ச்சி' },
  dash_upcoming_mtgs: { en: 'Upcoming Chapter Meetings', ta: 'வரவிருக்கும் கிளை சந்திப்புகள்' },
  dash_ch_activity: { en: 'Recent Chapter Activity', ta: 'சமீபத்திய கிளை செயல்பாடு' },
  dash_recent_notif: { en: 'Recent Notifications', ta: 'சமீபத்திய அறிவிப்புகள்' },
  dash_mark_all_read: { en: 'Mark All Read', ta: 'அனைத்தும் படித்ததாகக் குறி' },
  dash_change_pw: { en: 'Change Password', ta: 'கடவுச்சொல் மாற்று' },
  dash_active_sessions: { en: 'Active Sessions', ta: 'செயலில் உள்ள சாதனங்கள்' },
  dash_signout_all: { en: 'Sign Out All', ta: 'அனைத்திலிருந்தும் வெளியேறு' },
  dash_sec_activity: { en: 'Recent Security Activity', ta: 'சமீபத்திய பாதுகாப்பு செயல்பாடு' },
  dash_save_profile: { en: 'Save Business Profile', ta: 'வணிகச் சுயவிவரத்தை சேமி' },
  dash_upload_photo: { en: 'Upload Photo', ta: 'புகைப்படம் பதிவேற்று' },

  // Profile Check
  pc_title: { en: 'Profile Verification & Readiness Check', ta: 'சுயவிவர சரிபார்ப்பு & முழுமை மதிப்பீடு' },
  pc_sub: {
    en: 'Complete all checks below to earn your Verified Member badge and rank higher in smart partner matching.',
    ta: 'சரிபார்க்கப்பட்ட உறுப்பினர் அடையாளத்தைப் பெறவும், வணிகப் பரிந்துரைகளில் முன்னிலை பெறவும் கீழே உள்ள படிகளை முடிக்கவும்.',
  },
  pc_verified: { en: 'Verified Profile', ta: 'சரிபார்க்கப்பட்ட சுயவிவரம்' },
  pc_almost: { en: 'Almost Ready', ta: 'ஏறக்குறைய தயார்' },
  pc_needs: { en: 'Needs Attention', ta: 'கவனம் தேவை' },
  pc_fix: { en: 'Complete →', ta: 'முடிக்கவும் →' },
  pc_done: { en: 'Done', ta: 'முடிந்தது' },
  pc_passed_suffix: { en: 'checks passed', ta: 'சரிபார்ப்புகள் முடிந்தன' },

  // Admin
  admin_eyebrow: { en: 'Administration & Governance', ta: 'நிர்வாகம் & ஆளுமை' },
  admin_title: { en: 'Tamil Vanigam Admin Console', ta: 'தமிழ் வணிகம் நிர்வாகப் பலகம்' },
  admin_overview: { en: 'Overview & Reports', ta: 'மேலோட்டம் & அறிக்கை' },
  admin_users: { en: 'Users & Roles', ta: 'பயனர்கள் & உரிமைகள்' },
  admin_chapters: { en: 'Chapters', ta: 'கிளைகள்' },
  admin_apps: { en: 'Applications', ta: 'விண்ணப்பங்கள்' },
  admin_industries: { en: 'Industries', ta: 'தொழில் பிரிவுகள்' },
  admin_referrals: { en: 'Referrals', ta: 'பரிந்துரைகள்' },
  admin_events: { en: 'Events', ta: 'நிகழ்வுகள்' },
  admin_plans: { en: 'Membership Plans', ta: 'உறுப்பினர் திட்டங்கள்' },
  admin_payments: { en: 'Payments', ta: 'கட்டணங்கள்' },
  admin_content: { en: 'Content & Broadcast', ta: 'உள்ளடக்கம் & அறிவிப்பு' },
  admin_audit: { en: 'Audit Logs', ta: 'தணிக்கைப் பதிவுகள்' },
  admin_outbox: { en: 'Email Outbox', ta: 'மின்னஞ்சல் வெளியேற்றம்' },
  admin_settings: { en: 'Settings', ta: 'அமைப்புகள்' },
};

interface LanguageContextValue {
  lang: Lang;
  setLang: (l: Lang) => void;
  toggleLang: () => void;
  t: (key: string, fallback?: string) => string;
  tIndustry: (name: string | null | undefined) => string;
  tStatus: (status: string | null | undefined) => string;
  tDay: (val: string | null | undefined) => string;
  tEventType: (val: string | null | undefined) => string;
  tRole: (val: string | null | undefined) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<Lang>(() => {
    try {
      return localStorage.getItem(LANG_KEY) === 'ta' ? 'ta' : 'en';
    } catch {
      return 'en';
    }
  });

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      localStorage.setItem(LANG_KEY, lang);
    } catch {
      // ignore
    }
  }, [lang]);

  const setLang = (l: Lang) => setLangState(l);
  const toggleLang = () => setLangState((prev) => (prev === 'en' ? 'ta' : 'en'));
  const t = (key: string, fallback?: string) => {
    const entry = TRANSLATIONS[key];
    if (!entry) return fallback || key;
    return entry[lang] || entry.en;
  };
  const lookup = (map: Record<string, string>, value: string | null | undefined) => {
    if (!value) return '';
    if (lang === 'en') return value;
    return map[value.toLowerCase().trim()] || value;
  };

  return (
    <LanguageContext.Provider
      value={{
        lang,
        setLang,
        toggleLang,
        t,
        tIndustry: (v) => lookup(INDUSTRY_TA, v),
        tStatus: (v) => lookup(STATUS_TA, v),
        tDay: (v) => lookup(DAY_FORMAT_TA, v),
        tEventType: (v) => lookup(EVENT_TYPE_TA, v),
        tRole: (v) => lookup(ROLE_TA, v),
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
};

export function useLang(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLang must be used inside LanguageProvider');
  return ctx;
}
