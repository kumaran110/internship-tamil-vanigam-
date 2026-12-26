import React from 'react';
import { Check, X } from 'lucide-react';
import { useLang } from '../lib/i18n';

export interface PasswordCheck {
  label: string;
  passed: boolean;
}

export function evaluatePassword(password: string): { score: number; checks: PasswordCheck[]; isStrong: boolean } {
  const checks: PasswordCheck[] = [
    { label: 'At least 8 characters', passed: password.length >= 8 },
    { label: 'Uppercase letter (A-Z)', passed: /[A-Z]/.test(password) },
    { label: 'Lowercase letter (a-z)', passed: /[a-z]/.test(password) },
    { label: 'Number (0-9)', passed: /\d/.test(password) },
    { label: 'Special symbol (!@#$...)', passed: /[^A-Za-z\d]/.test(password) },
  ];
  const score = checks.filter((c) => c.passed).length;
  return { score, checks, isStrong: score === checks.length };
}

export const PasswordStrength: React.FC<{ password: string }> = ({ password }) => {
  const { t } = useLang();
  if (!password) return null;
  const { score, checks } = evaluatePassword(password);
  const label = score <= 2 ? t('pw_weak') : score <= 3 ? t('pw_fair') : score === 4 ? t('pw_good') : t('pw_strong');
  const keys = ['pw_c1', 'pw_c2', 'pw_c3', 'pw_c4', 'pw_c5'];
  const barColor =
    score <= 2 ? 'bg-rose-500' : score <= 3 ? 'bg-amber-500' : score === 4 ? 'bg-brand-blue' : 'bg-emerald-600';

  return (
    <div className="mt-2 rounded-lg border border-surface-border bg-surface-light/70 p-3">
      <div className="flex items-center justify-between text-[11px] font-semibold">
        <span className="text-slate-600">{t('pw_strength')}</span>
        <span className={score === 5 ? 'text-emerald-700' : score <= 2 ? 'text-rose-600' : 'text-amber-700'}>{label}</span>
      </div>
      <div className="mt-1.5 flex gap-1">
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className={`h-1.5 flex-1 rounded-full ${i <= score ? barColor : 'bg-slate-200'}`} />
        ))}
      </div>
      <div className="mt-2.5 grid grid-cols-1 gap-1 sm:grid-cols-2">
        {checks.map((c, idx) => (
          <div key={c.label} className={`flex items-center gap-1.5 text-[11px] ${c.passed ? 'text-emerald-700' : 'text-slate-500'}`}>
            {c.passed ? <Check className="h-3 w-3 shrink-0" /> : <X className="h-3 w-3 shrink-0 text-slate-400" />}
            <span>{t(keys[idx])}</span>
          </div>
        ))}
      </div>
    </div>
  );
};
