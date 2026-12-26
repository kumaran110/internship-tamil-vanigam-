import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CalendarCheck, CheckCircle2, Clock, FileCheck2, Handshake, ShieldCheck, TrendingUp } from 'lucide-react';
import { useLang } from '../lib/i18n';
import { SectionHeading } from '../components/ui';

export const HowItWorksPage: React.FC = () => {
  const { t, tStatus } = useLang();
  const statuses = ['new', 'submitted', 'accepted', 'contacted', 'in_progress', 'converted', 'closed'];

  return (
    <div>
      <section className="bg-navy py-20 text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-gold">{t('nav_how')}</p>
          <h1 className="mt-3 max-w-3xl text-4xl font-extrabold text-white sm:text-5xl">{t('how_page_title')}</h1>
          <p className="mt-4 max-w-2xl text-base text-slate-300">{t('how_page_sub')}</p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <SectionHeading eyebrow={t('how_journey_eyebrow')} title={t('how_journey_title')} />
        <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          {[
            { step: '1', icon: <CalendarCheck className="h-5 w-5" />, title: t('how_s1_t'), desc: t('how_s1_d') },
            { step: '2', icon: <FileCheck2 className="h-5 w-5" />, title: t('how_s2_t'), desc: t('how_s2_d') },
            { step: '3', icon: <Handshake className="h-5 w-5" />, title: t('how_s3_t'), desc: t('how_s3_d') },
            { step: '4', icon: <TrendingUp className="h-5 w-5" />, title: t('how_s4_t'), desc: t('how_s4_d') },
          ].map((s) => (
            <div key={s.step} className="card p-6">
              <div className="flex items-center justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-blue-light text-brand-blue">
                  {s.icon}
                </span>
                <span className="text-xs font-bold text-slate-400">0{s.step}</span>
              </div>
              <h3 className="mt-4 text-base font-bold text-navy">{s.title}</h3>
              <p className="mt-2 text-sm text-slate-600">{s.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-surface-light py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-10 lg:grid-cols-2 lg:items-start">
            <div>
              <SectionHeading
                eyebrow={t('how_agenda_eyebrow')}
                title={t('how_agenda_title')}
                subtitle={t('how_agenda_sub')}
              />
              <div className="mt-6 rounded-xl border border-brand-gold/40 bg-brand-gold-light p-5">
                <div className="flex items-start gap-3">
                  <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-brand-gold-dark" />
                  <div>
                    <h4 className="text-sm font-bold text-navy">{t('how_excl_title')}</h4>
                    <p className="mt-1 text-xs leading-relaxed text-slate-700">{t('how_excl_desc')}</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="card divide-y divide-surface-border">
              {[
                { time: '15m', title: t('how_ag1_t'), desc: t('how_ag1_d') },
                { time: '10m', title: t('how_ag2_t'), desc: t('how_ag2_d') },
                { time: '25m', title: t('how_ag3_t'), desc: t('how_ag3_d') },
                { time: '15m', title: t('how_ag4_t'), desc: t('how_ag4_d') },
                { time: '15m', title: t('how_ag5_t'), desc: t('how_ag5_d') },
                { time: '10m', title: t('how_ag6_t'), desc: t('how_ag6_d') },
              ].map((row) => (
                <div key={row.title} className="flex items-start gap-4 p-4">
                  <span className="inline-flex min-w-[60px] items-center gap-1 rounded-md bg-navy-50 px-2.5 py-1 text-xs font-bold text-navy tabular-nums">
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

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <SectionHeading eyebrow={t('how_ref_eyebrow')} title={t('how_ref_title')} align="center" />
        <div className="mt-10 flex flex-wrap items-center justify-center gap-2.5">
          {statuses.map((st, i) => (
            <React.Fragment key={st}>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-surface-border bg-white px-4 py-2 text-sm font-semibold text-navy shadow-card">
                <CheckCircle2 className="h-4 w-4 text-brand-blue" /> {tStatus(st)}
              </span>
              {i < statuses.length - 1 && <ArrowRight className="h-4 w-4 text-slate-300" />}
            </React.Fragment>
          ))}
        </div>
        <div className="mt-10 text-center">
          <Link to="/chapters" className="btn-primary mr-3">{t('hero_cta_secondary')}</Link>
          <Link to="/register" className="btn-secondary">{t('login_create')}</Link>
        </div>
      </section>
    </div>
  );
};
