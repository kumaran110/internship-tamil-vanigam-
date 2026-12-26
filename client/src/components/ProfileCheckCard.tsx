import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CheckCircle2, ShieldCheck } from 'lucide-react';
import { api } from '../lib/api';
import { useLang } from '../lib/i18n';
import { LoadingBlock, StatusBadge } from './ui';

interface CheckItem {
  key: string;
  label: string;
  label_ta: string;
  passed: boolean;
  weight: number;
  action_link: string;
  hint: string;
}

interface ProfileCheckResult {
  score: number;
  status: 'verified' | 'almost_ready' | 'needs_attention';
  verified_badge: boolean;
  passed_count: number;
  total_count: number;
  chapter_name: string | null;
  checks: CheckItem[];
}

export const ProfileCheckCard: React.FC<{ onJumpProfile?: () => void; compact?: boolean }> = ({
  onJumpProfile,
  compact = false,
}) => {
  const { lang, t } = useLang();
  const [data, setData] = useState<ProfileCheckResult | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api<ProfileCheckResult>('/api/members/me/profile-check')
      .then(setData)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingBlock label={t('loading')} />;
  if (!data) return null;

  const badgeMeta = {
    verified: { label: t('pc_verified'), cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
    almost_ready: { label: t('pc_almost'), cls: 'bg-brand-blue-light text-brand-blue border-blue-200' },
    needs_attention: { label: t('pc_needs'), cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  }[data.status];

  const barColor =
    data.status === 'verified' ? 'bg-emerald-600' : data.status === 'almost_ready' ? 'bg-brand-blue' : 'bg-amber-500';

  return (
    <div className="card p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-navy text-brand-gold">
            <ShieldCheck className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-base font-bold text-navy">{t('pc_title')}</h2>
            <p className="mt-0.5 max-w-lg text-xs text-slate-500">{t('pc_sub')}</p>
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <span className="text-2xl font-extrabold text-navy tabular-nums">{data.score}%</span>
          <StatusBadge className={badgeMeta.cls}>{badgeMeta.label}</StatusBadge>
        </div>
      </div>

      <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
        <div className={`h-full transition-all duration-300 ${barColor}`} style={{ width: `${data.score}%` }} />
      </div>
      <p className="mt-1.5 text-[11px] font-medium text-slate-500">
        {data.passed_count} / {data.total_count} {t('pc_passed_suffix')}
      </p>

      <div className={`mt-5 grid gap-3 ${compact ? 'sm:grid-cols-2 lg:grid-cols-3' : 'md:grid-cols-2'}`}>
        {(compact ? data.checks.filter((c) => !c.passed).slice(0, 6) : data.checks).map((c) => (
          <div
            key={c.key}
            className={`flex items-start justify-between gap-3 rounded-xl border p-3.5 text-xs ${
              c.passed ? 'border-emerald-200 bg-emerald-50/40' : 'border-amber-200 bg-amber-50/40'
            }`}
          >
            <div className="flex items-start gap-2.5 min-w-0">
              {c.passed ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              ) : (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              )}
              <div className="min-w-0">
                <p className="font-bold text-navy">{lang === 'ta' ? c.label_ta : c.label}</p>
                {!compact && <p className="mt-0.5 text-[11px] text-slate-600">{c.hint}</p>}
              </div>
            </div>
            {c.passed ? (
              <span className="shrink-0 text-[10px] font-bold uppercase text-emerald-700">{t('pc_done')}</span>
            ) : c.action_link === '/dashboard?tab=profile' && onJumpProfile ? (
              <button
                type="button"
                onClick={onJumpProfile}
                className="shrink-0 font-bold text-brand-blue hover:underline"
              >
                {t('pc_fix')}
              </button>
            ) : (
              <Link to={c.action_link} className="shrink-0 font-bold text-brand-blue hover:underline">
                {t('pc_fix')}
              </Link>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
