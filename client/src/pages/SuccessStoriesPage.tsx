import React, { useEffect, useState } from 'react';
import { Award, Quote, TrendingUp } from 'lucide-react';
import { apiCached } from '../lib/api';
import { useLang } from '../lib/i18n';
import { formatINR } from '../lib/format';
import type { SuccessStory, Testimonial } from '../types';
import { LoadingBlock, Modal, SectionHeading, StatusBadge } from '../components/ui';

export const SuccessStoriesPage: React.FC = () => {
  const { t, tIndustry } = useLang();
  const [stories, setStories] = useState<SuccessStory[]>([]);
  const [testimonials, setTestimonials] = useState<Testimonial[]>([]);
  const [loading, setLoading] = useState(true);
  const [active, setActive] = useState<SuccessStory | null>(null);

  useEffect(() => {
    Promise.all([
      apiCached<{ stories: SuccessStory[] }>('/api/public/success-stories', (d) => setStories(d.stories)),
      apiCached<{ testimonials: Testimonial[] }>('/api/public/testimonials', (d) => setTestimonials(d.testimonials)),
    ]).finally(() => setLoading(false));
  }, []);

  return (
    <div>
      <section className="bg-navy py-16 text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-gold">{t('stories_eyebrow')}</p>
          <h1 className="mt-2 text-4xl font-extrabold text-white">{t('stories_title')}</h1>
          <p className="mt-3 max-w-2xl text-slate-300">{t('stories_sub')}</p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        {loading && stories.length === 0 ? (
          <LoadingBlock label={t('loading')} />
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {stories.map((st) => (
              <div key={st.id} className="card-hover flex flex-col overflow-hidden">
                <img src={st.image_url || '/images/hero-networking.jpg'} alt={st.title} className="h-44 w-full object-cover" />
                <div className="flex flex-1 flex-col p-6">
                  <div className="flex items-center justify-between gap-2">
                    <StatusBadge className="bg-brand-blue-light text-brand-blue border-blue-200">
                      {tIndustry(st.industry_name)}
                    </StatusBadge>
                    {st.is_demo === 1 && (
                      <span className="text-[10px] font-semibold uppercase text-slate-400">{t('demo_case')}</span>
                    )}
                  </div>
                  <h3 className="mt-3 text-lg font-bold text-navy">{st.title}</h3>
                  <p className="mt-2 flex-1 text-sm text-slate-600">{st.summary}</p>
                  <div className="mt-4 flex items-center justify-between rounded-lg bg-surface-light px-3.5 py-2.5 text-xs">
                    <span className="flex items-center gap-1.5 font-semibold text-emerald-700 tabular-nums">
                      <TrendingUp className="h-3.5 w-3.5" /> {formatINR(st.impact_value)}
                    </span>
                    <span className="text-slate-500">{st.referrals_count} {t('stories_linked')}</span>
                  </div>
                  <button onClick={() => setActive(st)} className="btn-secondary mt-4 w-full text-xs">
                    {t('stories_read_btn')}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="bg-surface-light py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeading eyebrow={t('test_eyebrow')} title={t('test_title')} align="center" />
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {testimonials.map((tm) => (
              <div key={tm.id} className="card p-6">
                <Quote className="h-6 w-6 text-brand-gold" />
                <p className="mt-3 text-sm leading-relaxed text-slate-700">“{tm.quote}”</p>
                {tm.impact_highlight && (
                  <p className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-brand-blue">
                    <Award className="h-3.5 w-3.5" /> {tm.impact_highlight}
                  </p>
                )}
                <div className="mt-4 border-t border-surface-border pt-3">
                  <p className="text-sm font-bold text-navy">{tm.author_name}</p>
                  <p className="text-xs text-slate-500">{tm.author_role}, {tm.company_name}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <Modal open={Boolean(active)} onClose={() => setActive(null)} title={active?.title || ''} subtitle={`${active?.member_name} · ${active?.company_name} · ${active?.chapter_name}`}>
        {active && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 rounded-xl bg-surface-light p-4 text-center">
              <div>
                <p className="text-xl font-extrabold text-emerald-700 tabular-nums">{formatINR(active.impact_value)}</p>
                <p className="text-xs text-slate-500">{t('stories_doc_impact')}</p>
              </div>
              <div>
                <p className="text-xl font-extrabold text-navy tabular-nums">{active.referrals_count}</p>
                <p className="text-xs text-slate-500">{t('stories_conn_refs')}</p>
              </div>
            </div>
            {active.story_body.split('\n\n').map((p, i) => (
              <p key={i} className="text-sm leading-relaxed text-slate-700">{p}</p>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
};
