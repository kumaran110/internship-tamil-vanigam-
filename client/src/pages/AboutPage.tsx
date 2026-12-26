import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, Globe2, Handshake, ShieldCheck, Target, ArrowRight } from 'lucide-react';
import { api } from '../lib/api';
import { formatINR } from '../lib/format';
import type { PlatformStats } from '../types';
import { SectionHeading } from '../components/ui';

export const AboutPage: React.FC = () => {
  const [stats, setStats] = useState<PlatformStats | null>(null);
  useEffect(() => {
    api<PlatformStats>('/api/public/stats').then(setStats).catch(() => {});
  }, []);

  return (
    <div>
      <section className="bg-navy py-20 text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-gold">About Tamil Vanigam</p>
            <h1 className="mt-3 text-4xl font-extrabold text-white sm:text-5xl">
              Reimagining Relationship-Led Commerce for Modern Entrepreneurs.
            </h1>
            <p className="mt-5 text-base leading-relaxed text-slate-300 sm:text-lg">
              Tamil Vanigam was created with a singular conviction: when ethical founders commit to mutually
              accountable collaboration, word-of-mouth transforms from luck into a dependable growth engine.
            </p>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-2 lg:items-center">
          <div>
            <SectionHeading
              eyebrow="Our Philosophy"
              title="Give First. Measure Trust. Grow Together."
              subtitle="Our chapter model blends timeless Tamil mercantile ethics—integrity, word-of-honor commitments, and community uplift—with enterprise-grade digital referral tracking."
            />
            <div className="mt-8 grid gap-4 sm:grid-cols-2">
              {[
                { icon: <ShieldCheck className="h-5 w-5" />, title: 'Category Exclusivity', text: 'One seat per professional category per chapter eliminates friction and fuels trust.' },
                { icon: <Handshake className="h-5 w-5" />, title: 'Structured Accountability', text: 'Weekly 90-minute agendas keep relationships warm and referrals progressing.' },
                { icon: <Globe2 className="h-5 w-5" />, title: 'Local + Global Reach', text: 'Chapters in Chennai, Coimbatore, Madurai, Trichy, Bengaluru, and Singapore.' },
                { icon: <Target className="h-5 w-5" />, title: 'Transparent ROI', text: 'Every referral is recorded with estimated value, status logs, and closed outcomes.' },
              ].map((p) => (
                <div key={p.title} className="rounded-xl border border-surface-border bg-surface-light/60 p-5">
                  <div className="text-brand-blue">{p.icon}</div>
                  <h3 className="mt-3 text-sm font-bold text-navy">{p.title}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">{p.text}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="overflow-hidden rounded-2xl border border-surface-border bg-navy shadow-elevated">
            <img src="/images/hero-networking.jpg" alt="Tamil Vanigam community" className="h-80 w-full object-cover" />
            <div className="grid grid-cols-3 divide-x divide-white/10 bg-navy p-6 text-center text-white">
              <div>
                <p className="text-2xl font-extrabold text-brand-gold tabular-nums">{stats?.total_members ?? '—'}</p>
                <p className="mt-1 text-xs text-slate-300">Active Members</p>
              </div>
              <div>
                <p className="text-2xl font-extrabold text-brand-gold tabular-nums">{stats?.active_chapters ?? '—'}</p>
                <p className="mt-1 text-xs text-slate-300">Active Chapters</p>
              </div>
              <div>
                <p className="text-2xl font-extrabold text-brand-gold tabular-nums">
                  {stats ? formatINR(stats.closed_business_value, true) : '—'}
                </p>
                <p className="mt-1 text-xs text-slate-300">Closed Business</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-surface-light py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="Governance Values"
            title="Standards That Protect Every Member"
            align="center"
          />
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {[
              { icon: <Award className="h-6 w-6 text-brand-gold-dark" />, title: 'Vetted Membership', text: 'Every applicant is reviewed by chapter leadership for service quality, ethics, and business readiness.' },
              { icon: <ShieldCheck className="h-6 w-6 text-brand-blue" />, title: 'Privacy & Consent First', text: 'Contact details are protected behind consent-based sharing and role-based access controls.' },
              { icon: <Handshake className="h-6 w-6 text-brand-blue" />, title: 'Real Performance Metrics', text: 'We never fabricate growth numbers — all statistics on Tamil Vanigam come live from our database.' },
            ].map((item) => (
              <div key={item.title} className="card p-6">
                {item.icon}
                <h3 className="mt-4 text-base font-bold text-navy">{item.title}</h3>
                <p className="mt-2 text-sm text-slate-600">{item.text}</p>
              </div>
            ))}
          </div>
          <div className="mt-10 text-center">
            <Link to="/membership" className="btn-primary">
              Explore Membership <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
};
