import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Lock, LogIn, ShieldCheck } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { useLang } from '../lib/i18n';
import { AlertBanner } from '../components/ui';

const DEMO_ACCOUNTS = [
  { label: 'Super Admin', email: 'admin@tamilvanigam.org', role: 'Full platform governance' },
  { label: 'Regional Admin', email: 'regional@tamilvanigam.org', role: 'Regional oversight' },
  { label: 'Chapter Leader', email: 'karthik@tamilvanigam.org', role: 'Chennai Coromandel' },
  { label: 'Active Member', email: 'anitha@tamilvanigam.org', role: 'Finance Chair' },
  { label: 'Visitor', email: 'visitor@tamilvanigam.org', role: 'Prospective applicant' },
];

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const { t } = useLang();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const user = await login(email, password);
      if (['super_admin', 'regional_admin'].includes(user.role)) navigate('/admin');
      else navigate('/dashboard');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-surface-light py-14">
      <div className="mx-auto grid max-w-5xl gap-8 px-4 sm:px-6 lg:grid-cols-5 lg:px-8">
        <div className="card p-8 lg:col-span-3">
          <div className="mb-6">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-navy text-brand-gold">
              <Lock className="h-5 w-5" />
            </span>
            <h1 className="mt-4 text-2xl font-extrabold text-navy">{t('login_title')}</h1>
            <p className="mt-1 text-sm text-slate-500">{t('login_sub')}</p>
          </div>

          {error && <div className="mb-4"><AlertBanner type="error" message={error} onDismiss={() => setError(null)} /></div>}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="label-field">Email Address</label>
              <input
                type="email"
                required
                className="input-field"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@company.com"
              />
            </div>
            <div>
              <div className="flex items-center justify-between">
                <label className="label-field">Password</label>
                <Link to="/forgot-password" className="text-xs font-semibold text-brand-blue hover:underline">
                  Forgot password?
                </Link>
              </div>
              <input
                type="password"
                required
                className="input-field"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
              />
            </div>
            <button type="submit" disabled={loading} className="btn-primary w-full py-3">
              <LogIn className="h-4 w-4" /> {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-600">
            New to Tamil Vanigam?{' '}
            <Link to="/register" className="font-semibold text-brand-blue hover:underline">
              Create an account
            </Link>
          </p>
        </div>

        {/* Demo Account Quick Fill */}
        <div className="rounded-2xl border border-navy/10 bg-navy p-7 text-white lg:col-span-2">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-brand-gold">
            <ShieldCheck className="h-4 w-4" /> Demo Sandbox Accounts
          </div>
          <p className="mt-2 text-xs leading-relaxed text-slate-300">
            Select any seeded role below to explore end-to-end RBAC features. Shared demo password:{' '}
            <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-brand-gold">Demo@2026!</code>
          </p>
          <div className="mt-4 space-y-2">
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.email}
                type="button"
                onClick={() => {
                  setEmail(acc.email);
                  setPassword('Demo@2026!');
                }}
                className="flex w-full items-center justify-between rounded-lg border border-white/10 bg-white/5 px-3.5 py-2.5 text-left transition-colors hover:border-brand-gold/50 hover:bg-white/10"
              >
                <div>
                  <p className="text-xs font-bold text-white">{acc.label}</p>
                  <p className="text-[11px] text-slate-400">{acc.email}</p>
                </div>
                <span className="text-[10px] font-semibold text-brand-gold">{acc.role}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
