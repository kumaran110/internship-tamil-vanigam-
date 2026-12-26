import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CalendarCheck, CheckCircle2, Clock, FileCheck2, Handshake, ShieldCheck, TrendingUp } from 'lucide-react';
import { SectionHeading } from '../components/ui';

export const HowItWorksPage: React.FC = () => (
  <div>
    <section className="bg-navy py-20 text-white">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-gold">How It Works</p>
        <h1 className="mt-3 max-w-3xl text-4xl font-extrabold text-white sm:text-5xl">
          A Proven Weekly Operating System for Warm Referrals.
        </h1>
        <p className="mt-4 max-w-2xl text-base text-slate-300">
          Tamil Vanigam replaces awkward mingling with a crisp, time-tested cadence that helps busy founders earn
          consistent high-trust introductions.
        </p>
      </div>
    </section>

    {/* 4-Step Member Journey */}
    <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <SectionHeading
        eyebrow="Onboarding Journey"
        title="Four Clear Steps to Measurable Growth"
      />
      <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
        {[
          { step: '1', icon: <CalendarCheck className="h-5 w-5" />, title: 'Visit a Local Chapter', desc: 'Explore our interactive chapter map and request a visitor pass for an upcoming morning session.' },
          { step: '2', icon: <FileCheck2 className="h-5 w-5" />, title: 'Apply for Your Seat', desc: 'Submit your business details and check live category availability under our exclusivity rule.' },
          { step: '3', icon: <Handshake className="h-5 w-5" />, title: 'Build Weekly Trust', desc: 'Present your ideal client profile, host 1-to-1 meetings, and collaborate with complementary peers.' },
          { step: '4', icon: <TrendingUp className="h-5 w-5" />, title: 'Exchange & Track ROI', desc: 'Log referrals digitally, track status changes from Submitted to Converted, and record closed revenue.' },
        ].map((s) => (
          <div key={s.step} className="card p-6">
            <div className="flex items-center justify-between">
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-blue-light text-brand-blue">
                {s.icon}
              </span>
              <span className="text-xs font-bold text-slate-400">STEP {s.step}</span>
            </div>
            <h3 className="mt-4 text-base font-bold text-navy">{s.title}</h3>
            <p className="mt-2 text-sm text-slate-600">{s.desc}</p>
          </div>
        ))}
      </div>
    </section>

    {/* Weekly Meeting Agenda */}
    <section className="bg-surface-light py-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-2 lg:items-start">
          <div>
            <SectionHeading
              eyebrow="90-Minute Structured Agenda"
              title="Every Minute Respects a Founder’s Calendar"
              subtitle="Chapters meet consistently once a week (in-person or hybrid) following a focused business agenda."
            />
            <div className="mt-6 rounded-xl border border-brand-gold/40 bg-brand-gold-light p-5">
              <div className="flex items-start gap-3">
                <ShieldCheck className="mt-0.5 h-5 w-5 text-brand-gold-dark shrink-0" />
                <div>
                  <h4 className="text-sm font-bold text-navy">Configurable Industry Exclusivity</h4>
                  <p className="mt-1 text-xs leading-relaxed text-slate-700">
                    By default, only one active member represents each industry category inside a chapter. Dual-category
                    seats require explicit administrator override review to protect member trust.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="card divide-y divide-surface-border">
            {[
              { time: '15 min', title: 'Open Executive Networking', desc: 'Arrive early, meet visitors, and deepen informal relationships.' },
              { time: '10 min', title: 'Welcome & Chapter Metrics', desc: 'Leadership shares weekly referral counts and verified revenue updates.' },
              { time: '25 min', title: '60-Second Business Briefs', desc: 'Each member pitches their exact target introduction for the week.' },
              { time: '15 min', title: 'Featured Member Spotlight', desc: 'One scheduled member delivers an in-depth case study presentation.' },
              { time: '15 min', title: 'Referral Exchange & Testimonials', desc: 'Members publicly confirm passed referrals and thank peers for closed business.' },
              { time: '10 min', title: 'Visitor Q&A & Next Steps', desc: 'Welcome guests and invite qualified applicants to lock open seats.' },
            ].map((row) => (
              <div key={row.title} className="flex items-start gap-4 p-4">
                <span className="inline-flex min-w-[72px] items-center gap-1 rounded-md bg-navy-50 px-2.5 py-1 text-xs font-bold text-navy tabular-nums">
                  <Clock className="h-3 w-3 text-brand-blue" /> {row.time}
                </span>
                <div>
                  <h4 className="text-sm font-bold text-navy">{row.title}</h4>
                  <p className="mt-0.5 text-xs text-slate-600">{row.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>

    {/* Referral Lifecycle */}
    <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <SectionHeading
        eyebrow="Referral Management Engine"
        title="Complete Transparency From Introduction to Revenue"
        align="center"
      />
      <div className="mt-10 flex flex-wrap items-center justify-center gap-2.5">
        {['New', 'Submitted', 'Accepted', 'Contacted', 'In Progress', 'Converted', 'Closed'].map((st, i) => (
          <React.Fragment key={st}>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-surface-border bg-white px-4 py-2 text-sm font-semibold text-navy shadow-card">
              <CheckCircle2 className="h-4 w-4 text-brand-blue" /> {st}
            </span>
            {i < 6 && <ArrowRight className="h-4 w-4 text-slate-300" />}
          </React.Fragment>
        ))}
      </div>
      <div className="mt-10 text-center">
        <Link to="/chapters" className="btn-primary mr-3">
          Find Your Chapter
        </Link>
        <Link to="/register" className="btn-secondary">
          Create Free Account
        </Link>
      </div>
    </section>
  </div>
);
