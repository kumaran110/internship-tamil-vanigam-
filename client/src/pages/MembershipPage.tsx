import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, ShieldCheck } from 'lucide-react';
import { api } from '../lib/api';
import { useLang } from '../lib/i18n';
import { useAuth } from '../lib/auth';
import { formatINR } from '../lib/format';
import type { Chapter, Industry, MembershipPlan } from '../types';
import { AlertBanner, LoadingBlock, SectionHeading, StatusBadge } from '../components/ui';

export const MembershipPage: React.FC = () => {
  const { user } = useAuth();
  const { t } = useLang();
  const [params] = useSearchParams();
  const [plans, setPlans] = useState<MembershipPlan[]>([]);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [industries, setIndustries] = useState<Industry[]>([]);
  const [loading, setLoading] = useState(true);

  const [form, setForm] = useState({
    applicant_name: user?.full_name || '',
    applicant_email: user?.email || '',
    applicant_phone: user?.phone || '',
    business_name: '',
    designation: '',
    chapter_id: params.get('chapter_id') || '',
    industry_id: params.get('industry_id') || '',
    plan_id: '',
    business_description: '',
    website: '',
    exclusivity_override_requested: false,
  });

  const [exclusivity, setExclusivity] = useState<{
    conflict: boolean;
    occupant: { full_name: string; business_name: string } | null;
    chapter_name: string;
    industry_name: string;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  useEffect(() => {
    Promise.all([
      api<{ plans: MembershipPlan[] }>('/api/membership/plans'),
      api<{ chapters: Chapter[] }>('/api/chapters'),
      api<{ industries: Industry[] }>('/api/public/industries'),
    ])
      .then(([p, c, i]) => {
        setPlans(p.plans);
        setChapters(c.chapters);
        setIndustries(i.industries);
        const rec = p.plans.find((pl) => pl.is_recommended === 1) || p.plans[0];
        setForm((prev) => ({
          ...prev,
          plan_id: prev.plan_id || rec?.id || '',
          chapter_id: prev.chapter_id || c.chapters[0]?.id || '',
          applicant_name: prev.applicant_name || user?.full_name || '',
          applicant_email: prev.applicant_email || user?.email || '',
        }));
      })
      .finally(() => setLoading(false));
  }, [user]);

  useEffect(() => {
    if (form.chapter_id && form.industry_id) {
      api<any>(`/api/chapters/${form.chapter_id}/exclusivity-check?industry_id=${form.industry_id}`)
        .then(setExclusivity)
        .catch(() => setExclusivity(null));
    } else {
      setExclusivity(null);
    }
  }, [form.chapter_id, form.industry_id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await api<{ message: string }>('/api/membership/apply', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          industry_id: Number(form.industry_id),
        }),
      });
      setFeedback({ type: 'success', message: res.message });
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingBlock label="Loading membership options..." />;

  return (
    <div>
      <section className="bg-navy py-16 text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-gold">Membership</p>
          <h1 className="mt-2 text-4xl font-extrabold text-white">{t('membership_title')}</h1>
          <p className="mt-3 max-w-2xl text-slate-300">
            Select a membership tier, check live category availability in your target chapter, and submit your application. No payment is ever charged without approval and explicit confirmation.
          </p>
        </div>
      </section>

      {/* Plans Comparison */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <SectionHeading eyebrow="Membership Tiers" title="Transparent Plans Backed by Real ROI" align="center" />
        <div className="mt-10 grid gap-6 lg:grid-cols-3">
          {plans.map((plan) => {
            const selected = form.plan_id === plan.id;
            return (
              <div
                key={plan.id}
                className={`card flex flex-col p-7 ${
                  plan.is_recommended ? 'border-2 border-brand-gold shadow-elevated' : selected ? 'border-brand-blue' : ''
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500">{plan.code}</span>
                  {plan.is_recommended === 1 && (
                    <StatusBadge className="bg-brand-gold-light text-brand-gold-dark border-amber-300">Recommended</StatusBadge>
                  )}
                </div>
                <h3 className="mt-3 text-xl font-bold text-navy">{plan.name}</h3>
                <p className="mt-1 text-sm text-slate-500">{plan.description}</p>
                <div className="mt-5 flex items-baseline gap-1.5">
                  <span className="text-3xl font-extrabold text-navy tabular-nums">{formatINR(plan.price_inr)}</span>
                  <span className="text-xs text-slate-500">/ {plan.billing_cycle.replace('_', ' ')}</span>
                </div>
                <ul className="mt-6 flex-1 space-y-2.5 text-sm text-slate-700">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  onClick={() => {
                    setForm({ ...form, plan_id: plan.id });
                    document.getElementById('apply-form')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className={`mt-6 w-full ${selected ? 'btn-navy' : plan.is_recommended ? 'btn-gold' : 'btn-secondary'}`}
                >
                  {selected ? 'Selected Plan' : `Choose ${plan.name}`}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Application Form */}
      <section id="apply-form" className="bg-surface-light py-16">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <form onSubmit={handleSubmit} className="card space-y-5 p-8">
            <div className="flex items-center justify-between border-b border-surface-border pb-4">
              <div>
                <h2 className="text-2xl font-bold text-navy">Membership Application</h2>
                <p className="mt-0.5 text-sm text-slate-500">Reviewed by Chapter Leadership & Regional Administration</p>
              </div>
              <ShieldCheck className="h-8 w-8 text-brand-blue" />
            </div>

            {feedback && <AlertBanner type={feedback.type} message={feedback.message} onDismiss={() => setFeedback(null)} />}

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label-field">1. Target Chapter *</label>
                <select required className="input-field" value={form.chapter_id} onChange={(e) => setForm({ ...form, chapter_id: e.target.value })}>
                  <option value="">Select chapter</option>
                  {chapters.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.city})</option>)}
                </select>
              </div>
              <div>
                <label className="label-field">2. Industry Category *</label>
                <select required className="input-field" value={form.industry_id} onChange={(e) => setForm({ ...form, industry_id: e.target.value })}>
                  <option value="">Select industry</option>
                  {industries.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
                </select>
              </div>
            </div>

            {/* Live Exclusivity Check Feedback */}
            {exclusivity && (
              exclusivity.conflict ? (
                <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                    <div>
                      <p className="font-bold">Category Seat Currently Held</p>
                      <p className="mt-0.5">
                        The <strong>{exclusivity.industry_name}</strong> seat in {exclusivity.chapter_name} is occupied by{' '}
                        {exclusivity.occupant?.full_name} ({exclusivity.occupant?.business_name}). Choose another chapter or request an administrator override below.
                      </p>
                      <label className="mt-2 flex items-center gap-2 font-semibold">
                        <input
                          type="checkbox"
                          checked={form.exclusivity_override_requested}
                          onChange={(e) => setForm({ ...form, exclusivity_override_requested: e.target.checked })}
                        />
                        Request administrator review for dual-category exception
                      </label>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
                  <CheckCircle2 className="h-4 w-4" />
                  The {exclusivity.industry_name} seat is currently OPEN in {exclusivity.chapter_name}!
                </div>
              )
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label-field">Full Name *</label>
                <input required className="input-field" value={form.applicant_name} onChange={(e) => setForm({ ...form, applicant_name: e.target.value })} />
              </div>
              <div>
                <label className="label-field">Email *</label>
                <input required type="email" className="input-field" value={form.applicant_email} onChange={(e) => setForm({ ...form, applicant_email: e.target.value })} />
              </div>
              <div>
                <label className="label-field">Phone</label>
                <input className="input-field" value={form.applicant_phone} onChange={(e) => setForm({ ...form, applicant_phone: e.target.value })} />
              </div>
              <div>
                <label className="label-field">Membership Plan *</label>
                <select required className="input-field" value={form.plan_id} onChange={(e) => setForm({ ...form, plan_id: e.target.value })}>
                  {plans.map((p) => <option key={p.id} value={p.id}>{p.name} — {formatINR(p.price_inr)}</option>)}
                </select>
              </div>
              <div>
                <label className="label-field">Business Name *</label>
                <input required className="input-field" value={form.business_name} onChange={(e) => setForm({ ...form, business_name: e.target.value })} />
              </div>
              <div>
                <label className="label-field">Designation</label>
                <input className="input-field" value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} placeholder="Founder / MD / Partner" />
              </div>
            </div>

            <div>
              <label className="label-field">Business Website</label>
              <input className="input-field" value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} placeholder="https://" />
            </div>

            <div>
              <label className="label-field">Business Description & Ideal Clients *</label>
              <textarea required rows={3} className="input-field" value={form.business_description} onChange={(e) => setForm({ ...form, business_description: e.target.value })} placeholder="Describe your services, target clientele, and how you plan to contribute to the chapter." />
            </div>

            <div className="rounded-lg border border-blue-200 bg-brand-blue-light/60 p-3 text-xs text-navy">
              <strong>Payment Safety Notice:</strong> Submitting this application does not charge any fee. Once your application is approved, payment is confirmed explicitly via bank transfer / verified gateway.
            </div>

            <button
              type="submit"
              disabled={submitting || (Boolean(exclusivity?.conflict) && !form.exclusivity_override_requested)}
              className="btn-primary w-full py-3"
            >
              {submitting ? 'Submitting Application...' : 'Submit Membership Application'}
            </button>
          </form>
        </div>
      </section>
    </div>
  );
};
