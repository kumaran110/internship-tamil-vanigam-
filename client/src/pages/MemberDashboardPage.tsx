import React, { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowLeftRight,
  Bell,
  CalendarDays,
  CheckCircle2,
  CreditCard,
  Handshake,
  History,
  LayoutDashboard,
  Lock,
  MessageSquare,
  Plus,
  Send,
  ShieldCheck,
  Trash2,
  TrendingUp,
  Upload,
  User,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api, resolveAssetUrl } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useLang } from '../lib/i18n';
import { formatDate, formatDateTime, formatINR, getInitials, REFERRAL_STATUS_META } from '../lib/format';
import type { Industry, MemberSummary, MembershipPlan, NotificationItem, Referral, ReferralStatus } from '../types';
import { AlertBanner, EmptyState, LoadingBlock, Modal, StatusBadge } from '../components/ui';
import { PasswordStrength, evaluatePassword } from '../components/PasswordStrength';
import { ProfileCheckCard } from '../components/ProfileCheckCard';

type Tab = 'overview' | 'referrals' | 'connections' | 'messages' | 'meetings' | 'profile' | 'profile_check' | 'membership' | 'security' | 'notifications';

const TABS: Array<{ id: Tab; key: string; icon: React.ReactNode }> = [
  { id: 'overview', key: 'tab_overview', icon: <LayoutDashboard className="h-4 w-4" /> },
  { id: 'referrals', key: 'tab_referrals', icon: <ArrowLeftRight className="h-4 w-4" /> },
  { id: 'connections', key: 'tab_connections', icon: <Users className="h-4 w-4" /> },
  { id: 'messages', key: 'tab_messages', icon: <MessageSquare className="h-4 w-4" /> },
  { id: 'meetings', key: 'tab_meetings', icon: <CalendarDays className="h-4 w-4" /> },
  { id: 'profile', key: 'tab_profile', icon: <User className="h-4 w-4" /> },
  { id: 'profile_check', key: 'tab_profile_check', icon: <UserCheck className="h-4 w-4" /> },
  { id: 'membership', key: 'tab_membership', icon: <CreditCard className="h-4 w-4" /> },
  { id: 'security', key: 'tab_security', icon: <ShieldCheck className="h-4 w-4" /> },
  { id: 'notifications', key: 'tab_notifications', icon: <Bell className="h-4 w-4" /> },
];

