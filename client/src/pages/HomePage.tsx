import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Briefcase,
  Building2,
  CalendarDays,
  CheckCircle2,
  Cpu,
  Factory,
  Globe2,
  GraduationCap,
  HeartPulse,
  Landmark,
  MapPin,
  Megaphone,
  Quote,
  Scale,
  ShieldCheck,
  TrendingUp,
  Users,
} from 'lucide-react';
import { api } from '../lib/api';
import { formatINR } from '../lib/format';
import type { Chapter, Industry, PlatformStats, SuccessStory, Testimonial } from '../types';
import { SectionHeading, StatusBadge } from '../components/ui';

const ICON_MAP: Record<string, React.ReactNode> = {
  Cpu: <Cpu className="h-5 w-5" />,
  HeartPulse: <HeartPulse className="h-5 w-5" />,
  GraduationCap: <GraduationCap className="h-5 w-5" />,
  Landmark: <Landmark className="h-5 w-5" />,
  Building2: <Building2 className="h-5 w-5" />,
  Factory: <Factory className="h-5 w-5" />,
  Megaphone: <Megaphone className="h-5 w-5" />,
  Scale: <Scale className="h-5 w-5" />,
  Briefcase: <Briefcase className="h-5 w-5" />,
  Globe2: <Globe2 className="h-5 w-5" />,
};

