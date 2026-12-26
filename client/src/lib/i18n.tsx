import React, { createContext, useContext, useEffect, useState } from 'react';

export type Lang = 'en' | 'ta';

const LANG_KEY = 'tv_lang';

const TRANSLATIONS: Record<string, { en: string; ta: string }> = {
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
  nav_join: { en: 'Join the Network', ta: 'வலையமைப்பில் இணைக' },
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

  // Hero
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

  // Stats
  stat_members: { en: 'Active Members', ta: 'செயலில் உள்ள உறுப்பினர்கள்' },
  stat_members_sub: { en: 'Vetted professionals & leaders', ta: 'சரிபார்க்கப்பட்ட வணிகத் தலைவர்கள்' },
  stat_chapters: { en: 'Active Chapters', ta: 'செயலில் உள்ள கிளைகள்' },
  stat_chapters_sub: { en: 'India & global diaspora hubs', ta: 'இந்தியா & உலகளாவிய மையங்கள்' },
  stat_referrals: { en: 'Referrals Exchanged', ta: 'பரிமாறப்பட்ட பரிந்துரைகள்' },
  stat_business: { en: 'Business Generated', ta: 'உருவான வணிக மதிப்பு' },
  stat_demo_note: {
    en: 'Live database metrics currently include clearly marked demo seed records.',
    ta: 'இந்தத் தரவுகளில் மாதிரி (Demo) பதிவுகள் சேர்க்கப்பட்டுள்ளன.',
  },

  // Home Sections
  hiw_eyebrow: { en: 'Structured Methodology', ta: 'திட்டமிட்ட செயல்முறை' },
  hiw_title: {
    en: 'How Tamil Vanigam Turns Connections Into Growth',
    ta: 'தமிழ் வணிகம் இணைப்புகளை வளர்ச்சியாக மாற்றும் விதம்',
  },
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

  cta_eyebrow: { en: 'Lock Your Category Seat', ta: 'உங்கள் தொழில் இடத்தைப் பெறுங்கள்' },
  cta_title: {
    en: 'Ready to Grow With a Trusted Executive Circle?',
    ta: 'நம்பகமான வணிகக் குழுவுடன் வளரத் தயாரா?',
  },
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

  // Dashboard tabs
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

  // Common pages
  login_title: { en: 'Sign In to Tamil Vanigam', ta: 'தமிழ் வணிகத்தில் உள்நுழைக' },
  login_sub: {
    en: 'Access your referrals, chapter meetings, directory, and analytics.',
    ta: 'உங்கள் பரிந்துரைகள், கிளை சந்திப்புகள், அடைவு மற்றும் பகுப்பாய்வுகளை அணுகவும்.',
  },
  chapters_title: { en: 'Discover Active Tamil Vanigam Chapters', ta: 'செயலில் உள்ள தமிழ் வணிகம் கிளைகளைக் கண்டறியவும்' },
  directory_title: { en: 'Connect With Vetted Business Leaders', ta: 'சரிபார்க்கப்பட்ட வணிகத் தலைவர்களுடன் இணையுங்கள்' },
  events_title: { en: 'Upcoming Summits, Workshops & Open Days', ta: 'வரவிருக்கும் மாநாடுகள், பயிலரங்குகள் & சந்திப்புகள்' },
  membership_title: { en: 'Invest in Structured, Accountable Growth', ta: 'திட்டமிட்ட வணிக வளர்ச்சியில் முதலீடு செய்யுங்கள்' },
  contact_title: { en: 'Contact Tamil Vanigam', ta: 'தமிழ் வணிகத்தைத் தொடர்பு கொள்ள' },
  stories_title: { en: 'Member Success Stories', ta: 'உறுப்பினர் வெற்றிக் கதைகள்' },
  about_title: {
    en: 'Reimagining Relationship-Led Commerce for Modern Entrepreneurs.',
    ta: 'நவீன தொழில்முனைவோருக்கான நம்பிக்கை அடிப்படையிலான வணிகம்.',
  },
  loading: { en: 'Loading...', ta: 'ஏற்றுகிறது...' },
  waking_server: {
    en: 'Connecting to server (first load may take a moment)...',
    ta: 'சேவையகத்துடன் இணைகிறது (முதல் முறை சற்று நேரம் எடுக்கலாம்)...',
  },
};

interface LanguageContextValue {
  lang: Lang;
  setLang: (l: Lang) => void;
  toggleLang: () => void;
  t: (key: string, fallback?: string) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<Lang>(() => {
    try {
      const saved = localStorage.getItem(LANG_KEY);
      return saved === 'ta' ? 'ta' : 'en';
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

  return (
    <LanguageContext.Provider value={{ lang, setLang, toggleLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
};

export function useLang(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLang must be used inside LanguageProvider');
  return ctx;
}
