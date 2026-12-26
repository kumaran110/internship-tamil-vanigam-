export type RoleName = 'visitor' | 'member' | 'chapter_leader' | 'regional_admin' | 'super_admin';

export interface AuthUser {
  id: string;
  email: string;
  full_name: string;
  phone?: string | null;
  role: RoleName;
  role_label: string;
  email_verified: boolean;
  is_demo?: boolean;
  chapter_id?: string | null;
  chapter_name?: string | null;
  avatar_url?: string | null;
}

export interface PlatformStats {
  total_members: number;
  active_chapters: number;
  referrals_exchanged: number;
  closed_business_value: number;
  pipeline_value: number;
  converted_referrals: number;
  conversion_rate: number;
  includes_demo_data: boolean;
}

export interface Industry {
  id: number;
  name: string;
  slug: string;
  description?: string;
  icon?: string;
  default_exclusive: number;
  member_count?: number;
  occupied_seats?: number;
  seats_count?: number;
  is_active?: number;
}

export interface Chapter {
  id: string;
  code: string;
  name: string;
  region: string;
  city: string;
  country: string;
  address: string;
  latitude: number;
  longitude: number;
  meeting_day: string;
  meeting_time: string;
  meeting_format: string;
  description?: string;
  leader_user_id?: string | null;
  leader_name?: string | null;
  leader_email?: string | null;
  leader_designation?: string | null;
  leader_business?: string | null;
  enforce_exclusivity: number;
  max_members: number;
  is_featured: number;
  status: string;
  is_demo?: number;
  member_count: number;
  referral_count?: number;
  business_generated?: number;
  upcoming_events_count?: number;
  open_categories_count?: number;
  occupied_industries?: Array<{ id: number; name: string; slug: string }>;
  referral_stats?: {
    total_referrals: number;
    converted_referrals: number;
    closed_value: number;
    pipeline_value: number;
  };
}

export interface MemberSummary {
  id: string;
  full_name: string;
  role: string;
  is_demo?: number;
  avatar_url?: string | null;
  business_name?: string | null;
  designation?: string | null;
  bio?: string | null;
  services_offered?: string | null;
  location_city?: string | null;
  location_region?: string | null;
  country?: string | null;
  website?: string | null;
  linkedin_url?: string | null;
  skills?: string | null;
  business_requirements?: string | null;
  networking_interests?: string | null;
  profile_completion?: number;
  industry_id?: number | null;
  industry_name?: string | null;
  chapter_id?: string | null;
  chapter_name?: string | null;
  chapter_role?: string | null;
  referrals_given?: number;
  referrals_converted?: number;
  contact_email?: string | null;
  contact_phone?: string | null;
  can_view_contact?: boolean;
  connection_status?: string | null;
  is_favorite?: boolean;
}

export type ReferralStatus =
  | 'new'
  | 'submitted'
  | 'accepted'
  | 'contacted'
  | 'in_progress'
  | 'converted'
  | 'closed'
  | 'rejected';

export interface Referral {
  id: string;
  referral_code: string;
  chapter_id?: string | null;
  chapter_name?: string | null;
  from_user_id: string;
  from_name: string;
  from_business?: string | null;
  to_user_id: string;
  to_name: string;
  to_business?: string | null;
  prospect_name: string;
  prospect_company?: string | null;
  prospect_email?: string | null;
  prospect_phone?: string | null;
  referral_type: string;
  estimated_value: number;
  actual_value: number;
  currency: string;
  status: ReferralStatus;
  notes?: string | null;
  referral_date: string;
  is_demo?: number;
  created_at: string;
  updated_at: string;
}

export interface EventItem {
  id: string;
  chapter_id?: string | null;
  chapter_name?: string | null;
  organizer_name?: string | null;
  title: string;
  event_type: 'chapter_meeting' | 'networking' | 'workshop' | 'summit' | 'visitor_day';
  description?: string | null;
  agenda?: string | null;
  venue: string;
  city: string;
  start_time: string;
  end_time: string;
  capacity: number;
  registered_count: number;
  status: string;
  my_rsvp?: string | null;
  is_demo?: number;
}

export interface MembershipPlan {
  id: string;
  code: string;
  name: string;
  description?: string;
  price_inr: number;
  billing_cycle: 'annual' | 'semi_annual' | 'quarterly';
  features: string[];
  is_recommended: number;
  is_active: number;
}

export interface Testimonial {
  id: string;
  author_name: string;
  author_role: string;
  company_name: string;
  chapter_name?: string | null;
  quote: string;
  impact_highlight?: string | null;
  rating: number;
  is_demo?: number;
}

export interface SuccessStory {
  id: string;
  slug: string;
  title: string;
  summary: string;
  story_body: string;
  member_name: string;
  company_name: string;
  industry_name: string;
  chapter_name: string;
  impact_value: number;
  referrals_count: number;
  image_url?: string | null;
  is_demo?: number;
}

export interface NotificationItem {
  id: string;
  category: string;
  title: string;
  body: string;
  link?: string | null;
  is_read: number;
  created_at: string;
}
