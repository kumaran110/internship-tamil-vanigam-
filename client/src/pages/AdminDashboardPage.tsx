import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  Building2,
  CalendarDays,
  CreditCard,
  Download,
  FileText,
  Layers,
  Mail,
  Megaphone,
  Plus,
  Settings,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useLang } from '../lib/i18n';
import { formatDate, formatDateTime, formatINR, REFERRAL_STATUS_META } from '../lib/format';
import { AlertBanner, LoadingBlock, Modal, StatusBadge } from '../components/ui';

type AdminTab =
  | 'overview'
  | 'users'
  | 'chapters'
  | 'applications'
  | 'industries'
  | 'referrals'
  | 'events'
  | 'plans'
  | 'payments'
  | 'content'
  | 'audit'
  | 'outbox'
  | 'settings';

const NAV: Array<{ id: AdminTab; key: string; icon: React.ReactNode }> = [
  { id: 'overview', key: 'admin_overview', icon: <BarChart3 className="h-4 w-4" /> },
  { id: 'users', key: 'admin_users', icon: <Users className="h-4 w-4" /> },
  { id: 'chapters', key: 'admin_chapters', icon: <Building2 className="h-4 w-4" /> },
  { id: 'applications', key: 'admin_apps', icon: <FileText className="h-4 w-4" /> },
  { id: 'industries', key: 'admin_industries', icon: <Layers className="h-4 w-4" /> },
  { id: 'referrals', key: 'admin_referrals', icon: <Activity className="h-4 w-4" /> },
  { id: 'events', key: 'admin_events', icon: <CalendarDays className="h-4 w-4" /> },
  { id: 'plans', key: 'admin_plans', icon: <CreditCard className="h-4 w-4" /> },
  { id: 'payments', key: 'admin_payments', icon: <CreditCard className="h-4 w-4" /> },
  { id: 'content', key: 'admin_content', icon: <Megaphone className="h-4 w-4" /> },
  { id: 'audit', key: 'admin_audit', icon: <ShieldCheck className="h-4 w-4" /> },
  { id: 'outbox', key: 'admin_outbox', icon: <Mail className="h-4 w-4" /> },
  { id: 'settings', key: 'admin_settings', icon: <Settings className="h-4 w-4" /> },
];