export const MemberDashboardPage: React.FC = () => {
  const { user, refreshUser, refreshNotificationsCount } = useAuth();
  const { t, tStatus, tRole, tIndustry } = useLang();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = (searchParams.get('tab') as Tab) || 'overview';
  const [tab, setTab] = useState<Tab>(TABS.some((t) => t.id === initialTab) ? initialTab : 'overview');

  const [dash, setDash] = useState<any>(null);
  const [referrals, setReferrals] = useState<Referral[]>([]);
  const [refFilterDir, setRefFilterDir] = useState<'all' | 'given' | 'received'>('all');
  const [refFilterStatus, setRefFilterStatus] = useState('');
  const [allMembers, setAllMembers] = useState<MemberSummary[]>([]);
  const [connections, setConnections] = useState<any[]>([]);
  const [messages, setMessages] = useState<any[]>([]);
  const [meetings, setMeetings] = useState<any[]>([]);
  const [visitors, setVisitors] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [membershipData, setMembershipData] = useState<any>(null);
  const [plans, setPlans] = useState<MembershipPlan[]>([]);
  const [industries, setIndustries] = useState<Industry[]>([]);
  const [profileForm, setProfileForm] = useState<any>({});
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Modals
  const [newRefOpen, setNewRefOpen] = useState(Boolean(searchParams.get('to')));
  const [newRef, setNewRef] = useState({
    to_user_id: searchParams.get('to') || '',
    prospect_name: '',
    prospect_company: '',
    prospect_email: '',
    prospect_phone: '',
    referral_type: 'warm_intro',
    estimated_value: '250000',
    notes: '',
  });
  const [updateRef, setUpdateRef] = useState<Referral | null>(null);
  const [updateForm, setUpdateForm] = useState({ status: 'accepted' as ReferralStatus, actual_value: '', note: '' });
  const [historyRef, setHistoryRef] = useState<{ referral: Referral; history: any[] } | null>(null);

  // Message compose
  const [msgTo, setMsgTo] = useState('');
  const [msgSubject, setMsgSubject] = useState('');
  const [msgBody, setMsgBody] = useState('');

  // Chapter Leader meeting modal
  const [newMeetingOpen, setNewMeetingOpen] = useState(false);
  const [meetingForm, setMeetingForm] = useState({
    title: '',
    meeting_date: '2027-01-12',
    start_time: '07:15 AM',
    duration_minutes: 90,
    venue: '',
    agenda: '',
  });

  // Manual payment confirmation modal
  const [payForm, setPayForm] = useState({ plan_id: '', method: 'bank_transfer', reference_no: '', explicit_confirmation: false });

  // Security & sessions state
  const [sessions, setSessions] = useState<any[]>([]);
  const [secEvents, setSecEvents] = useState<any[]>([]);
  const [pwForm, setPwForm] = useState({ current_password: '', new_password: '' });

  const isLeaderOrAdmin = user && ['chapter_leader', 'regional_admin', 'super_admin'].includes(user.role);
  const canSubmitReferral = user && ['member', 'chapter_leader', 'regional_admin', 'super_admin'].includes(user.role);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [d, mList, indRes, plRes] = await Promise.all([
        api<any>('/api/dashboard/member'),
        api<{ members: MemberSummary[] }>('/api/members'),
        api<{ industries: Industry[] }>('/api/public/industries'),
        api<{ plans: MembershipPlan[] }>('/api/membership/plans'),
      ]);
      setDash(d);
      setAllMembers(mList.members.filter((m) => m.id !== user?.id));
      setIndustries(indRes.industries);
      setPlans(plRes.plans);
      if (plRes.plans[0] && !payForm.plan_id) {
        setPayForm((p) => ({ ...p, plan_id: plRes.plans.find((x) => x.is_recommended)?.id || plRes.plans[0].id }));
      }
    } finally {
      setLoading(false);
    }
  }, [user?.id, payForm.plan_id]);

  const loadTabData = useCallback(
    async (activeTab: Tab) => {
      if (activeTab === 'referrals') {
        const p = new URLSearchParams({ scope: 'mine', direction: refFilterDir });
        if (refFilterStatus) p.set('status', refFilterStatus);
        const res = await api<{ referrals: Referral[] }>(`/api/referrals?${p.toString()}`);
        setReferrals(res.referrals);
      } else if (activeTab === 'connections') {
        const res = await api<{ connections: any[] }>('/api/connections');
        setConnections(res.connections);
      } else if (activeTab === 'messages') {
        const res = await api<{ messages: any[] }>('/api/connections/messages/inbox');
        setMessages(res.messages);
      } else if (activeTab === 'meetings') {
        const res = await api<{ meetings: any[]; visitors: any[] }>('/api/events/meetings/list');
        setMeetings(res.meetings);
        setVisitors(res.visitors);
      } else if (activeTab === 'profile') {
        const res = await api<{ profile: any }>('/api/members/me/profile');
        setProfileForm({
          ...res.profile,
          share_contact_publicly: Boolean(res.profile?.share_contact_publicly),
        });
      } else if (activeTab === 'membership') {
        const res = await api<any>('/api/membership/my');
        setMembershipData(res);
      } else if (activeTab === 'security') {
        const [sessRes, evRes] = await Promise.all([
          api<{ sessions: any[] }>('/api/auth/sessions'),
          api<{ events: any[] }>('/api/auth/security-events'),
        ]);
        setSessions(sessRes.sessions);
        setSecEvents(evRes.events);
      } else if (activeTab === 'notifications') {
        const res = await api<{ notifications: NotificationItem[] }>('/api/notifications');
        setNotifications(res.notifications);
      }
    },
    [refFilterDir, refFilterStatus]
  );

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    loadTabData(tab);
  }, [tab, loadTabData]);

  const switchTab = (t: Tab) => {
    setTab(t);
    setSearchParams({ tab: t });
  };

  const handleSubmitReferral = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api<{ message: string }>('/api/referrals', {
        method: 'POST',
        body: JSON.stringify({
          ...newRef,
          estimated_value: Number(newRef.estimated_value || 0),
        }),
      });
      setFeedback({ type: 'success', message: res.message });
      setNewRefOpen(false);
      setNewRef({ to_user_id: '', prospect_name: '', prospect_company: '', prospect_email: '', prospect_phone: '', referral_type: 'warm_intro', estimated_value: '250000', notes: '' });
      loadTabData('referrals');
      loadAll();
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message });
    }
  };

  const handleUpdateReferral = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!updateRef) return;
    try {
      await api(`/api/referrals/${updateRef.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: updateForm.status,
          actual_value: updateForm.actual_value !== '' ? Number(updateForm.actual_value) : undefined,
          note: updateForm.note,
        }),
      });
      setFeedback({ type: 'success', message: `Referral ${updateRef.referral_code} updated to ${updateForm.status}.` });
      setUpdateRef(null);
      loadTabData('referrals');
      loadAll();
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message });
    }
  };

  const openHistory = async (id: string) => {
    const res = await api<{ referral: Referral; history: any[] }>(`/api/referrals/${id}`);
    setHistoryRef(res);
  };

  const handleConnectionAction = async (id: string, status: 'accepted' | 'declined', contact_shared = true) => {
    await api(`/api/connections/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status, contact_shared }),
    });
    setFeedback({ type: 'success', message: `Connection ${status}.` });
    loadTabData('connections');
    loadAll();
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api('/api/connections/messages', {
        method: 'POST',
        body: JSON.stringify({ recipient_id: msgTo, subject: msgSubject, body: msgBody }),
      });
      setMsgBody('');
      setMsgSubject('');
      setFeedback({ type: 'success', message: 'Message sent.' });
      loadTabData('messages');
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message });
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api<{ message: string; profile_completion: number }>('/api/members/me/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          full_name: profileForm.full_name,
          phone: profileForm.phone,
          business_name: profileForm.business_name,
          industry_id: profileForm.industry_id ? Number(profileForm.industry_id) : null,
          designation: profileForm.designation,
          bio: profileForm.bio,
          services_offered: profileForm.services_offered,
          location_city: profileForm.location_city,
          location_region: profileForm.location_region,
          country: profileForm.country,
          contact_email: profileForm.contact_email,
          contact_phone: profileForm.contact_phone,
          share_contact_publicly: Boolean(profileForm.share_contact_publicly),
          website: profileForm.website,
          linkedin_url: profileForm.linkedin_url,
          skills: profileForm.skills,
          business_requirements: profileForm.business_requirements,
          networking_interests: profileForm.networking_interests,
        }),
      });
      setProfileForm({ ...profileForm, profile_completion: res.profile_completion });
      setFeedback({ type: 'success', message: `${res.message} Completion: ${res.profile_completion}%.` });
      refreshUser();
      loadAll();
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message });
    }
  };

  const handleAvatarUpload = async (file: File) => {
    const fd = new FormData();
    fd.append('avatar', file);
    try {
      const res = await api<{ avatar_url: string; message: string }>('/api/members/me/avatar', {
        method: 'POST',
        body: fd,
      });
      setProfileForm({ ...profileForm, avatar_url: res.avatar_url });
      setFeedback({ type: 'success', message: res.message });
      refreshUser();
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message });
    }
  };

  const handleScheduleMeeting = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.chapter_id) {
      setFeedback({ type: 'error', message: 'You are not assigned to a chapter yet.' });
      return;
    }
    try {
      await api('/api/events/meetings', {
        method: 'POST',
        body: JSON.stringify({
          ...meetingForm,
          chapter_id: user.chapter_id,
          duration_minutes: Number(meetingForm.duration_minutes),
        }),
      });
      setFeedback({ type: 'success', message: 'Chapter meeting scheduled.' });
      setNewMeetingOpen(false);
      loadTabData('meetings');
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message });
    }
  };

  const handlePaymentConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api<{ message: string }>('/api/membership/payments/confirm-request', {
        method: 'POST',
        body: JSON.stringify(payForm),
      });
      setFeedback({ type: 'success', message: res.message });
      setPayForm({ ...payForm, reference_no: '', explicit_confirmation: false });
      loadTabData('membership');
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message });
    }
  };

  const markAllRead = async () => {
    await api('/api/notifications/read-all', { method: 'POST' });
    loadTabData('notifications');
    refreshNotificationsCount();
    loadAll();
  };

  if (loading && !dash) return <LoadingBlock label="Loading your member workspace..." />;

  const kpis = dash?.kpis || {};
  const charts = dash?.charts || [];

  return (
    <div className="min-h-[85vh] bg-surface-light">
      {/* Workspace Header */}
      <div className="border-b border-surface-border bg-white">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3.5">
              {user?.avatar_url ? (
                <img src={resolveAssetUrl(user.avatar_url)} alt={user.full_name} className="h-12 w-12 rounded-xl object-cover border border-surface-border" />
              ) : (
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-navy text-base font-extrabold text-brand-gold">
                  {getInitials(user?.full_name)}
                </div>
              )}
              <div>
                <h1 className="text-xl font-extrabold text-navy">{user?.full_name}</h1>
                <p className="text-xs text-slate-500">
                  {tRole(user?.role) || user?.role_label} {user?.chapter_name ? `· ${user.chapter_name}` : ''}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {!user?.email_verified && (
                <button
                  onClick={async () => {
                    await api('/api/auth/resend-verification', { method: 'POST' });
                    setFeedback({ type: 'success', message: 'Verification email queued in outbox.' });
                  }}
                  className="btn-secondary text-xs text-amber-800 border-amber-300 bg-amber-50"
                >
                  {t('btn_verify_email')}
                </button>
              )}
              {canSubmitReferral ? (
                <button onClick={() => setNewRefOpen(true)} className="btn-gold text-xs">
                  <Handshake className="h-4 w-4" /> {t('btn_submit_referral')}
                </button>
              ) : (
                <Link to="/membership" className="btn-gold text-xs">
                  {t('btn_apply_seat')}
                </Link>
              )}
            </div>
          </div>

          {/* Tab Bar */}
          <div className="mt-5 -mb-px flex gap-1 overflow-x-auto pb-px">
            {TABS.map((item) => (
              <button
                key={item.id}
                onClick={() => switchTab(item.id)}
                className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-3.5 py-2.5 text-sm font-semibold transition-colors ${
                  tab === item.id
                    ? 'border-brand-blue text-brand-blue'
                    : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-navy'
                }`}
              >
                {item.icon} {t(item.key)}
                {item.id === 'notifications' && kpis.unread_notifications > 0 && (
                  <span className="rounded-full bg-brand-gold px-1.5 py-0.5 text-[10px] font-bold text-navy">
                    {kpis.unread_notifications}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
        {feedback && <AlertBanner type={feedback.type} message={feedback.message} onDismiss={() => setFeedback(null)} />}

        {/* OVERVIEW TAB */}
        {tab === 'overview' && (
          <div className="space-y-6">
            {(kpis.profile_completion ?? 0) < 100 && (
              <ProfileCheckCard compact onJumpProfile={() => switchTab('profile')} />
            )}
            <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
              {[
                { label: t('kpi_ref_given'), value: kpis.referrals_given ?? 0, tone: 'text-navy' },
                { label: t('kpi_ref_recv'), value: kpis.referrals_received ?? 0, tone: 'text-brand-blue' },
                { label: t('kpi_success'), value: kpis.successful_referrals ?? 0, tone: 'text-emerald-700' },
                { label: t('kpi_biz_gen'), value: formatINR(kpis.business_generated || 0, true), tone: 'text-emerald-700' },
                { label: t('kpi_conn_req'), value: kpis.pending_connections ?? 0, tone: 'text-brand-gold-dark' },
                { label: t('kpi_prof_comp'), value: `${kpis.profile_completion ?? 0}%`, tone: 'text-navy' },
              ].map((card) => (
                <div key={card.label} className="card p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{card.label}</p>
                  <p className={`mt-1.5 text-2xl font-extrabold tabular-nums ${card.tone}`}>{card.value}</p>
                </div>
              ))}
            </div>

            {/* 4 Charts */}
            <div className="grid gap-6 lg:grid-cols-2">
              <div className="card p-6">
                <h3 className="text-sm font-bold text-navy">{t('chart_monthly_ref')}</h3>
                <p className="text-xs text-slate-500">Referrals given vs received by month</p>
                <div className="mt-4 h-60">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={charts}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="given" name="Given" fill="#101D35" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="received" name="Received" fill="#2457A7" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="card p-6">
                <h3 className="text-sm font-bold text-navy">{t('chart_biz_gen')}</h3>
                <p className="text-xs text-slate-500">Verified closed referral revenue over time</p>
                <div className="mt-4 h-60">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={charts}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `₹${Math.round(v / 1000)}K`} />
                      <Tooltip formatter={(val: number) => formatINR(val)} />
                      <Area type="monotone" dataKey="business_value" name="Revenue" stroke="#D9A441" fill="#FBF5E8" strokeWidth={2.5} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="card p-6">
                <h3 className="text-sm font-bold text-navy">{t('chart_conv_rate')}</h3>
                <p className="text-xs text-slate-500">Monthly percentage of converted or closed referrals</p>
                <div className="mt-4 h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={charts}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                      <YAxis unit="%" domain={[0, 100]} tick={{ fontSize: 11 }} />
                      <Tooltip formatter={(val: number) => `${val}%`} />
                      <Line type="monotone" dataKey="conversion_rate" name="Conversion %" stroke="#2457A7" strokeWidth={2.5} dot={{ r: 4 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="card p-6">
                <h3 className="text-sm font-bold text-navy">{t('chart_net_growth')}</h3>
                <p className="text-xs text-slate-500">Cumulative accepted business connections</p>
                <div className="mt-4 h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={charts}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Line type="monotone" dataKey="network_growth" name="Connections" stroke="#101D35" strokeWidth={2.5} dot={{ r: 4, fill: '#D9A441' }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            <div className="grid gap-6 lg:grid-cols-3">
              <div className="card p-5">
                <h3 className="text-sm font-bold text-navy">{t('dash_upcoming_mtgs')}</h3>
                <div className="mt-3 space-y-2.5">
                  {(dash?.upcoming_meetings || []).length === 0 ? (
                    <p className="text-xs text-slate-500">No chapter meetings scheduled yet.</p>
                  ) : (
                    dash.upcoming_meetings.map((m: any) => (
                      <div key={m.id} className="rounded-lg bg-surface-light p-3 text-xs">
                        <p className="font-bold text-navy">{m.title}</p>
                        <p className="mt-0.5 text-slate-500">{m.meeting_date} · {m.start_time} · {m.venue}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="card p-5">
                <h3 className="text-sm font-bold text-navy">{t('dash_ch_activity')}</h3>
                <div className="mt-3 space-y-2.5">
                  {(dash?.chapter_activity || []).length === 0 ? (
                    <p className="text-xs text-slate-500">Join a chapter to track live peer referral activity.</p>
                  ) : (
                    dash.chapter_activity.map((a: any) => (
                      <div key={a.referral_code} className="flex items-center justify-between gap-2 rounded-lg bg-surface-light p-3 text-xs">
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-navy">{a.from_name} → {a.to_name}</p>
                          <p className="text-slate-500">{a.referral_date}</p>
                        </div>
                        <StatusBadge className={REFERRAL_STATUS_META[a.status]?.className}>
                          {tStatus(a.status)}
                        </StatusBadge>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="card p-5">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-navy">{t('dash_recent_notif')}</h3>
                  <button onClick={() => switchTab('notifications')} className="text-xs font-semibold text-brand-blue hover:underline">{t('view_all')}</button>
                </div>
                <div className="mt-3 space-y-2.5">
                  {(dash?.recent_notifications || []).slice(0, 4).map((n: NotificationItem) => (
                    <div key={n.id} className={`rounded-lg p-3 text-xs ${n.is_read ? 'bg-surface-light/60' : 'bg-brand-blue-light/60 border border-blue-100'}`}>
                      <p className="font-bold text-navy">{n.title}</p>
                      <p className="mt-0.5 text-slate-600 line-clamp-2">{n.body}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* REFERRALS TAB */}
        {tab === 'referrals' && (
          <div className="space-y-4">
            <div className="card flex flex-wrap items-center justify-between gap-3 p-4">
              <div className="flex flex-wrap gap-2">
                {(['all', 'given', 'received'] as const).map((d) => (
                  <button
                    key={d}
                    onClick={() => setRefFilterDir(d)}
                    className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold capitalize ${
                      refFilterDir === d ? 'bg-navy text-white' : 'bg-surface-light text-slate-600 hover:text-navy'
                    }`}
                  >
                    {d} Referrals
                  </button>
                ))}
                <select className="input-field py-1.5 text-xs w-auto" value={refFilterStatus} onChange={(e) => setRefFilterStatus(e.target.value)}>
                  <option value="">All Statuses</option>
                  {Object.entries(REFERRAL_STATUS_META).map(([k, v]) => (
                    <option key={k} value={k}>{v.label}</option>
                  ))}
                </select>
              </div>
              {canSubmitReferral && (
                <button onClick={() => setNewRefOpen(true)} className="btn-gold text-xs">
                  <Plus className="h-4 w-4" /> New Referral
                </button>
              )}
            </div>

            {referrals.length === 0 ? (
              <EmptyState
                icon={<Handshake className="h-10 w-10" />}
                title="No referrals found"
                description="Submit a warm business referral to a fellow chapter member to start tracking outcomes."
              />
            ) : (
              <div className="card overflow-x-auto">
                <table className="w-full min-w-[820px] text-left text-sm">
                  <thead className="border-b border-surface-border bg-surface-light text-xs font-bold uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Code / Date</th>
                      <th className="px-4 py-3">Prospect</th>
                      <th className="px-4 py-3">From → To</th>
                      <th className="px-4 py-3">Est. Value</th>
                      <th className="px-4 py-3">Actual Value</th>
                      <th className="px-4 py-3">{t('status')}</th>
                      <th className="px-4 py-3 text-right">{t('actions')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-surface-border">
                    {referrals.map((r) => (
                      <tr key={r.id} className="hover:bg-surface-light/50">
                        <td className="px-4 py-3">
                          <p className="font-mono text-xs font-bold text-navy">{r.referral_code}</p>
                          <p className="text-[11px] text-slate-500">{formatDate(r.referral_date)}</p>
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-semibold text-navy">{r.prospect_name}</p>
                          <p className="text-xs text-slate-500">{r.prospect_company || '—'}</p>
                        </td>
                        <td className="px-4 py-3 text-xs">
                          <p><span className="text-slate-400">From:</span> <strong className="text-navy">{r.from_name}</strong></p>
                          <p><span className="text-slate-400">To:</span> <strong className="text-brand-blue">{r.to_name}</strong></p>
                        </td>
                        <td className="px-4 py-3 text-xs font-semibold tabular-nums text-slate-700">{formatINR(r.estimated_value)}</td>
                        <td className="px-4 py-3 text-xs font-bold tabular-nums text-emerald-700">
                          {r.actual_value > 0 ? formatINR(r.actual_value) : '—'}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge className={REFERRAL_STATUS_META[r.status]?.className}>
                            {tStatus(r.status)}
                          </StatusBadge>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex gap-1.5">
                            <button onClick={() => openHistory(r.id)} className="btn-secondary px-2.5 py-1.5 text-xs" title="Timeline">
                              <History className="h-3.5 w-3.5" />
                            </button>
                            <button
                              onClick={() => {
                                setUpdateRef(r);
                                setUpdateForm({ status: r.status, actual_value: r.actual_value > 0 ? String(r.actual_value) : '', note: '' });
                              }}
                              className="btn-primary px-2.5 py-1.5 text-xs"
                            >
                              {t('update')}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* CONNECTIONS TAB */}
        {tab === 'connections' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-navy">Business Connections ({connections.length})</h2>
              <Link to="/directory" className="btn-primary text-xs">Find More Partners</Link>
            </div>
            {connections.length === 0 ? (
              <EmptyState icon={<Users className="h-10 w-10" />} title="No connections yet" description="Explore the Business Directory to connect with trusted founders." />
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {connections.map((c) => (
                  <div key={c.id} className="card p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <Link to={`/directory/${c.peer_id}`} className="text-base font-bold text-navy hover:text-brand-blue">{c.peer_name}</Link>
                        <p className="text-xs text-slate-600">{c.peer_designation} · {c.peer_business}</p>
                        <p className="mt-1 text-[11px] text-slate-500">{c.peer_industry} · {c.peer_chapter || c.peer_city}</p>
                      </div>
                      <StatusBadge className={c.status === 'accepted' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-amber-50 text-amber-800 border-amber-200'}>
                        {c.status}
                      </StatusBadge>
                    </div>
                    {c.message && <p className="mt-3 rounded-lg bg-surface-light p-2.5 text-xs text-slate-600">“{c.message}”</p>}
                    {c.status === 'accepted' && c.peer_email && (
                      <p className="mt-2 text-xs text-emerald-800 font-medium">Shared: {c.peer_email} {c.peer_phone ? `· ${c.peer_phone}` : ''}</p>
                    )}
                    <div className="mt-4 flex flex-wrap gap-2">
                      {c.status === 'pending' && c.direction === 'incoming' && (
                        <>
                          <button onClick={() => handleConnectionAction(c.id, 'accepted', true)} className="btn-primary text-xs">Accept & Share Contact</button>
                          <button onClick={() => handleConnectionAction(c.id, 'declined', false)} className="btn-secondary text-xs text-rose-600">Decline</button>
                        </>
                      )}
                      {c.status === 'accepted' && (
                        <button
                          onClick={() => {
                            setMsgTo(c.peer_id);
                            switchTab('messages');
                          }}
                          className="btn-secondary text-xs"
                        >
                          <MessageSquare className="h-3.5 w-3.5" /> Message
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* MESSAGES TAB */}
        {tab === 'messages' && (
          <div className="grid gap-6 lg:grid-cols-3">
            <form onSubmit={handleSendMessage} className="card space-y-3 p-5 lg:col-span-1 h-fit">
              <h3 className="text-base font-bold text-navy">New Direct Message</h3>
              <div>
                <label className="label-field">Recipient *</label>
                <select required className="input-field" value={msgTo} onChange={(e) => setMsgTo(e.target.value)}>
                  <option value="">Select member</option>
                  {allMembers.map((m) => <option key={m.id} value={m.id}>{m.full_name} ({m.business_name})</option>)}
                </select>
              </div>
              <div>
                <label className="label-field">Subject</label>
                <input className="input-field" value={msgSubject} onChange={(e) => setMsgSubject(e.target.value)} placeholder="Quick intro / follow-up" />
              </div>
              <div>
                <label className="label-field">Message *</label>
                <textarea required rows={4} className="input-field" value={msgBody} onChange={(e) => setMsgBody(e.target.value)} />
              </div>
              <button type="submit" className="btn-primary w-full text-xs"><Send className="h-3.5 w-3.5" /> Send Message</button>
            </form>

            <div className="card divide-y divide-surface-border lg:col-span-2">
              <div className="p-4 border-b border-surface-border">
                <h3 className="text-base font-bold text-navy">Inbox & Sent ({messages.length})</h3>
              </div>
              {messages.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">No messages yet.</div>
              ) : (
                messages.map((m) => (
                  <div key={m.id} className="p-4">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-navy">
                        {m.sender_name} <span className="font-normal text-slate-400">→ {m.recipient_name}</span>
                      </span>
                      <span className="text-slate-400">{formatDateTime(m.created_at)}</span>
                    </div>
                    {m.subject && <p className="mt-1 text-xs font-semibold text-brand-blue">{m.subject}</p>}
                    <p className="mt-1 text-sm text-slate-700">{m.body}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* MEETINGS TAB */}
        {tab === 'meetings' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-navy">Chapter Meetings & Visitor Invitations</h2>
              {isLeaderOrAdmin && (
                <button onClick={() => setNewMeetingOpen(true)} className="btn-primary text-xs">
                  <Plus className="h-4 w-4" /> Schedule Meeting
                </button>
              )}
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              {meetings.map((m) => (
                <div key={m.id} className="card p-5">
                  <div className="flex items-center justify-between">
                    <StatusBadge className="bg-brand-blue-light text-brand-blue border-blue-200">{m.chapter_name}</StatusBadge>
                    <span className="text-xs font-semibold text-slate-500">{m.meeting_date} · {m.start_time}</span>
                  </div>
                  <h3 className="mt-2.5 text-base font-bold text-navy">{m.title}</h3>
                  <p className="mt-1 text-xs text-slate-500">Venue: {m.venue} ({m.duration_minutes} mins)</p>
                  {m.speaker_name && <p className="mt-1 text-xs text-brand-gold-dark font-semibold">Featured Speaker: {m.speaker_name}</p>}
                  <p className="mt-2.5 rounded-lg bg-surface-light p-3 text-xs text-slate-700">{m.agenda}</p>
                </div>
              ))}
            </div>

            {visitors.length > 0 && (
              <div className="card overflow-x-auto">
                <div className="border-b border-surface-border p-4">
                  <h3 className="text-sm font-bold text-navy">Visitor Invitations & Requests</h3>
                </div>
                <table className="w-full text-left text-xs">
                  <thead className="bg-surface-light uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-2.5">Visitor</th>
                      <th className="px-4 py-2.5">Business</th>
                      <th className="px-4 py-2.5">Industry</th>
                      <th className="px-4 py-2.5">Chapter</th>
                      <th className="px-4 py-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-surface-border">
                    {visitors.map((v) => (
                      <tr key={v.id}>
                        <td className="px-4 py-2.5 font-semibold text-navy">{v.visitor_name}<div className="font-normal text-slate-500">{v.visitor_email}</div></td>
                        <td className="px-4 py-2.5">{v.business_name || '—'}</td>
                        <td className="px-4 py-2.5">{v.industry_name || '—'}</td>
                        <td className="px-4 py-2.5">{v.chapter_name}</td>
                        <td className="px-4 py-2.5"><StatusBadge>{v.status}</StatusBadge></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* PROFILE TAB */}
        {tab === 'profile' && (
          <form onSubmit={handleSaveProfile} className="card space-y-6 p-7">
            <div className="flex flex-col justify-between gap-4 border-b border-surface-border pb-5 sm:flex-row sm:items-center">
              <div className="flex items-center gap-4">
                {profileForm.avatar_url ? (
                  <img src={resolveAssetUrl(profileForm.avatar_url)} alt="Avatar" className="h-16 w-16 rounded-2xl object-cover border border-surface-border" />
                ) : (
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-navy text-xl font-bold text-brand-gold">
                    {getInitials(profileForm.full_name)}
                  </div>
                )}
                <div>
                  <h2 className="text-lg font-bold text-navy">Professional Business Profile</h2>
                  <p className="text-xs text-slate-500">Completion: <strong className="text-brand-blue">{profileForm.profile_completion ?? 0}%</strong></p>
                  <div className="mt-1.5 h-2 w-48 overflow-hidden rounded-full bg-slate-200">
                    <div className="h-full bg-brand-blue transition-all" style={{ width: `${profileForm.profile_completion ?? 0}%` }} />
                  </div>
                </div>
              </div>
              <label className="btn-secondary cursor-pointer text-xs">
                <Upload className="h-4 w-4" /> {t('dash_upload_photo')}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleAvatarUpload(f);
                  }}
                />
              </label>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div><label className="label-field">Full Name</label><input className="input-field" value={profileForm.full_name || ''} onChange={(e) => setProfileForm({ ...profileForm, full_name: e.target.value })} /></div>
              <div><label className="label-field">Business Name</label><input className="input-field" value={profileForm.business_name || ''} onChange={(e) => setProfileForm({ ...profileForm, business_name: e.target.value })} /></div>
              <div><label className="label-field">Designation</label><input className="input-field" value={profileForm.designation || ''} onChange={(e) => setProfileForm({ ...profileForm, designation: e.target.value })} /></div>
              <div>
                <label className="label-field">Industry</label>
                <select className="input-field" value={profileForm.industry_id || ''} onChange={(e) => setProfileForm({ ...profileForm, industry_id: e.target.value })}>
                  <option value="">Select category</option>
                  {industries.map((i) => <option key={i.id} value={i.id}>{tIndustry(i.name)}</option>)}
                </select>
              </div>
              <div><label className="label-field">City</label><input className="input-field" value={profileForm.location_city || ''} onChange={(e) => setProfileForm({ ...profileForm, location_city: e.target.value })} /></div>
              <div><label className="label-field">Phone</label><input className="input-field" value={profileForm.contact_phone || ''} onChange={(e) => setProfileForm({ ...profileForm, contact_phone: e.target.value })} /></div>
              <div><label className="label-field">Website</label><input className="input-field" value={profileForm.website || ''} onChange={(e) => setProfileForm({ ...profileForm, website: e.target.value })} /></div>
              <div><label className="label-field">LinkedIn URL</label><input className="input-field" value={profileForm.linkedin_url || ''} onChange={(e) => setProfileForm({ ...profileForm, linkedin_url: e.target.value })} /></div>
              <div><label className="label-field">Skills (comma-separated)</label><input className="input-field" value={profileForm.skills || ''} onChange={(e) => setProfileForm({ ...profileForm, skills: e.target.value })} /></div>
            </div>

            <div><label className="label-field">Business Description</label><textarea rows={3} className="input-field" value={profileForm.bio || ''} onChange={(e) => setProfileForm({ ...profileForm, bio: e.target.value })} /></div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div><label className="label-field">Services Offered</label><textarea rows={2} className="input-field" value={profileForm.services_offered || ''} onChange={(e) => setProfileForm({ ...profileForm, services_offered: e.target.value })} /></div>
              <div><label className="label-field">Ideal Referral / Business Requirements</label><textarea rows={2} className="input-field" value={profileForm.business_requirements || ''} onChange={(e) => setProfileForm({ ...profileForm, business_requirements: e.target.value })} /></div>
            </div>
            <div><label className="label-field">Networking Interests</label><input className="input-field" value={profileForm.networking_interests || ''} onChange={(e) => setProfileForm({ ...profileForm, networking_interests: e.target.value })} /></div>

            <label className="flex items-center gap-2 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={Boolean(profileForm.share_contact_publicly)}
                onChange={(e) => setProfileForm({ ...profileForm, share_contact_publicly: e.target.checked })}
              />
              Allow verified directory visitors to view my business contact email & phone
            </label>

            <button type="submit" className="btn-primary">{t('dash_save_profile')}</button>
          </form>
        )}

        {/* PROFILE CHECK TAB */}
        {tab === 'profile_check' && (
          <ProfileCheckCard onJumpProfile={() => switchTab('profile')} />
        )}

        {/* MEMBERSHIP TAB */}
        {tab === 'membership' && membershipData && (
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="space-y-6">
              <div className="card p-6">
                <h2 className="text-base font-bold text-navy">Active Chapter Seat</h2>
                {membershipData.memberships.length === 0 ? (
                  <div className="mt-3 text-sm text-slate-600">
                    You do not hold an active chapter seat yet.
                    <Link to="/membership" className="btn-primary mt-3 block w-fit text-xs">Apply for Membership</Link>
                  </div>
                ) : (
                  membershipData.memberships.map((m: any) => (
                    <div key={m.id} className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 text-sm">
                      <p className="font-bold text-navy">{m.chapter_name} ({m.city})</p>
                      <p className="text-xs text-slate-600">Category: <strong>{m.industry_name}</strong> · Role: {m.chapter_role}</p>
                      <p className="mt-1 text-xs text-emerald-800">Renewal Date: <strong>{m.renewal_date || 'Pending'}</strong></p>
                    </div>
                  ))
                )}
              </div>

              <div className="card p-6">
                <h2 className="text-base font-bold text-navy">Membership Applications</h2>
                <div className="mt-3 space-y-2.5">
                  {membershipData.applications.length === 0 ? (
                    <p className="text-xs text-slate-500">No applications submitted.</p>
                  ) : (
                    membershipData.applications.map((a: any) => (
                      <div key={a.id} className="flex items-center justify-between rounded-lg bg-surface-light p-3 text-xs">
                        <div>
                          <p className="font-bold text-navy">{a.chapter_name} — {a.industry_name}</p>
                          <p className="text-slate-500">{a.plan_name} ({formatINR(a.price_inr)})</p>
                        </div>
                        <StatusBadge>{a.status}</StatusBadge>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            <div className="space-y-6">
              <form onSubmit={handlePaymentConfirm} className="card space-y-4 p-6">
                <h2 className="text-base font-bold text-navy">Record Manual Payment Reference</h2>
                <p className="text-xs text-slate-500">
                  For safety, Tamil Vanigam never processes automated charges without explicit confirmation and a verified payment gateway.
                </p>
                <select className="input-field" value={payForm.plan_id} onChange={(e) => setPayForm({ ...payForm, plan_id: e.target.value })}>
                  {plans.map((p) => <option key={p.id} value={p.id}>{p.name} — {formatINR(p.price_inr)}</option>)}
                </select>
                <select className="input-field" value={payForm.method} onChange={(e) => setPayForm({ ...payForm, method: e.target.value })}>
                  <option value="bank_transfer">Bank Transfer (NEFT/RTGS)</option>
                  <option value="upi_verified">UPI Transfer</option>
                  <option value="cheque">Corporate Cheque</option>
                </select>
                <input required className="input-field" placeholder="Transaction / UTR Reference Number" value={payForm.reference_no} onChange={(e) => setPayForm({ ...payForm, reference_no: e.target.value })} />
                <label className="flex items-start gap-2 text-xs text-slate-700">
                  <input type="checkbox" required checked={payForm.explicit_confirmation} onChange={(e) => setPayForm({ ...payForm, explicit_confirmation: e.target.checked })} className="mt-0.5" />
                  I explicitly confirm I have initiated this payment reference for manual treasury verification.
                </label>
                <button type="submit" className="btn-primary w-full text-xs">Submit for Treasury Confirmation</button>
              </form>

              <div className="card p-6">
                <h2 className="text-base font-bold text-navy">Payment History</h2>
                <div className="mt-3 space-y-2">
                  {membershipData.payments.length === 0 ? (
                    <p className="text-xs text-slate-500">No payment records.</p>
                  ) : (
                    membershipData.payments.map((p: any) => (
                      <div key={p.id} className="flex items-center justify-between rounded-lg bg-surface-light p-3 text-xs">
                        <div>
                          <p className="font-bold text-navy">{p.plan_name} · {formatINR(p.amount_inr)}</p>
                          <p className="text-slate-500 font-mono">{p.reference_no}</p>
                        </div>
                        <StatusBadge>{p.status.replace('_', ' ')}</StatusBadge>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* SECURITY TAB */}
        {tab === 'security' && (
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="space-y-6">
              <div className="card p-6">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold text-navy">Email Verification</h2>
                    <p className="mt-1 text-xs text-slate-600">{user?.email}</p>
                  </div>
                  <StatusBadge
                    className={
                      user?.email_verified
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-amber-50 text-amber-800 border-amber-200'
                    }
                  >
                    {user?.email_verified ? 'Verified' : 'Unverified'}
                  </StatusBadge>
                </div>
                {!user?.email_verified && (
                  <Link to="/verify-email" className="btn-gold mt-4 text-xs">
                    {t('btn_verify_email')} with Code or Link
                  </Link>
                )}
              </div>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!evaluatePassword(pwForm.new_password).isStrong) {
                    setFeedback({ type: 'error', message: 'New password must meet all strength requirements.' });
                    return;
                  }
                  try {
                    const res = await api<{ message: string }>('/api/auth/change-password', {
                      method: 'POST',
                      body: JSON.stringify(pwForm),
                    });
                    setPwForm({ current_password: '', new_password: '' });
                    setFeedback({ type: 'success', message: res.message });
                    loadTabData('security');
                  } catch (err: any) {
                    setFeedback({ type: 'error', message: err.message });
                  }
                }}
                className="card space-y-4 p-6"
              >
                <div className="flex items-center gap-2">
                  <Lock className="h-4 w-4 text-brand-blue" />
                  <h2 className="text-base font-bold text-navy">{t('dash_change_pw')}</h2>
                </div>
                <div>
                  <label className="label-field">Current Password</label>
                  <input
                    required
                    type="password"
                    className="input-field"
                    value={pwForm.current_password}
                    onChange={(e) => setPwForm({ ...pwForm, current_password: e.target.value })}
                  />
                </div>
                <div>
                  <label className="label-field">New Password</label>
                  <input
                    required
                    type="password"
                    className="input-field"
                    value={pwForm.new_password}
                    onChange={(e) => setPwForm({ ...pwForm, new_password: e.target.value })}
                  />
                  <PasswordStrength password={pwForm.new_password} />
                </div>
                <button type="submit" className="btn-primary w-full text-xs">
                  Update Password & Sign Out Other Devices
                </button>
              </form>
            </div>

            <div className="space-y-6">
              <div className="card overflow-hidden">
                <div className="flex items-center justify-between border-b border-surface-border px-5 py-4">
                  <h2 className="text-base font-bold text-navy">{t('dash_active_sessions')} ({sessions.length})</h2>
                  <button
                    onClick={async () => {
                      await api('/api/auth/logout-all', { method: 'POST' });
                      window.location.href = '/login';
                    }}
                    className="btn-secondary text-xs text-rose-700"
                  >
                    {t('dash_signout_all')}
                  </button>
                </div>
                <div className="divide-y divide-surface-border">
                  {sessions.map((s) => (
                    <div key={s.id} className="flex items-start justify-between gap-3 px-5 py-3.5 text-xs">
                      <div className="min-w-0">
                        <p className="font-semibold text-navy truncate">
                          {s.user_agent || 'Web Browser'}{' '}
                          {s.is_current && (
                            <span className="ml-1 rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">
                              Current
                            </span>
                          )}
                        </p>
                        <p className="text-slate-500">IP: {s.ip_address || 'Unknown'} · {formatDateTime(s.created_at)}</p>
                      </div>
                      {!s.is_current && (
                        <button
                          onClick={async () => {
                            await api(`/api/auth/sessions/${s.id}`, { method: 'DELETE' });
                            setFeedback({ type: 'success', message: 'Device session revoked.' });
                            loadTabData('security');
                          }}
                          className="rounded p-1.5 text-rose-600 hover:bg-rose-50"
                          title="Revoke session"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="card overflow-hidden">
                <div className="border-b border-surface-border px-5 py-4">
                  <h2 className="text-base font-bold text-navy">{t('dash_sec_activity')}</h2>
                </div>
                <div className="divide-y divide-surface-border max-h-64 overflow-y-auto">
                  {secEvents.length === 0 ? (
                    <p className="p-5 text-xs text-slate-500">No recorded events yet.</p>
                  ) : (
                    secEvents.map((ev) => (
                      <div key={ev.id} className="flex items-center justify-between gap-2 px-5 py-3 text-xs">
                        <span className="font-mono font-semibold text-navy">{ev.action}</span>
                        <span className="text-slate-400">{formatDateTime(ev.created_at)}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* NOTIFICATIONS TAB */}
        {tab === 'notifications' && (
          <div className="card overflow-hidden">
            <div className="flex items-center justify-between border-b border-surface-border px-6 py-4">
              <h2 className="text-base font-bold text-navy">Notification Center</h2>
              <button onClick={markAllRead} className="btn-secondary text-xs">
                <CheckCircle2 className="h-3.5 w-3.5" /> {t('dash_mark_all_read')}
              </button>
            </div>
            <div className="divide-y divide-surface-border">
              {notifications.length === 0 ? (
                <p className="p-8 text-center text-sm text-slate-500">You are all caught up!</p>
              ) : (
                notifications.map((n) => (
                  <div
                    key={n.id}
                    className={`flex items-start justify-between gap-4 px-6 py-4 ${n.is_read ? 'bg-white' : 'bg-brand-blue-light/50'}`}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <StatusBadge className="bg-slate-100 text-slate-600 border-slate-200 uppercase text-[10px]">{n.category}</StatusBadge>
                        <p className="text-sm font-bold text-navy">{n.title}</p>
                      </div>
                      <p className="mt-1 text-xs text-slate-600">{n.body}</p>
                      <p className="mt-1 text-[11px] text-slate-400">{formatDateTime(n.created_at)}</p>
                    </div>
                    {!n.is_read && (
                      <button
                        onClick={async () => {
                          await api(`/api/notifications/${n.id}/read`, { method: 'PATCH' });
                          loadTabData('notifications');
                          refreshNotificationsCount();
                        }}
                        className="text-xs font-semibold text-brand-blue hover:underline shrink-0"
                      >
                        Mark read
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      {/* Submit Referral Modal */}
      <Modal open={newRefOpen} onClose={() => setNewRefOpen(false)} title="Submit a Business Referral" subtitle="Give a warm introduction with clear context and estimated opportunity value.">
        <form onSubmit={handleSubmitReferral} className="space-y-4">
          <div>
            <label className="label-field">Select Recipient Member *</label>
            <select required className="input-field" value={newRef.to_user_id} onChange={(e) => setNewRef({ ...newRef, to_user_id: e.target.value })}>
              <option value="">Choose a fellow member...</option>
              {allMembers.map((m) => (
                <option key={m.id} value={m.id}>{m.full_name} — {m.business_name} ({m.industry_name})</option>
              ))}
            </select>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label className="label-field">Prospect Name *</label><input required className="input-field" value={newRef.prospect_name} onChange={(e) => setNewRef({ ...newRef, prospect_name: e.target.value })} /></div>
            <div><label className="label-field">Prospect Company</label><input className="input-field" value={newRef.prospect_company} onChange={(e) => setNewRef({ ...newRef, prospect_company: e.target.value })} /></div>
            <div><label className="label-field">Prospect Email</label><input type="email" className="input-field" value={newRef.prospect_email} onChange={(e) => setNewRef({ ...newRef, prospect_email: e.target.value })} /></div>
            <div><label className="label-field">Prospect Phone</label><input className="input-field" value={newRef.prospect_phone} onChange={(e) => setNewRef({ ...newRef, prospect_phone: e.target.value })} /></div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label-field">Referral Warmth</label>
              <select className="input-field" value={newRef.referral_type} onChange={(e) => setNewRef({ ...newRef, referral_type: e.target.value })}>
                <option value="warm_intro">Warm Introduction</option>
                <option value="tier_1">Tier 1 — Direct Ready Buyer</option>
                <option value="tier_2">Tier 2 — Interested Lead</option>
                <option value="tier_3">Tier 3 — Exploratory Intro</option>
              </select>
            </div>
            <div>
              <label className="label-field">Estimated Business Value (₹) *</label>
              <input required type="number" min={0} className="input-field" value={newRef.estimated_value} onChange={(e) => setNewRef({ ...newRef, estimated_value: e.target.value })} />
            </div>
          </div>
          <div>
            <label className="label-field">Opportunity Notes</label>
            <textarea rows={3} className="input-field" value={newRef.notes} onChange={(e) => setNewRef({ ...newRef, notes: e.target.value })} placeholder="Share why they need this service and the best way to reach out." />
          </div>
          <button type="submit" className="btn-gold w-full"><TrendingUp className="h-4 w-4" /> Submit Referral</button>
        </form>
      </Modal>

      {/* Update Referral Status Modal */}
      <Modal open={Boolean(updateRef)} onClose={() => setUpdateRef(null)} title={`Update ${updateRef?.referral_code || ''}`} subtitle={updateRef?.prospect_name}>
        <form onSubmit={handleUpdateReferral} className="space-y-4">
          <div>
            <label className="label-field">New Status *</label>
            <select className="input-field" value={updateForm.status} onChange={(e) => setUpdateForm({ ...updateForm, status: e.target.value as ReferralStatus })}>
              {Object.entries(REFERRAL_STATUS_META).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </select>
          </div>
          <div>
            <label className="label-field">Actual Closed Business Value (₹)</label>
            <input type="number" min={0} className="input-field" placeholder="Enter final value once converted/closed" value={updateForm.actual_value} onChange={(e) => setUpdateForm({ ...updateForm, actual_value: e.target.value })} />
          </div>
          <div>
            <label className="label-field">Progress Note</label>
            <textarea rows={3} className="input-field" value={updateForm.note} onChange={(e) => setUpdateForm({ ...updateForm, note: e.target.value })} placeholder="Log call outcome, proposal status, or closing note..." />
          </div>
          <button type="submit" className="btn-primary w-full">Save Status Update</button>
        </form>
      </Modal>

      {/* Referral History Modal */}
      <Modal open={Boolean(historyRef)} onClose={() => setHistoryRef(null)} title={`Referral Timeline — ${historyRef?.referral.referral_code || ''}`} subtitle={historyRef?.referral.prospect_name}>
        {historyRef && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 rounded-lg bg-surface-light p-3.5 text-xs">
              <div><span className="text-slate-500">Estimated:</span> <strong className="text-navy tabular-nums">{formatINR(historyRef.referral.estimated_value)}</strong></div>
              <div><span className="text-slate-500">Actual:</span> <strong className="text-emerald-700 tabular-nums">{formatINR(historyRef.referral.actual_value)}</strong></div>
            </div>
            <div className="space-y-3">
              {historyRef.history.map((h) => (
                <div key={h.id} className="border-l-2 border-brand-blue pl-3.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-navy">{h.to_status.replace('_', ' ').toUpperCase()}</span>
                    <span className="text-slate-400">{formatDateTime(h.created_at)}</span>
                  </div>
                  <p className="mt-0.5 text-slate-600">{h.note}</p>
                  <p className="mt-0.5 text-[11px] text-slate-400">Updated by {h.actor_name}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </Modal>

      {/* Schedule Meeting Modal */}
      <Modal open={newMeetingOpen} onClose={() => setNewMeetingOpen(false)} title="Schedule Chapter Meeting">
        <form onSubmit={handleScheduleMeeting} className="space-y-4">
          <input required className="input-field" placeholder="Meeting title" value={meetingForm.title} onChange={(e) => setMeetingForm({ ...meetingForm, title: e.target.value })} />
          <div className="grid grid-cols-2 gap-3">
            <input required type="date" className="input-field" value={meetingForm.meeting_date} onChange={(e) => setMeetingForm({ ...meetingForm, meeting_date: e.target.value })} />
            <input required className="input-field" placeholder="07:15 AM" value={meetingForm.start_time} onChange={(e) => setMeetingForm({ ...meetingForm, start_time: e.target.value })} />
          </div>
          <input required className="input-field" placeholder="Venue" value={meetingForm.venue} onChange={(e) => setMeetingForm({ ...meetingForm, venue: e.target.value })} />
          <textarea rows={3} className="input-field" placeholder="Meeting agenda..." value={meetingForm.agenda} onChange={(e) => setMeetingForm({ ...meetingForm, agenda: e.target.value })} />
          <button type="submit" className="btn-primary w-full">Schedule Meeting</button>
        </form>
      </Modal>
    </div>
  );
};
