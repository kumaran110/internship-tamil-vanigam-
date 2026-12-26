import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShieldCheck, UserPlus } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import type { Industry } from '../types';
import { AlertBanner } from '../components/ui';
import { PasswordStrength, evaluatePassword } from '../components/PasswordStrength';

export const RegisterPage: React.FC = () => {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [industries, setIndustries] = useState<Industry[]>([]);
  const [form, setForm] = useState({
    full_name: '',
    email: '',
    password: '',
    phone: '',
    business_name: '',
    industry_id: '',
    city: 'Chennai',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdInfo, setCreatedInfo] = useState<{ token?: string; otp?: string; message?: string } | null>(null);

  useEffect(() => {
    api<{ industries: Industry[] }>('/api/public/industries').then((r) => setIndustries(r.industries)).catch(() => {});
  }, []);

  const pwEval = evaluatePassword(form.password);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pwEval.isStrong) {
      setError('Please choose a strong password meeting all security requirements.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = (await register({
        ...form,
        industry_id: form.industry_id ? Number(form.industry_id) : undefined,
      })) as any;
      if (res.dev_verify_token || res.dev_verify_otp) {
        setCreatedInfo({ token: res.dev_verify_token, otp: res.dev_verify_otp });
      } else {
        navigate('/verify-email');
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-surface-light py-14">
      <div className="mx-auto max-w-xl px-4 sm:px-6">
        <div className="card p-8">
          <div className="mb-6">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-brand-blue-light text-brand-blue">
              <UserPlus className="h-5 w-5" />
            </span>
            <h1 className="mt-4 text-2xl font-extrabold text-navy">Join Tamil Vanigam</h1>
            <p className="mt-1 text-sm text-slate-500">
              Create your secured account to verify your email, explore chapters, and apply for membership.
            </p>
          </div>

          {createdInfo ? (
            <div className="space-y-4">
              <AlertBanner
                type="success"
                message="Account created! A verification link and 6-digit OTP code were queued in the local Email Outbox."
              />
              <div className="rounded-xl border border-amber-300 bg-brand-gold-light p-4 text-xs text-navy">
                <p className="font-bold">Local Dev Verification (SMTP/Resend not configured):</p>
                {createdInfo.otp && (
                  <p className="mt-2 font-mono text-2xl font-extrabold tracking-[0.25em]">{createdInfo.otp}</p>
                )}
                <p className="mt-2 text-slate-700">Verify immediately via link or enter the 6-digit code on the verification page.</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {createdInfo.token && (
                    <Link to={`/verify-email?token=${createdInfo.token}`} className="btn-primary text-xs">
                      <ShieldCheck className="h-3.5 w-3.5" /> Verify Email Now
                    </Link>
                  )}
                  <Link to="/verify-email" className="btn-secondary text-xs">
                    Enter 6-Digit Code
                  </Link>
                </div>
              </div>
            </div>
          ) : (
            <>
              {error && <div className="mb-4"><AlertBanner type="error" message={error} onDismiss={() => setError(null)} /></div>}
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="label-field">Full Name *</label>
                    <input required className="input-field" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
                  </div>
                  <div>
                    <label className="label-field">Phone</label>
                    <input className="input-field" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+91 98xxx xxxxx" />
                  </div>
                </div>
                <div>
                  <label className="label-field">Work Email *</label>
                  <input required type="email" className="input-field" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
                </div>
                <div>
                  <label className="label-field">Password *</label>
                  <input required minLength={8} type="password" className="input-field" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="Create a strong password" />
                  <PasswordStrength password={form.password} />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="label-field">Business Name</label>
                    <input className="input-field" value={form.business_name} onChange={(e) => setForm({ ...form, business_name: e.target.value })} />
                  </div>
                  <div>
                    <label className="label-field">Industry</label>
                    <select className="input-field" value={form.industry_id} onChange={(e) => setForm({ ...form, industry_id: e.target.value })}>
                      <option value="">Select category</option>
                      {industries.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="label-field">City</label>
                  <input className="input-field" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
                </div>
                <button type="submit" disabled={loading || (form.password.length > 0 && !pwEval.isStrong)} className="btn-primary w-full py-3">
                  {loading ? 'Creating secured account...' : 'Create Account'}
                </button>
              </form>
              <p className="mt-6 text-center text-sm text-slate-600">
                Already a member?{' '}
                <Link to="/login" className="font-semibold text-brand-blue hover:underline">Sign In</Link>
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
