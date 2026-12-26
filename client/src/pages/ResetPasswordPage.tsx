import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../lib/api';
import { useLang } from '../lib/i18n';
import { AlertBanner } from '../components/ui';
import { PasswordStrength, evaluatePassword } from '../components/PasswordStrength';

export const ResetPasswordPage: React.FC = () => {
  const [params] = useSearchParams();
  const { t } = useLang();
  const token = params.get('token') || '';
  const [password, setPassword] = useState('');
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const pwEval = evaluatePassword(password);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pwEval.isStrong) {
      setError('Password must meet all security requirements.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await api('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ token, password }),
      });
      setDone(true);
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
          <h1 className="text-2xl font-bold text-navy">{t('reset_title')}</h1>
          <div className="mt-4">
            {error && <AlertBanner type="error" message={error} />}
            {done && (
              <div className="space-y-4">
                <AlertBanner type="success" message="Your password has been updated. All previous device sessions were revoked." />
                <Link to="/login" className="btn-primary w-full">{t('nav_signin')}</Link>
              </div>
            )}
          </div>
          {!done && (
            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              <div>
                <label className="label-field">{t('reset_new_pw')}</label>
                <input required minLength={8} type="password" className="input-field" value={password} onChange={(e) => setPassword(e.target.value)} />
                <PasswordStrength password={password} />
              </div>
              <button type="submit" disabled={loading || !token || !pwEval.isStrong} className="btn-primary w-full">
                {loading ? t('loading') : t('reset_btn')}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
