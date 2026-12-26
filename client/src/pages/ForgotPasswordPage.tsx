import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import { useLang } from '../lib/i18n';
import { AlertBanner } from '../components/ui';

export const ForgotPasswordPage: React.FC = () => {
  const { t } = useLang();
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [devToken, setDevToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await api<{ message: string; dev_reset_token?: string }>('/api/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      setMessage(res.message);
      if (res.dev_reset_token) setDevToken(res.dev_reset_token);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-surface-light py-20">
      <div className="mx-auto max-w-md px-4">
        <div className="card p-8">
          <h1 className="text-2xl font-bold text-navy">{t('forgot_title')}</h1>
          <p className="mt-1 text-sm text-slate-500">{t('forgot_sub')}</p>
          <div className="mt-5 space-y-3">
            {error && <AlertBanner type="error" message={error} />}
            {message && <AlertBanner type="success" message={message} />}
            {devToken && (
              <div className="rounded-lg border border-blue-200 bg-brand-blue-light p-3 text-xs text-navy">
                <p className="font-semibold">Local Dev Reset Link:</p>
                <Link to={`/reset-password?token=${devToken}`} className="mt-1 inline-block font-bold text-brand-blue underline">
                  Proceed to Reset Password →
                </Link>
              </div>
            )}
          </div>
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label className="label-field">{t('email')}</label>
              <input required type="email" className="input-field" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <button type="submit" disabled={loading} className="btn-primary w-full">
              {loading ? t('contact_sending') : t('forgot_btn')}
            </button>
          </form>
          <p className="mt-5 text-center text-xs">
            <Link to="/login" className="font-semibold text-brand-blue hover:underline">{t('nav_signin')}</Link>
          </p>
        </div>
      </div>
    </div>
  );
};
