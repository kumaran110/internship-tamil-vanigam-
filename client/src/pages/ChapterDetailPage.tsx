import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CalendarDays, CheckCircle2, MapPin, ShieldCheck, TrendingUp, UserPlus, Users } from 'lucide-react';
import { api } from '../lib/api';
import { useLang } from '../lib/i18n';
import { formatDateTime, formatINR, getInitials } from '../lib/format';
import type { Chapter, EventItem, Industry } from '../types';
import { ChapterMap } from '../components/ChapterMap';
import { AlertBanner, LoadingBlock, Modal, StatusBadge } from '../components/ui';

export const ChapterDetailPage: React.FC = () => {
  const { id } = useParams();
  const { t, tDay, tIndustry, tRole } = useLang();
  const [chapter, setChapter] = useState<Chapter | null>(null);
  const [members, setMembers] = useState<any[]>([]);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [openIndustries, setOpenIndustries] = useState<Industry[]>([]);
  const [allIndustries, setAllIndustries] = useState<Industry[]>([]);
  const [loading, setLoading] = useState(true);
  const [visitOpen, setVisitOpen] = useState(false);
  const [visitForm, setVisitForm] = useState({
    visitor_name: '',
    visitor_email: '',
    visitor_phone: '',
    business_name: '',
    industry_id: '',
    preferred_date: '',
    notes: '',
  });
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  useEffect(() => {
    setLoading(true);
    api<any>(`/api/chapters/${id}`)
      .then((res) => {
        setChapter(res.chapter);
        setMembers(res.members);
        setEvents(res.events);
        setOpenIndustries(res.open_industries);
        setAllIndustries(res.all_industries);
      })
      .finally(() => setLoading(false));
  }, [id]);

  const submitVisit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      const res = await api<{ message: string }>(`/api/chapters/${chapter!.id}/visit`, {
        method: 'POST',
        body: JSON.stringify({
          ...visitForm,
          industry_id: visitForm.industry_id ? Number(visitForm.industry_id) : undefined,
        }),
      });
      setFeedback({ type: 'success', message: res.message });
      setVisitOpen(false);
      setVisitForm({ visitor_name: '', visitor_email: '', visitor_phone: '', business_name: '', industry_id: '', preferred_date: '', notes: '' });
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message });
    }
  };

  if (loading) return <LoadingBlock label="Loading chapter profile..." />;
  if (!chapter) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center">
        <h1 className="text-2xl font-bold text-navy">{t('ch_not_found')}</h1>
        <Link to="/chapters" className="btn-primary mt-4">{t('ch_back_btn')}</Link>
      </div>
    );
  }

  return (
    <div>
      <section className="bg-navy py-12 text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <Link to="/chapters" className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300 hover:text-brand-gold">
            <ArrowLeft className="h-3.5 w-3.5" /> {t('chapters_all_link')}
          </Link>
          <div className="mt-4 flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge className="border-brand-gold/40 bg-brand-gold/10 text-brand-gold">{chapter.code}</StatusBadge>
                <StatusBadge className="border-white/20 bg-white/10 text-white">{tDay(chapter.meeting_format)}</StatusBadge>
                <StatusBadge className="border-white/20 bg-white/10 text-slate-200">{chapter.region}</StatusBadge>
              </div>
              <h1 className="mt-3 text-4xl font-extrabold text-white">{chapter.name}</h1>
              <p className="mt-2 flex items-center gap-2 text-sm text-slate-300">
                <MapPin className="h-4 w-4 text-brand-gold" /> {chapter.address}
              </p>
              <p className="mt-1 flex items-center gap-2 text-sm text-slate-300">
                <CalendarDays className="h-4 w-4 text-brand-gold" /> {tDay(chapter.meeting_day)} · {chapter.meeting_time}
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <button onClick={() => setVisitOpen(true)} className="btn-gold">
                <UserPlus className="h-4 w-4" /> {t('ch_req_visit')}
              </button>
              <Link to={`/membership?chapter_id=${chapter.id}`} className="inline-flex items-center justify-center rounded-lg border border-white/25 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/10">
                {t('ch_apply_seat')}
              </Link>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-10">
        {feedback && <AlertBanner type={feedback.type} message={feedback.message} onDismiss={() => setFeedback(null)} />}

        {/* Metrics Strip */}
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {[
            { label: t('stat_members'), value: chapter.member_count, icon: <Users className="h-4 w-4 text-brand-blue" /> },
            { label: t('ch_open_seats'), value: openIndustries.length, icon: <ShieldCheck className="h-4 w-4 text-brand-blue" /> },
            { label: t('ch_total_refs'), value: chapter.referral_stats?.total_referrals ?? 0, icon: <CheckCircle2 className="h-4 w-4 text-brand-blue" /> },
            { label: t('stat_business'), value: formatINR(chapter.referral_stats?.closed_value || 0, true), icon: <TrendingUp className="h-4 w-4 text-emerald-700" /> },
          ].map((m) => (
            <div key={m.label} className="card p-5">
              <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
                <span>{m.label}</span>
                {m.icon}
              </div>
              <p className="mt-2 text-2xl font-extrabold text-navy tabular-nums">{m.value}</p>
            </div>
          ))}
        </div>

        <div className="grid gap-8 lg:grid-cols-3">
          {/* Left: Members & Leadership */}
          <div className="lg:col-span-2 space-y-8">
            <div>
              <h2 className="text-xl font-bold text-navy">{t('ch_about_title')}</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{chapter.description}</p>
            </div>

            <div>
              <h2 className="text-xl font-bold text-navy">{t('ch_members_title')} ({members.length})</h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {members.map((m) => (
                  <Link key={m.id} to={`/directory/${m.user_id}`} className="card-hover flex items-start gap-3.5 p-4">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-navy text-sm font-bold text-brand-gold">
                      {getInitials(m.full_name)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-navy">{m.full_name}</p>
                      <p className="truncate text-xs text-slate-600">{m.business_name}</p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        <StatusBadge className="bg-brand-blue-light text-brand-blue border-blue-200">{tIndustry(m.industry_name)}</StatusBadge>
                        {m.chapter_role !== 'Member' && (
                          <StatusBadge className="bg-brand-gold-light text-brand-gold-dark border-amber-200">{tRole(m.chapter_role)}</StatusBadge>
                        )}
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </div>

            {events.length > 0 && (
              <div>
                <h2 className="text-xl font-bold text-navy">{t('ch_events_title')}</h2>
                <div className="mt-4 space-y-3">
                  {events.map((ev) => (
                    <div key={ev.id} className="card flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center">
                      <div>
                        <p className="text-sm font-bold text-navy">{ev.title}</p>
                        <p className="mt-0.5 text-xs text-slate-500">{formatDateTime(ev.start_time)} · {ev.venue}</p>
                      </div>
                      <Link to="/events" className="btn-secondary text-xs shrink-0">View Details</Link>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right: Map & Open Industry Seats */}
          <div className="space-y-6">
            <div>
              <h3 className="mb-2 text-sm font-bold uppercase tracking-wider text-slate-500">{t('ch_map_label')}</h3>
              <ChapterMap chapters={[chapter]} height="240px" />
            </div>

            <div className="card p-5">
              <h3 className="text-base font-bold text-navy">{t('ch_open_title')}</h3>
              <p className="mt-1 text-xs text-slate-500">{t('ch_open_sub')}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                {openIndustries.length === 0 ? (
                  <p className="text-xs text-slate-500">All default categories are currently occupied.</p>
                ) : (
                  openIndustries.map((ind) => (
                    <Link
                      key={ind.id}
                      to={`/membership?chapter_id=${chapter.id}&industry_id=${ind.id}`}
                      className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                    >
                      + {tIndustry(ind.name)}
                    </Link>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      <Modal open={visitOpen} onClose={() => setVisitOpen(false)} title={`Visit ${chapter.name}`} subtitle={`${chapter.meeting_day} · ${chapter.meeting_time}`}>
        <form onSubmit={submitVisit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label-field">Full Name *</label>
              <input required className="input-field" value={visitForm.visitor_name} onChange={(e) => setVisitForm({ ...visitForm, visitor_name: e.target.value })} />
            </div>
            <div>
              <label className="label-field">Email *</label>
              <input required type="email" className="input-field" value={visitForm.visitor_email} onChange={(e) => setVisitForm({ ...visitForm, visitor_email: e.target.value })} />
            </div>
            <div>
              <label className="label-field">Phone</label>
              <input className="input-field" value={visitForm.visitor_phone} onChange={(e) => setVisitForm({ ...visitForm, visitor_phone: e.target.value })} />
            </div>
            <div>
              <label className="label-field">Business Name</label>
              <input className="input-field" value={visitForm.business_name} onChange={(e) => setVisitForm({ ...visitForm, business_name: e.target.value })} />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label-field">Your Industry</label>
              <select className="input-field" value={visitForm.industry_id} onChange={(e) => setVisitForm({ ...visitForm, industry_id: e.target.value })}>
                <option value="">Select category</option>
                {allIndustries.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
              </select>
            </div>
            <div>
              <label className="label-field">Preferred Date</label>
              <input type="date" className="input-field" value={visitForm.preferred_date} onChange={(e) => setVisitForm({ ...visitForm, preferred_date: e.target.value })} />
            </div>
          </div>
          <div>
            <label className="label-field">Notes</label>
            <textarea rows={3} className="input-field" value={visitForm.notes} onChange={(e) => setVisitForm({ ...visitForm, notes: e.target.value })} placeholder="Share what kind of partners or clients you hope to meet." />
          </div>
          <button type="submit" className="btn-primary w-full">{t('ch_submit_visit')}</button>
        </form>
      </Modal>
    </div>
  );
};
