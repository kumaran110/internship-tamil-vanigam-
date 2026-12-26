import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { UserPlus } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import type { Industry } from '../types';
import { AlertBanner } from '../components/ui';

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
  const [verifyToken, setVerifyToken] = useState<string | null>(null);

  useEffect(() => {
    api<{ industries: Industry[] }>('/api/public/industries').then((r) => setIndustries(r.industries)).catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await register({
        ...form,
        industry_id: form.industry_id ? Number(form.industry_id) : undefined,
      });
      if (res.dev_verify_token) {
        setVerifyToken(res.dev_verify_token);
      } else {
        navigate('/dashboard');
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
            <p className="mt-1 text-sm text-slate-500">Create your visitor account to explore chapters, save businesses, and apply for membership.</p>
          </div>

          {verifyToken ? (
            <div className="space-y-4">
              <AlertBanner
                type="success"
                message="Account created! A verification email has been queued in the local Email Outbox."
              />
              <div className="rounded-xl border border-blue-200 bg-brand-blue-light p-4 text-xs text-navy">
                <p className="font-bold">Local Dev Verification Link:</p>
                <p className="mt-1">Verify your email right away or continue to your dashboard.</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Link to={`/verify-email?token=${verifyToken}`} className="btn-primary text-xs">
                    Verify Email Now
                  </Link>
                  <Link to="/dashboard" className="btn-secondary text-xs">
                    Go to Dashboard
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
                  <label className="label-field">Password (min 8 chars) *</label>
                  <input required minLength={8} type="password" className="input-field" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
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
                <button type="submit" disabled={loading} className="btn-primary w-full py-3">
                  {loading ? 'Creating account...' : 'Create Account'}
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
