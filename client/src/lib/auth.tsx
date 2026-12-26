import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { api, setStoredToken } from './api';
import type { AuthUser } from '../types';

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  unreadNotifications: number;
  login: (email: string, password: string) => Promise<AuthUser>;
  register: (payload: {
    full_name: string;
    email: string;
    password: string;
    phone?: string;
    business_name?: string;
    industry_id?: number;
    city?: string;
  }) => Promise<{ user: AuthUser; dev_verify_token?: string }>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  refreshNotificationsCount: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [unreadNotifications, setUnreadNotifications] = useState(0);

  const refreshNotificationsCount = useCallback(async () => {
    try {
      const res = await api<{ unread_count: number }>('/api/notifications');
      setUnreadNotifications(res.unread_count || 0);
    } catch {
      setUnreadNotifications(0);
    }
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const res = await api<{ user: AuthUser }>('/api/auth/me');
      setUser(res.user);
      refreshNotificationsCount();
    } catch {
      setUser(null);
      setUnreadNotifications(0);
    } finally {
      setLoading(false);
    }
  }, [refreshNotificationsCount]);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = async (email: string, password: string): Promise<AuthUser> => {
    const res = await api<{ token: string; user: AuthUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    if (res.token) setStoredToken(res.token);
    setUser(res.user);
    await refreshNotificationsCount();
    return res.user;
  };

  const register = async (payload: {
    full_name: string;
    email: string;
    password: string;
    phone?: string;
    business_name?: string;
    industry_id?: number;
    city?: string;
  }) => {
    const res = await api<{ token: string; user: AuthUser; dev_verify_token?: string }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (res.token) setStoredToken(res.token);
    setUser(res.user);
    await refreshNotificationsCount();
    return { user: res.user, dev_verify_token: res.dev_verify_token };
  };

  const logout = async () => {
    try {
      await api('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    setStoredToken(null);
    setUser(null);
    setUnreadNotifications(0);
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, unreadNotifications, login, register, logout, refreshUser, refreshNotificationsCount }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
