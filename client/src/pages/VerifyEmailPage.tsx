import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { AlertBanner, LoadingBlock } from '../components/ui';

export const VerifyEmailPage: React.FC = () => {
  const [params] = useSearchParams();
  const { refreshUser } = useAuth();
  const token = params.get('token') || '';
  const [state, setState] = useState<'loading' | 'success' | 'error'>('loading');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!token) {
      setState('error');
      setMessage('Missing verification token in link.');
      return;
    }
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

  return (
    <div className="bg-surface-light py-20">
      <div className="mx-auto max-w-md px-4">
        <div className="card p-8 text-center">
          <h1 className="text-2xl font-bold text-navy">Email Verification</h1>
          <div className="mt-5">
            {state === 'loading' ? (
              <LoadingBlock label="Verifying token..." />
            ) : (
              <AlertBanner type={state} message={message} />
            )}
          </div>
          <Link to="/dashboard" className="btn-primary mt-6 w-full">
            Continue to Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
};