export const AdminDashboardPage: React.FC = () => {
  const { user } = useAuth();
  const { t, tRole, tStatus, tIndustry } = useLang();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = (searchParams.get('tab') as AdminTab) || 'overview';
  const [tab, setTab] = useState<AdminTab>(NAV.some((n) => n.id === initialTab) ? initialTab : 'overview');

  const [overview, setOverview] = useState<any>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [userSearch, setUserSearch] = useState('');
  const [chapters, setChapters] = useState<any[]>([]);
  const [applications, setApplications] = useState<any[]>([]);
  const [industries, setIndustries] = useState<any[]>([]);
  const [referrals, setReferrals] = useState<any[]>([]);
  const [events, setEvents] = useState<any[]>([]);
  const [plans, setPlans] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [content, setContent] = useState<any>({ testimonials: [], stories: [], inquiries: [] });
  const [logs, setLogs] = useState<any[]>([]);
  const [emails, setEmails] = useState<any[]>([]);
  const [settings, setSettings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Modals
  const [chModal, setChModal] = useState(false);
  const [newCh, setNewCh] = useState({
    code: 'TV-SLM-01',
    name: '',
    region: 'Tamil Nadu West',
    city: 'Salem',
    country: 'India',
    address: '',
    latitude: 11.6643,
    longitude: 78.146,
    meeting_day: 'Friday',
    meeting_time: '07:30 AM - 09:00 AM',
    meeting_format: 'In-Person',
    description: '',
    enforce_exclusivity: true,
  });

  const [evModal, setEvModal] = useState(false);
  const [newEv, setNewEv] = useState({
    title: '',
    event_type: 'networking',
    venue: '',
    city: 'Chennai',
    start_time: '2027-02-05T09:00:00+05:30',
    end_time: '2027-02-05T11:30:00+05:30',
    capacity: 80,
    description: '',
    agenda: '',
  });

  const [newInd, setNewInd] = useState({ name: '', description: '', default_exclusive: true });
  const [broadcast, setBroadcast] = useState({ title: '', body: '' });
  const [testimonialForm, setTestimonialForm] = useState({
    author_name: '',
    author_role: '',
    company_name: '',
    chapter_name: '',
    quote: '',
    impact_highlight: '',
  });

  const isSuper = user?.role === 'super_admin';

  const loadTab = useCallback(async (active: AdminTab) => {
    setLoading(true);
    try {
      if (active === 'overview') {
        const res = await api<any>('/api/admin/overview');
        setOverview(res);
      } else if (active === 'users') {
        const res = await api<{ users: any[] }>(`/api/admin/users?q=${encodeURIComponent(userSearch)}`);
        setUsers(res.users);
      } else if (active === 'chapters') {
        const res = await api<{ chapters: any[] }>('/api/chapters');
        setChapters(res.chapters);
      } else if (active === 'applications') {
        const res = await api<{ applications: any[] }>('/api/admin/applications');
        setApplications(res.applications);
      } else if (active === 'industries') {
        const res = await api<{ industries: any[] }>('/api/admin/industries');
        setIndustries(res.industries);
      } else if (active === 'referrals') {
        const res = await api<{ referrals: any[] }>('/api/referrals');
        setReferrals(res.referrals);
      } else if (active === 'events') {
        const res = await api<{ events: any[] }>('/api/events');
        setEvents(res.events);
      } else if (active === 'plans') {
        const res = await api<{ plans: any[] }>('/api/admin/plans');
        setPlans(res.plans);
      } else if (active === 'payments') {
        const res = await api<{ payments: any[] }>('/api/admin/payments');
        setPayments(res.payments);
      } else if (active === 'content') {
        const res = await api<any>('/api/admin/content');
        setContent(res);
      } else if (active === 'audit') {
        const res = await api<{ logs: any[] }>('/api/admin/audit-logs');
        setLogs(res.logs);
      } else if (active === 'outbox') {
        const res = await api<{ emails: any[] }>('/api/admin/email-outbox');
        setEmails(res.emails);
      } else if (active === 'settings') {
        const res = await api<{ settings: any[] }>('/api/admin/settings');
        setSettings(res.settings);
      }
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  }, [userSearch]);

  useEffect(() => {
    loadTab(tab);
  }, [tab, loadTab]);

  const switchTab = (t: AdminTab) => {
    setTab(t);
    setSearchParams({ tab: t });
  };

  const exportReferralsCsv = () => {
    const header = ['Code', 'Date', 'From', 'To', 'Prospect', 'Company', 'Status', 'Estimated INR', 'Actual INR'];
    const lines = referrals.map((r) =>
      [r.referral_code, r.referral_date, r.from_name, r.to_name, r.prospect_name, r.prospect_company || '', r.status, r.estimated_value, r.actual_value]
        .map((x) => `"${String(x).replace(/"/g, '""')}"`)
        .join(',')
    );
    const blob = new Blob([[header.join(','), ...lines].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tamil-vanigam-referrals-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-[85vh] bg-surface-light">
      <div className="bg-navy text-white">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-2 px-4 py-6 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-brand-gold">{t('admin_eyebrow')}</p>
            <h1 className="text-2xl font-extrabold text-white">{t('admin_title')}</h1>
          </div>
          <StatusBadge className="border-brand-gold/40 bg-brand-gold/10 text-brand-gold">{tRole(user?.role) || user?.role_label}</StatusBadge>
        </div>
      </div>

      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-8 sm:px-6 lg:grid-cols-5 lg:px-8">
        {/* Sidebar */}
        <aside className="lg:col-span-1">
          <div className="card sticky top-20 p-2 space-y-0.5">
            {NAV.map((item) => (
              <button
                key={item.id}
                onClick={() => switchTab(item.id)}
                className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-semibold transition-colors ${
                  tab === item.id ? 'bg-navy text-white' : 'text-slate-600 hover:bg-surface-light hover:text-navy'
                }`}
              >
                <span className={tab === item.id ? 'text-brand-gold' : 'text-slate-400'}>{item.icon}</span>
                {t(item.key)}
              </button>
            ))}
          </div>
        </aside>

        {/* Main Content */}
        <div className="lg:col-span-4 space-y-5">
          {feedback && <AlertBanner type={feedback.type} message={feedback.message} onDismiss={() => setFeedback(null)} />}

          {loading ? (
            <LoadingBlock label={`Loading ${tab}...`} />
          ) : (
            <>
              {/* OVERVIEW */}
              {tab === 'overview' && overview && (
                <div className="space-y-6">
                  <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
                    {[
                      { label: 'Total Users', value: overview.metrics.total_users },
                      { label: 'Active Chapter Seats', value: overview.metrics.active_members },
                      { label: 'Chapters', value: overview.metrics.total_chapters },
                      { label: 'Pending Applications', value: overview.metrics.pending_applications },
                      { label: 'Total Referrals', value: overview.metrics.total_referrals },
                      { label: 'Closed Revenue', value: formatINR(overview.metrics.business_generated, true) },
                      { label: 'Pending Payments', value: overview.metrics.pending_payments },
                      { label: 'New Inquiries', value: overview.metrics.new_inquiries },
                    ].map((m) => (
                      <div key={m.label} className="card p-4">
                        <p className="text-[11px] font-semibold uppercase text-slate-500">{m.label}</p>
                        <p className="mt-1 text-2xl font-extrabold text-navy tabular-nums">{m.value}</p>
                      </div>
                    ))}
                  </div>

                  <div className="card p-6">
                    <h3 className="text-base font-bold text-navy">Chapter Revenue Performance (₹)</h3>
                    <div className="mt-4 h-72">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={overview.chapter_performance}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                          <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                          <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `₹${Math.round(v / 100000)}L`} />
                          <Tooltip formatter={(v: number) => formatINR(v)} />
                          <Bar dataKey="revenue" name="Closed Business" fill="#2457A7" radius={[6, 6, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </div>
              )}

              {/* USERS */}
              {tab === 'users' && (
                <div className="card overflow-hidden">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-surface-border p-4">
                    <h2 className="text-base font-bold text-navy">Users & Role Management ({users.length})</h2>
                    <div className="flex gap-2">
                      <input className="input-field py-1.5 text-xs w-56" placeholder="Search name or email..." value={userSearch} onChange={(e) => setUserSearch(e.target.value)} />
                      <button onClick={() => loadTab('users')} className="btn-primary py-1.5 text-xs">Search</button>
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[720px] text-left text-xs">
                      <thead className="bg-surface-light uppercase text-slate-500">
                        <tr>
                          <th className="px-4 py-3">User</th>
                          <th className="px-4 py-3">Business / Chapter</th>
                          <th className="px-4 py-3">Role</th>
                          <th className="px-4 py-3">Status</th>
                          <th className="px-4 py-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-surface-border">
                        {users.map((u) => (
                          <tr key={u.id}>
                            <td className="px-4 py-3">
                              <p className="font-bold text-navy">{u.full_name} {u.is_demo === 1 && <span className="ml-1 rounded bg-slate-100 px-1 py-0.5 text-[9px] text-slate-500">DEMO</span>}</p>
                              <p className="text-slate-500">{u.email}</p>
                            </td>
                            <td className="px-4 py-3">
                              <p>{u.business_name || '—'}</p>
                              <p className="text-slate-500">{u.chapter_name || 'Unassigned'}</p>
                            </td>
                            <td className="px-4 py-3">
                              {isSuper ? (
                                <select
                                  className="input-field py-1 text-xs"
                                  value={u.role}
                                  onChange={async (e) => {
                                    await api(`/api/admin/users/${u.id}`, { method: 'PATCH', body: JSON.stringify({ role: e.target.value }) });
                                    setFeedback({ type: 'success', message: `Updated ${u.full_name}'s role.` });
                                    loadTab('users');
                                  }}
                                >
                                  {['visitor', 'member', 'chapter_leader', 'regional_admin', 'super_admin'].map((r) => (
                                    <option key={r} value={r}>{tRole(r)}</option>
                                  ))}
                                </select>
                              ) : (
                                <StatusBadge>{u.role_label}</StatusBadge>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              <StatusBadge className={u.is_active ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-rose-50 text-rose-700 border-rose-200'}>
                                {u.is_active ? tStatus('active') : tStatus('suspended')}
                              </StatusBadge>
                            </td>
                            <td className="px-4 py-3 text-right">
                              {isSuper && u.id !== user?.id && (
                                <button
                                  onClick={async () => {
                                    await api(`/api/admin/users/${u.id}`, { method: 'PATCH', body: JSON.stringify({ is_active: !u.is_active }) });
                                    loadTab('users');
                                  }}
                                  className="btn-secondary px-2.5 py-1 text-xs"
                                >
                                  {u.is_active ? 'Suspend' : 'Activate'}
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* CHAPTERS */}
              {tab === 'chapters' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-bold text-navy">Chapters ({chapters.length})</h2>
                    <button onClick={() => setChModal(true)} className="btn-primary text-xs"><Plus className="h-4 w-4" /> Create Chapter</button>
                  </div>
                  <div className="card overflow-x-auto">
                    <table className="w-full min-w-[700px] text-left text-xs">
                      <thead className="bg-surface-light uppercase text-slate-500">
                        <tr>
                          <th className="px-4 py-3">Chapter</th>
                          <th className="px-4 py-3">Location / Schedule</th>
                          <th className="px-4 py-3">Members</th>
                          <th className="px-4 py-3">Exclusivity</th>
                          <th className="px-4 py-3">Revenue</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-surface-border">
                        {chapters.map((c) => (
                          <tr key={c.id}>
                            <td className="px-4 py-3">
                              <p className="font-bold text-navy">{c.name}</p>
                              <p className="font-mono text-[11px] text-slate-500">{c.code}</p>
                            </td>
                            <td className="px-4 py-3">{c.city}, {c.country}<div className="text-slate-500">{c.meeting_day} · {c.meeting_time}</div></td>
                            <td className="px-4 py-3 font-semibold tabular-nums">{c.member_count} / {c.max_members}</td>
                            <td className="px-4 py-3">
                              <button
                                onClick={async () => {
                                  await api(`/api/chapters/${c.id}`, { method: 'PATCH', body: JSON.stringify({ enforce_exclusivity: !c.enforce_exclusivity }) });
                                  loadTab('chapters');
                                }}
                                className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                                  c.enforce_exclusivity ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'
                                }`}
                              >
                                {c.enforce_exclusivity ? 'Enforced' : 'Flexible'}
                              </button>
                            </td>
                            <td className="px-4 py-3 font-bold text-emerald-700 tabular-nums">{formatINR(c.business_generated || 0)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* APPLICATIONS */}
              {tab === 'applications' && (
                <div className="card overflow-x-auto">
                  <div className="border-b border-surface-border p-4">
                    <h2 className="text-base font-bold text-navy">Membership Applications ({applications.length})</h2>
                  </div>
                  <table className="w-full min-w-[760px] text-left text-xs">
                    <thead className="bg-surface-light uppercase text-slate-500">
                      <tr>
                        <th className="px-4 py-3">Applicant</th>
                        <th className="px-4 py-3">Chapter / Category</th>
                        <th className="px-4 py-3">Plan</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-right">Review</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-surface-border">
                      {applications.map((a) => (
                        <tr key={a.id}>
                          <td className="px-4 py-3">
                            <p className="font-bold text-navy">{a.applicant_name}</p>
                            <p className="text-slate-500">{a.business_name} · {a.applicant_email}</p>
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-semibold text-navy">{a.chapter_name}</p>
                            <p className="text-slate-500">{tIndustry(a.industry_name)} {a.exclusivity_conflict ? '⚠' : ''}</p>
                          </td>
                          <td className="px-4 py-3">{a.plan_name}<div>{formatINR(a.price_inr)}</div></td>
                          <td className="px-4 py-3"><StatusBadge>{tStatus(a.status)}</StatusBadge></td>
                          <td className="px-4 py-3 text-right">
                            {['submitted', 'under_review'].includes(a.status) && (
                              <div className="inline-flex gap-1.5">
                                <button
                                  onClick={async () => {
                                    await api(`/api/membership/applications/${a.id}/review`, {
                                      method: 'PATCH',
                                      body: JSON.stringify({ status: 'approved', grant_override: Boolean(a.exclusivity_conflict) }),
                                    });
                                    setFeedback({ type: 'success', message: `${a.applicant_name} approved.` });
                                    loadTab('applications');
                                  }}
                                  className="btn-primary px-2.5 py-1 text-xs"
                                >
                                  {t('approve')}
                                </button>
                                <button
                                  onClick={async () => {
                                    await api(`/api/membership/applications/${a.id}/review`, {
                                      method: 'PATCH',
                                      body: JSON.stringify({ status: 'rejected', reviewer_notes: 'Seat unavailable at this time.' }),
                                    });
                                    loadTab('applications');
                                  }}
                                  className="btn-secondary px-2.5 py-1 text-xs text-rose-600"
                                >
                                  {t('reject')}
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* INDUSTRIES */}
              {tab === 'industries' && (
                <div className="space-y-4">
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      await api('/api/admin/industries', { method: 'POST', body: JSON.stringify(newInd) });
                      setNewInd({ name: '', description: '', default_exclusive: true });
                      setFeedback({ type: 'success', message: 'Industry category added.' });
                      loadTab('industries');
                    }}
                    className="card grid gap-3 p-4 sm:grid-cols-4"
                  >
                    <input required className="input-field" placeholder="Category name" value={newInd.name} onChange={(e) => setNewInd({ ...newInd, name: e.target.value })} />
                    <input className="input-field sm:col-span-2" placeholder="Short description" value={newInd.description} onChange={(e) => setNewInd({ ...newInd, description: e.target.value })} />
                    <button type="submit" className="btn-primary text-xs">Add Category</button>
                  </form>
                  <div className="card overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-surface-light uppercase text-slate-500">
                        <tr><th className="px-4 py-3">Industry</th><th className="px-4 py-3">Profiles</th><th className="px-4 py-3">Active Seats</th><th className="px-4 py-3">Default Exclusivity</th></tr>
                      </thead>
                      <tbody className="divide-y divide-surface-border">
                        {industries.map((i) => (
                          <tr key={i.id}>
                            <td className="px-4 py-3 font-bold text-navy">{i.name}<div className="font-normal text-slate-500">{i.description}</div></td>
                            <td className="px-4 py-3">{i.members_count}</td>
                            <td className="px-4 py-3">{i.seats_count}</td>
                            <td className="px-4 py-3">
                              <button
                                onClick={async () => {
                                  await api(`/api/admin/industries/${i.id}`, { method: 'PATCH', body: JSON.stringify({ default_exclusive: !i.default_exclusive }) });
                                  loadTab('industries');
                                }}
                                className="rounded-full bg-surface-light px-2.5 py-1 font-semibold text-navy"
                              >
                                {i.default_exclusive ? 'Exclusive (1/chapter)' : 'Open'}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* REFERRALS */}
              {tab === 'referrals' && (
                <div className="card overflow-hidden">
                  <div className="flex items-center justify-between border-b border-surface-border p-4">
                    <h2 className="text-base font-bold text-navy">All Platform Referrals ({referrals.length})</h2>
                    <button onClick={exportReferralsCsv} className="btn-secondary text-xs"><Download className="h-3.5 w-3.5" /> Export CSV</button>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[780px] text-left text-xs">
                      <thead className="bg-surface-light uppercase text-slate-500">
                        <tr><th className="px-4 py-3">Code</th><th className="px-4 py-3">From → To</th><th className="px-4 py-3">Prospect</th><th className="px-4 py-3">Est.</th><th className="px-4 py-3">Actual</th><th className="px-4 py-3">Status</th></tr>
                      </thead>
                      <tbody className="divide-y divide-surface-border">
                        {referrals.map((r) => (
                          <tr key={r.id}>
                            <td className="px-4 py-3 font-mono font-bold text-navy">{r.referral_code}<div className="font-sans font-normal text-slate-400">{formatDate(r.referral_date)}</div></td>
                            <td className="px-4 py-3">{r.from_name} → <strong>{r.to_name}</strong></td>
                            <td className="px-4 py-3">{r.prospect_name}<div className="text-slate-500">{r.prospect_company}</div></td>
                            <td className="px-4 py-3 tabular-nums">{formatINR(r.estimated_value)}</td>
                            <td className="px-4 py-3 font-bold text-emerald-700 tabular-nums">{r.actual_value > 0 ? formatINR(r.actual_value) : '—'}</td>
                            <td className="px-4 py-3"><StatusBadge className={REFERRAL_STATUS_META[r.status]?.className}>{tStatus(r.status)}</StatusBadge></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* EVENTS */}
              {tab === 'events' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-bold text-navy">Events ({events.length})</h2>
                    <button onClick={() => setEvModal(true)} className="btn-primary text-xs"><Plus className="h-4 w-4" /> Create Event</button>
                  </div>
                  <div className="grid gap-4 md:grid-cols-2">
                    {events.map((e) => (
                      <div key={e.id} className="card p-5 text-xs">
                        <p className="font-bold text-navy text-sm">{e.title}</p>
                        <p className="mt-1 text-slate-500">{formatDateTime(e.start_time)} · {e.venue}, {e.city}</p>
                        <p className="mt-2 font-semibold text-brand-blue">{e.registered_count} / {e.capacity} registered</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* PLANS */}
              {tab === 'plans' && (
                <div className="grid gap-4 md:grid-cols-3">
                  {plans.map((p) => (
                    <div key={p.id} className="card p-5 text-xs space-y-3">
                      <p className="font-mono text-slate-400">{p.code}</p>
                      <h3 className="text-base font-bold text-navy">{p.name}</h3>
                      <p className="text-2xl font-extrabold text-navy tabular-nums">{formatINR(p.price_inr)}</p>
                      <p className="text-slate-500">Cycle: {p.billing_cycle}</p>
                      {isSuper && (
                        <button
                          onClick={async () => {
                            const next = window.prompt(`Update INR fee for ${p.name}:`, String(p.price_inr));
                            if (next && Number(next) > 0) {
                              await api(`/api/admin/plans/${p.id}`, { method: 'PATCH', body: JSON.stringify({ price_inr: Number(next) }) });
                              loadTab('plans');
                            }
                          }}
                          className="btn-secondary w-full text-xs"
                        >
                          Edit Fee
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* PAYMENTS */}
              {tab === 'payments' && (
                <div className="card overflow-x-auto">
                  <div className="border-b border-surface-border p-4">
                    <h2 className="text-base font-bold text-navy">Manual Payment Confirmations ({payments.length})</h2>
                  </div>
                  <table className="w-full min-w-[700px] text-left text-xs">
                    <thead className="bg-surface-light uppercase text-slate-500">
                      <tr><th className="px-4 py-3">Member</th><th className="px-4 py-3">Plan / Amount</th><th className="px-4 py-3">Reference</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Action</th></tr>
                    </thead>
                    <tbody className="divide-y divide-surface-border">
                      {payments.map((p) => (
                        <tr key={p.id}>
                          <td className="px-4 py-3 font-bold text-navy">{p.member_name}<div className="font-normal text-slate-500">{p.member_email}</div></td>
                          <td className="px-4 py-3">{p.plan_name}<div className="font-bold tabular-nums">{formatINR(p.amount_inr)}</div></td>
                          <td className="px-4 py-3 font-mono">{p.reference_no || '—'}</td>
                          <td className="px-4 py-3"><StatusBadge>{tStatus(p.status)}</StatusBadge></td>
                          <td className="px-4 py-3 text-right">
                            {isSuper && p.status === 'pending_confirmation' && (
                              <button
                                onClick={async () => {
                                  await api(`/api/admin/payments/${p.id}/confirm`, { method: 'PATCH', body: JSON.stringify({ status: 'confirmed' }) });
                                  setFeedback({ type: 'success', message: 'Payment confirmed.' });
                                  loadTab('payments');
                                }}
                                className="btn-primary px-3 py-1 text-xs"
                              >
                                Confirm Receipt
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* CONTENT & BROADCAST */}
              {tab === 'content' && (
                <div className="space-y-6">
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const res = await api<{ message: string }>('/api/admin/announcements', { method: 'POST', body: JSON.stringify(broadcast) });
                      setBroadcast({ title: '', body: '' });
                      setFeedback({ type: 'success', message: res.message });
                    }}
                    className="card space-y-3 p-5"
                  >
                    <h3 className="text-sm font-bold text-navy">Broadcast Platform Announcement</h3>
                    <input required className="input-field" placeholder="Announcement title" value={broadcast.title} onChange={(e) => setBroadcast({ ...broadcast, title: e.target.value })} />
                    <textarea required rows={2} className="input-field" placeholder="Message delivered to every active user's in-app notifications..." value={broadcast.body} onChange={(e) => setBroadcast({ ...broadcast, body: e.target.value })} />
                    <button type="submit" className="btn-gold text-xs"><Megaphone className="h-3.5 w-3.5" /> Send Announcement</button>
                  </form>

                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      await api('/api/admin/testimonials', { method: 'POST', body: JSON.stringify(testimonialForm) });
                      setTestimonialForm({ author_name: '', author_role: '', company_name: '', chapter_name: '', quote: '', impact_highlight: '' });
                      setFeedback({ type: 'success', message: 'Testimonial published to homepage.' });
                      loadTab('content');
                    }}
                    className="card space-y-3 p-5"
                  >
                    <h3 className="text-sm font-bold text-navy">Add Member Testimonial</h3>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <input required className="input-field" placeholder="Author name" value={testimonialForm.author_name} onChange={(e) => setTestimonialForm({ ...testimonialForm, author_name: e.target.value })} />
                      <input required className="input-field" placeholder="Role" value={testimonialForm.author_role} onChange={(e) => setTestimonialForm({ ...testimonialForm, author_role: e.target.value })} />
                      <input required className="input-field" placeholder="Company" value={testimonialForm.company_name} onChange={(e) => setTestimonialForm({ ...testimonialForm, company_name: e.target.value })} />
                      <input className="input-field" placeholder="Chapter" value={testimonialForm.chapter_name} onChange={(e) => setTestimonialForm({ ...testimonialForm, chapter_name: e.target.value })} />
                    </div>
                    <input className="input-field" placeholder="Impact highlight (e.g., ₹12L closed in 6 months)" value={testimonialForm.impact_highlight} onChange={(e) => setTestimonialForm({ ...testimonialForm, impact_highlight: e.target.value })} />
                    <textarea required rows={2} className="input-field" placeholder="Quote" value={testimonialForm.quote} onChange={(e) => setTestimonialForm({ ...testimonialForm, quote: e.target.value })} />
                    <button type="submit" className="btn-primary text-xs">Publish Testimonial</button>
                  </form>

                  <div className="card overflow-x-auto">
                    <div className="border-b border-surface-border p-4"><h3 className="text-sm font-bold text-navy">Contact Inquiries ({content.inquiries.length})</h3></div>
                    <table className="w-full text-left text-xs">
                      <thead className="bg-surface-light uppercase text-slate-500"><tr><th className="px-4 py-2.5">Sender</th><th className="px-4 py-2.5">Subject / Message</th><th className="px-4 py-2.5">Status</th><th className="px-4 py-2.5 text-right">Action</th></tr></thead>
                      <tbody className="divide-y divide-surface-border">
                        {content.inquiries.map((inq: any) => (
                          <tr key={inq.id}>
                            <td className="px-4 py-2.5 font-semibold text-navy">{inq.name}<div className="font-normal text-slate-500">{inq.email}</div></td>
                            <td className="px-4 py-2.5"><strong>{inq.subject}</strong><div className="text-slate-600">{inq.message}</div></td>
                            <td className="px-4 py-2.5"><StatusBadge>{inq.status}</StatusBadge></td>
                            <td className="px-4 py-2.5 text-right">
                              {inq.status !== 'resolved' && (
                                <button onClick={async () => { await api(`/api/admin/inquiries/${inq.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'resolved' }) }); loadTab('content'); }} className="btn-secondary text-xs">Resolve</button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* AUDIT LOGS */}
              {tab === 'audit' && (
                <div className="card overflow-x-auto">
                  <div className="border-b border-surface-border p-4"><h2 className="text-base font-bold text-navy">Security & Audit Logs</h2></div>
                  <table className="w-full min-w-[700px] text-left text-xs">
                    <thead className="bg-surface-light uppercase text-slate-500"><tr><th className="px-4 py-2.5">Timestamp</th><th className="px-4 py-2.5">Action</th><th className="px-4 py-2.5">Actor</th><th className="px-4 py-2.5">Entity</th></tr></thead>
                    <tbody className="divide-y divide-surface-border">
                      {logs.map((l) => (
                        <tr key={l.id}>
                          <td className="px-4 py-2.5 text-slate-500">{formatDateTime(l.created_at)}</td>
                          <td className="px-4 py-2.5 font-mono font-bold text-navy">{l.action}</td>
                          <td className="px-4 py-2.5">{l.actor_name || 'System'}</td>
                          <td className="px-4 py-2.5 text-slate-600">{l.entity_type} {l.metadata_json ? `· ${l.metadata_json.slice(0, 60)}` : ''}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* EMAIL OUTBOX */}
              {tab === 'outbox' && (
                <div className="card overflow-hidden">
                  <div className="border-b border-surface-border p-4">
                    <h2 className="text-base font-bold text-navy">Email Outbox (Local Dev Queue / SMTP Log)</h2>
                    <p className="text-xs text-slate-500">Verification links, password resets, and referral notifications are logged here when SMTP is unconfigured.</p>
                  </div>
                    <div className="divide-y divide-surface-border">
                      {emails.length === 0 ? (
                        <p className="p-6 text-xs text-slate-500">No emails queued yet.</p>
                      ) : (
                        emails.map((em) => (
                          <div key={em.id} className="p-4 text-xs">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-bold text-navy">{em.subject}</span>
                              <div className="flex items-center gap-1.5">
                                <StatusBadge className="bg-slate-100 text-slate-600 border-slate-200">{em.provider || 'local_outbox'}</StatusBadge>
                                <StatusBadge className={em.status === 'sent' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : em.status === 'failed' ? 'bg-rose-50 text-rose-700 border-rose-200' : 'bg-amber-50 text-amber-800 border-amber-200'}>
                                  {tStatus(em.status)}
                                </StatusBadge>
                              </div>
                            </div>
                            <p className="text-slate-500">To: {em.to_email} · {formatDateTime(em.sent_at || em.created_at)}</p>
                            {em.error_message && <p className="mt-1 text-rose-600 font-medium">Error: {em.error_message}</p>}
                            <pre className="mt-2 whitespace-pre-wrap rounded-lg bg-surface-light p-3 font-sans text-slate-700">{em.body_text}</pre>
                          </div>
                        ))
                      )}
                    </div>
                </div>
              )}

              {/* SETTINGS */}
              {tab === 'settings' && (
                <div className="card p-6 space-y-4">
                  <h2 className="text-base font-bold text-navy">Platform Configuration</h2>
                  {settings.map((s) => (
                    <div key={s.key} className="grid gap-2 border-b border-surface-border pb-4 sm:grid-cols-3 sm:items-center">
                      <div>
                        <p className="font-mono text-xs font-bold text-navy">{s.key}</p>
                        <p className="text-[11px] text-slate-500">{s.description}</p>
                      </div>
                      <div className="sm:col-span-2 flex gap-2">
                        <input
                          className="input-field text-xs"
                          defaultValue={s.value}
                          disabled={!isSuper}
                          onBlur={async (e) => {
                            if (isSuper && e.target.value !== s.value) {
                              await api('/api/admin/settings', { method: 'PATCH', body: JSON.stringify({ settings: { [s.key]: e.target.value } }) });
                              setFeedback({ type: 'success', message: `Saved setting: ${s.key}` });
                            }
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Create Chapter Modal */}
      <Modal open={chModal} onClose={() => setChModal(false)} title="Create New Chapter">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await api('/api/chapters', { method: 'POST', body: JSON.stringify(newCh) });
            setChModal(false);
            setFeedback({ type: 'success', message: 'Chapter created successfully.' });
            loadTab('chapters');
          }}
          className="space-y-3"
        >
          <div className="grid grid-cols-2 gap-3">
            <input required className="input-field" placeholder="Code (TV-SLM-01)" value={newCh.code} onChange={(e) => setNewCh({ ...newCh, code: e.target.value })} />
            <input required className="input-field" placeholder="Chapter Name" value={newCh.name} onChange={(e) => setNewCh({ ...newCh, name: e.target.value })} />
            <input required className="input-field" placeholder="City" value={newCh.city} onChange={(e) => setNewCh({ ...newCh, city: e.target.value })} />
            <input required className="input-field" placeholder="Region" value={newCh.region} onChange={(e) => setNewCh({ ...newCh, region: e.target.value })} />
          </div>
          <input required className="input-field" placeholder="Full meeting address" value={newCh.address} onChange={(e) => setNewCh({ ...newCh, address: e.target.value })} />
          <div className="grid grid-cols-2 gap-3">
            <input required className="input-field" placeholder="Meeting day" value={newCh.meeting_day} onChange={(e) => setNewCh({ ...newCh, meeting_day: e.target.value })} />
            <input required className="input-field" placeholder="Meeting time" value={newCh.meeting_time} onChange={(e) => setNewCh({ ...newCh, meeting_time: e.target.value })} />
          </div>
          <textarea rows={2} className="input-field" placeholder="Description" value={newCh.description} onChange={(e) => setNewCh({ ...newCh, description: e.target.value })} />
          <button type="submit" className="btn-primary w-full">Create Chapter</button>
        </form>
      </Modal>

      {/* Create Event Modal */}
      <Modal open={evModal} onClose={() => setEvModal(false)} title="Create Networking Event">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await api('/api/events', { method: 'POST', body: JSON.stringify({ ...newEv, capacity: Number(newEv.capacity) }) });
            setEvModal(false);
            setFeedback({ type: 'success', message: 'Event published.' });
            loadTab('events');
          }}
          className="space-y-3"
        >
          <input required className="input-field" placeholder="Event title" value={newEv.title} onChange={(e) => setNewEv({ ...newEv, title: e.target.value })} />
          <div className="grid grid-cols-2 gap-3">
            <select className="input-field" value={newEv.event_type} onChange={(e) => setNewEv({ ...newEv, event_type: e.target.value })}>
              <option value="networking">Networking Mixer</option>
              <option value="visitor_day">Visitor Open Day</option>
              <option value="workshop">Workshop</option>
              <option value="summit">Summit</option>
            </select>
            <input required className="input-field" placeholder="City" value={newEv.city} onChange={(e) => setNewEv({ ...newEv, city: e.target.value })} />
          </div>
          <input required className="input-field" placeholder="Venue" value={newEv.venue} onChange={(e) => setNewEv({ ...newEv, venue: e.target.value })} />
          <textarea rows={2} className="input-field" placeholder="Description" value={newEv.description} onChange={(e) => setNewEv({ ...newEv, description: e.target.value })} />
          <textarea rows={2} className="input-field" placeholder="Agenda" value={newEv.agenda} onChange={(e) => setNewEv({ ...newEv, agenda: e.target.value })} />
          <button type="submit" className="btn-primary w-full">Publish Event</button>
        </form>
      </Modal>
    </div>
  );
};
