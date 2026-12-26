import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, Globe2, Handshake, ShieldCheck, Target, ArrowRight } from 'lucide-react';
import { apiCached } from '../lib/api';
import { useLang } from '../lib/i18n';
import { formatINR } from '../lib/format';
import type { PlatformStats } from '../types';
import { SectionHeading } from '../components/ui';

export const AboutPage: React.FC = () => {
  const { t } = useLang();
  const [stats, setStats] = useState<PlatformStats | null>(null);
  useEffect(() => {
    apiCached<PlatformStats>('/api/public/stats', setStats).catch(() => {});
  }, []);

  return (
    <div>
      <section className="bg-navy py-20 text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-gold">{t('about_eyebrow')}</p>
            <h1 className="mt-3 text-4xl font-extrabold text-white sm:text-5xl">{t('about_title')}</h1>
            <p className="mt-5 text-base leading-relaxed text-slate-300 sm:text-lg">{t('about_sub')}</p>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-2 lg:items-center">
          <div>
            <SectionHeading
              eyebrow={t('about_phil_eyebrow')}
              title={t('about_phil_title')}
              subtitle={t('about_phil_sub')}
            />
            <div className="mt-8 grid gap-4 sm:grid-cols-2">
              {[
                { icon: <ShieldCheck className="h-5 w-5" />, title: t('about_p1_t'), text: t('about_p1_d') },
                { icon: <Handshake className="h-5 w-5" />, title: t('about_p2_t'), text: t('about_p2_d') },
                { icon: <Globe2 className="h-5 w-5" />, title: t('about_p3_t'), text: t('about_p3_d') },
                { icon: <Target className="h-5 w-5" />, title: t('about_p4_t'), text: t('about_p4_d') },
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
                <p className="mt-1 text-xs text-slate-300">{t('stat_members')}</p>
              </div>
              <div>
                <p className="text-2xl font-extrabold text-brand-gold tabular-nums">{stats?.active_chapters ?? '—'}</p>
                <p className="mt-1 text-xs text-slate-300">{t('stat_chapters')}</p>
              </div>
              <div>
                <p className="text-2xl font-extrabold text-brand-gold tabular-nums">
                  {stats ? formatINR(stats.closed_business_value, true) : '—'}
                </p>
                <p className="mt-1 text-xs text-slate-300">{t('stat_business')}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-surface-light py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeading eyebrow={t('about_gov_eyebrow')} title={t('about_gov_title')} align="center" />
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {[
              { icon: <Award className="h-6 w-6 text-brand-gold-dark" />, title: t('about_g1_t'), text: t('about_g1_d') },
              { icon: <ShieldCheck className="h-6 w-6 text-brand-blue" />, title: t('about_g2_t'), text: t('about_g2_d') },
              { icon: <Handshake className="h-6 w-6 text-brand-blue" />, title: t('about_g3_t'), text: t('about_g3_d') },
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
              {t('about_explore_btn')} <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
};
