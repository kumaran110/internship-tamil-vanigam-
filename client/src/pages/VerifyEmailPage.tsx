import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, MailCheck, RefreshCw, ShieldCheck } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useLang } from '../lib/i18n';
import { AlertBanner, LoadingBlock } from '../components/ui';

export const VerifyEmailPage: React.FC = () => {
  const [params] = useSearchParams();
  const { user, refreshUser } = useAuth();
  const { t } = useLang();
  const token = params.get('token') || '';

  const [state, setState] = useState<'idle' | 'loading' | 'success' | 'error'>(token ? 'loading' : 'idle');
  const [message, setMessage] = useState('');
  const [otp, setOtp] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [devCode, setDevCode] = useState<string | null>(null);
  const [devToken, setDevToken] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    api<{ message: string }>('/api/auth/verify-email', {
      method: 'POST',
      body: JSON.stringify({ token }),
    })
      .then((res) => {
        setState('success');
        setMessage(res.message);
        refreshUser();
      })
      .catch((err) => {
        setState('error');
        setMessage(err.message);
      });
  }, [token, refreshUser]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const handleOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setMessage('');
    try {
      const res = await api<{ message: string }>('/api/auth/verify-email-otp', {
        method: 'POST',
        body: JSON.stringify({ otp: otp.trim() }),
      });
      setState('success');
      setMessage(res.message);
      await refreshUser();
    } catch (err: any) {
      setState('error');
      setMessage(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    setSubmitting(true);
    try {
      const res = await api<{ message: string; dev_verify_otp?: string; dev_verify_token?: string }>(
        '/api/auth/resend-verification',
        { method: 'POST' }
      );
      setState('idle');
      setMessage(res.message);
      setCooldown(60);
      if (res.dev_verify_otp) setDevCode(res.dev_verify_otp);
      if (res.dev_verify_token) setDevToken(res.dev_verify_token);
    } catch (err: any) {
      setState('error');
      setMessage(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const alreadyVerified = user?.email_verified || state === 'success';

  return (
    <div className="bg-surface-light py-16">
      <div className="mx-auto max-w-md px-4">
        <div className="card p-8">
          <div className="text-center">
            <span className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-xl bg-navy text-brand-gold">
              {alreadyVerified ? <CheckCircle2 className="h-6 w-6 text-emerald-400" /> : <MailCheck className="h-6 w-6" />}
            </span>
            <h1 className="mt-4 text-2xl font-extrabold text-navy">
              {alreadyVerified ? t('verify_done_title') : t('verify_title')}
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              {alreadyVerified
                ? t('verify_done_sub')
                : user
                  ? `Enter the 6-digit code sent to ${user.email}`
                  : 'Click the verification link in your inbox or sign in to enter your 6-digit code.'}
            </p>
          </div>

          <div className="mt-5 space-y-4">
            {state === 'loading' && <LoadingBlock label="Verifying secure token..." />}
            {state !== 'loading' && message && (
              <AlertBanner type={state === 'error' ? 'error' : 'success'} message={message} />
            )}

            {devCode && !alreadyVerified && (
              <div className="rounded-lg border border-amber-300 bg-brand-gold-light p-3 text-xs text-navy">
                <p className="font-bold">Local Dev Verification Code (SMTP not configured):</p>
                <p className="mt-1 font-mono text-lg font-extrabold tracking-[0.25em]">{devCode}</p>
                {devToken && (
                  <Link to={`/verify-email?token=${devToken}`} className="mt-1 inline-block font-semibold text-brand-blue underline">
                    Or verify via direct link →
                  </Link>
                )}
              </div>
            )}

            {!alreadyVerified && user && state !== 'loading' && (
              <form onSubmit={handleOtpSubmit} className="space-y-4">
                <div>
                  <label className="label-field">{t('verify_otp_label')}</label>
                  <input
                    required
                    inputMode="numeric"
                    maxLength={6}
                    pattern="\d{6}"
                    className="input-field text-center font-mono text-xl font-bold tracking-[0.35em]"
                    placeholder="000000"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  />
                </div>
                <button type="submit" disabled={submitting || otp.length !== 6} className="btn-primary w-full py-2.5">
                  <ShieldCheck className="h-4 w-4" /> {t('verify_btn')}
                </button>
                <button
                  type="button"
                  disabled={submitting || cooldown > 0}
                  onClick={handleResend}
                  className="btn-secondary w-full text-xs"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  {cooldown > 0 ? `${cooldown}s` : t('verify_resend')}
                </button>
              </form>
            )}

            {alreadyVerified && (
              <Link to="/dashboard" className="btn-primary w-full">
                {t('verify_continue')}
              </Link>
            )}

            {!user && !alreadyVerified && state !== 'loading' && (
              <Link to="/login" className="btn-primary w-full">
                Sign In to Verify
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