export const HomePage: React.FC = () => {
  const [stats, setStats] = useState<PlatformStats | null>(null);
  const [industries, setIndustries] = useState<Industry[]>([]);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [testimonials, setTestimonials] = useState<Testimonial[]>([]);
  const [stories, setStories] = useState<SuccessStory[]>([]);

  useEffect(() => {
    Promise.all([
      api<PlatformStats>('/api/public/stats'),
      api<{ industries: Industry[] }>('/api/public/industries'),
      api<{ chapters: Chapter[] }>('/api/chapters?featured=1'),
      api<{ testimonials: Testimonial[] }>('/api/public/testimonials'),
      api<{ stories: SuccessStory[] }>('/api/public/success-stories'),
    ])
      .then(([s, ind, ch, t, st]) => {
        setStats(s);
        setIndustries(ind.industries);
        setChapters(ch.chapters.slice(0, 4));
        setTestimonials(t.testimonials);
        setStories(st.stories.slice(0, 3));
      })
      .catch(() => {});
  }, []);

  return (
    <div>
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-navy text-white">
        <div className="absolute inset-0">
          <img
            src="/images/hero-networking.jpg"
            alt="Tamil Vanigam executive business leaders networking"
            className="h-full w-full object-cover object-center opacity-35"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-navy via-navy/90 to-navy/55" />
        </div>

        <div className="relative mx-auto max-w-7xl px-4 py-20 sm:px-6 md:py-28 lg:px-8">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-brand-gold/40 bg-brand-gold/10 px-3.5 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-brand-gold">
              <ShieldCheck className="h-3.5 w-3.5" /> Exclusive Category-Based Network
            </span>
            <h1 className="mt-5 text-4xl font-extrabold leading-[1.1] tracking-tight text-white sm:text-5xl lg:text-6xl">
              Build Trusted Business Relationships That Convert.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-200 sm:text-lg">
              Tamil Vanigam brings together vetted founders, executives, and industry specialists in structured
              local and global chapters — turning warm introductions into measurable, accountable growth.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link to="/register" className="btn-gold px-6 py-3 text-base">
                Join the Network <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/chapters"
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-white/25 bg-white/10 px-6 py-3 text-base font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/20"
              >
                Find a Chapter
              </Link>
            </div>
            <div className="mt-8 flex flex-wrap items-center gap-6 text-xs text-slate-300">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-brand-gold" /> One member per category per chapter
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-brand-gold" /> Full referral lifecycle tracking
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Live Database-Backed Platform Statistics */}
      <section className="relative z-10 -mt-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 divide-y divide-surface-border overflow-hidden rounded-2xl border border-surface-border bg-white shadow-elevated md:grid-cols-4 md:divide-x md:divide-y-0">
          {[
            {
              label: 'Active Members',
              value: stats ? String(stats.total_members) : '—',
              sub: 'Vetted professionals & leaders',
              icon: <Users className="h-5 w-5 text-brand-blue" />,
            },
            {
              label: 'Active Chapters',
              value: stats ? String(stats.active_chapters) : '—',
              sub: 'India & global diaspora hubs',
              icon: <MapPin className="h-5 w-5 text-brand-blue" />,
            },
            {
              label: 'Referrals Exchanged',
              value: stats ? String(stats.referrals_exchanged) : '—',
              sub: stats ? `${stats.conversion_rate}% verified conversion` : 'Tracked in real time',
              icon: <ArrowRight className="h-5 w-5 text-brand-blue" />,
            },
            {
              label: 'Business Generated',
              value: stats ? formatINR(stats.closed_business_value, true) : '—',
              sub: stats ? `Pipeline: ${formatINR(stats.pipeline_value, true)}` : 'Closed verified value',
              icon: <TrendingUp className="h-5 w-5 text-brand-gold-dark" />,
            },
          ].map((item) => (
            <div key={item.label} className="p-6">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">{item.label}</span>
                {item.icon}
              </div>
              <p className="mt-2 text-3xl font-extrabold text-navy tabular-nums">{item.value}</p>
              <p className="mt-1 text-xs text-slate-500">{item.sub}</p>
            </div>
          ))}
        </div>
        {stats?.includes_demo_data && (
          <p className="mt-2.5 text-right text-[11px] text-slate-400">
            Live database metrics currently include clearly marked demo seed records.
          </p>
        )}
      </section>

      {/* How It Works */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <SectionHeading
            eyebrow="Structured Methodology"
            title="How Tamil Vanigam Turns Connections Into Growth"
            subtitle="Replace unpredictable cold outreach with a repeatable, accountable referral system powered by weekly chapter trust."
          />
          <Link to="/how-it-works" className="btn-secondary shrink-0">
            Explore Full Process <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          {[
            {
              step: '01',
              title: 'Discover a Network',
              desc: 'Locate an active chapter near you or across our hybrid global hubs where your industry category is open.',
            },
            {
              step: '02',
              title: 'Connect With Professionals',
              desc: 'Attend structured weekly sessions, hold 1-to-1 discovery meetings, and build lasting credibility.',
            },
            {
              step: '03',
              title: 'Exchange Referrals',
              desc: 'Submit warm prospect introductions digitally with clear context, estimated value, and real-time updates.',
            },
            {
              step: '04',
              title: 'Generate Opportunities',
              desc: 'Track every stage from contact to closed contract and measure tangible return on membership.',
            },
          ].map((item) => (
            <div key={item.step} className="card-hover p-6">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-navy text-sm font-bold text-brand-gold tabular-nums">
                {item.step}
              </span>
              <h3 className="mt-4 text-lg font-bold text-navy">{item.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Business Categories */}
      <section className="bg-surface-light py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="Industry Exclusivity"
            title="Diverse Categories. Zero Internal Competition."
            subtitle="By default, each Tamil Vanigam chapter locks one active seat per professional category — ensuring fellow members actively champion your business."
            align="center"
          />

          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {industries.map((ind) => (
              <Link
                key={ind.id}
                to={`/directory?industry_id=${ind.id}`}
                className="card-hover group flex flex-col p-5"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-blue-light text-brand-blue transition-colors group-hover:bg-navy group-hover:text-brand-gold">
                  {ICON_MAP[ind.icon || 'Briefcase'] || <Briefcase className="h-5 w-5" />}
                </div>
                <h3 className="mt-4 text-sm font-bold text-navy">{ind.name}</h3>
                <p className="mt-1 flex-1 text-xs text-slate-500 line-clamp-2">{ind.description}</p>
                <span className="mt-3 text-[11px] font-semibold text-brand-blue">
                  {ind.member_count ?? 0} profiles →
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Featured Chapters */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <SectionHeading
            eyebrow="Chapter Ecosystem"
            title="Featured Regional & Global Chapters"
            subtitle="Visit a live chapter meeting in Chennai, Coimbatore, Madurai, or connect across our global diaspora chapters."
          />
          <Link to="/chapters" className="btn-secondary shrink-0">
            View All Chapters & Map <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          {chapters.map((ch) => (
            <div key={ch.id} className="card-hover flex flex-col p-6">
              <div className="flex items-center justify-between gap-2">
                <StatusBadge className="bg-navy-50 text-navy border-navy-100">{ch.code}</StatusBadge>
                <span className="text-xs font-medium text-slate-500">{ch.meeting_format}</span>
              </div>
              <h3 className="mt-4 text-lg font-bold text-navy">{ch.name}</h3>
              <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                <MapPin className="h-3.5 w-3.5 text-brand-blue" /> {ch.city}, {ch.country}
              </p>
              <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-600">
                <CalendarDays className="h-3.5 w-3.5 text-brand-gold-dark" /> {ch.meeting_day} · {ch.meeting_time}
              </p>
              <div className="mt-5 grid grid-cols-2 gap-3 rounded-lg bg-surface-light p-3 text-center">
                <div>
                  <p className="text-lg font-bold text-navy tabular-nums">{ch.member_count}</p>
                  <p className="text-[10px] font-semibold uppercase text-slate-500">Members</p>
                </div>
                <div>
                  <p className="text-lg font-bold text-brand-blue tabular-nums">{ch.open_categories_count ?? 0}</p>
                  <p className="text-[10px] font-semibold uppercase text-slate-500">Open Seats</p>
                </div>
              </div>
              <div className="mt-5 pt-4 border-t border-surface-border flex items-center justify-between">
                <span className="text-xs font-semibold text-navy tabular-nums">
                  {formatINR(ch.business_generated || 0, true)} closed
                </span>
                <Link to={`/chapters/${ch.id}`} className="text-xs font-semibold text-brand-blue hover:underline">
                  Explore →
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Member Testimonials */}
      <section className="bg-navy py-20 text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="Member Voices"
            title="Built on Trust. Proven by Outcomes."
            subtitle="Hear directly from entrepreneurs and executives scaling through structured Tamil Vanigam chapters."
            align="center"
            inverted
          />
          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {testimonials.map((t) => (
              <div key={t.id} className="flex flex-col rounded-xl border border-white/10 bg-navy-600/60 p-7">
                <Quote className="h-7 w-7 text-brand-gold" />
                <p className="mt-4 flex-1 text-sm leading-relaxed text-slate-200">“{t.quote}”</p>
                {t.impact_highlight && (
                  <p className="mt-4 inline-block self-start rounded-full bg-brand-gold/15 px-3 py-1 text-xs font-semibold text-brand-gold">
                    {t.impact_highlight}
                  </p>
                )}
                <div className="mt-5 border-t border-white/10 pt-4">
                  <p className="text-sm font-bold text-white">{t.author_name}</p>
                  <p className="text-xs text-slate-400">
                    {t.author_role}, {t.company_name} · {t.chapter_name}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Success Stories */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <SectionHeading
            eyebrow="Documented Case Studies"
            title="Success Stories Across Our Chapters"
            subtitle="Real-world examples of how warm chapter collaboration unlocks high-value contracts."
          />
          <Link to="/success-stories" className="btn-secondary shrink-0">
            All Success Stories <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {stories.map((st) => (
            <Link key={st.id} to="/success-stories" className="card-hover group flex flex-col overflow-hidden">
              <div className="h-44 overflow-hidden bg-navy">
                <img
                  src={st.image_url || '/images/hero-networking.jpg'}
                  alt={st.title}
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105 opacity-90"
                />
              </div>
              <div className="flex flex-1 flex-col p-6">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="text-brand-blue">{st.industry_name}</span>
                  <span className="text-emerald-700 tabular-nums">{formatINR(st.impact_value, true)} impact</span>
                </div>
                <h3 className="mt-2.5 text-base font-bold text-navy group-hover:text-brand-blue">{st.title}</h3>
                <p className="mt-2 flex-1 text-sm text-slate-600 line-clamp-3">{st.summary}</p>
                <p className="mt-4 pt-3 border-t border-surface-border text-xs text-slate-500">
                  {st.member_name} · {st.chapter_name}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Membership CTA */}
      <section className="mx-auto max-w-7xl px-4 pb-20 sm:px-6 lg:px-8">
        <div className="overflow-hidden rounded-2xl bg-gradient-to-br from-navy to-navy-600 px-8 py-14 text-white sm:px-14">
          <div className="flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-center">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-gold">Lock Your Category Seat</p>
              <h2 className="mt-2 text-3xl font-bold text-white sm:text-4xl">
                Ready to Grow With a Trusted Executive Circle?
              </h2>
              <p className="mt-3 text-base text-slate-300">
                Request an invitation to visit an upcoming morning chapter meeting or apply directly for an open
                industry seat in your city.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 shrink-0">
              <Link to="/membership" className="btn-gold px-6 py-3">
                View Membership Plans
              </Link>
              <Link
                to="/chapters"
                className="inline-flex items-center justify-center rounded-lg border border-white/25 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-white/10"
              >
                Visit a Chapter
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
