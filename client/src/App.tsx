import React, { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './lib/auth';
import { LanguageProvider } from './lib/i18n';
import { prewarmServer } from './lib/api';
import { Layout } from './components/Layout';
import { LoadingBlock } from './components/ui';

// Eager load HomePage for fastest First Contentful Paint
import { HomePage } from './pages/HomePage';

// Lazy-load secondary & heavy dashboard/chart/map routes to keep initial bundle tiny
const AboutPage = lazy(() => import('./pages/AboutPage').then((m) => ({ default: m.AboutPage })));
const HowItWorksPage = lazy(() => import('./pages/HowItWorksPage').then((m) => ({ default: m.HowItWorksPage })));
const ChaptersPage = lazy(() => import('./pages/ChaptersPage').then((m) => ({ default: m.ChaptersPage })));
const ChapterDetailPage = lazy(() => import('./pages/ChapterDetailPage').then((m) => ({ default: m.ChapterDetailPage })));
const DirectoryPage = lazy(() => import('./pages/DirectoryPage').then((m) => ({ default: m.DirectoryPage })));
const MemberProfilePage = lazy(() => import('./pages/MemberProfilePage').then((m) => ({ default: m.MemberProfilePage })));
const MembershipPage = lazy(() => import('./pages/MembershipPage').then((m) => ({ default: m.MembershipPage })));
const EventsPage = lazy(() => import('./pages/EventsPage').then((m) => ({ default: m.EventsPage })));
const SuccessStoriesPage = lazy(() => import('./pages/SuccessStoriesPage').then((m) => ({ default: m.SuccessStoriesPage })));
const ContactPage = lazy(() => import('./pages/ContactPage').then((m) => ({ default: m.ContactPage })));
const LoginPage = lazy(() => import('./pages/LoginPage').then((m) => ({ default: m.LoginPage })));
const RegisterPage = lazy(() => import('./pages/RegisterPage').then((m) => ({ default: m.RegisterPage })));
const VerifyEmailPage = lazy(() => import('./pages/VerifyEmailPage').then((m) => ({ default: m.VerifyEmailPage })));
const ForgotPasswordPage = lazy(() => import('./pages/ForgotPasswordPage').then((m) => ({ default: m.ForgotPasswordPage })));
const ResetPasswordPage = lazy(() => import('./pages/ResetPasswordPage').then((m) => ({ default: m.ResetPasswordPage })));
const MemberDashboardPage = lazy(() => import('./pages/MemberDashboardPage').then((m) => ({ default: m.MemberDashboardPage })));
const AdminDashboardPage = lazy(() => import('./pages/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage })));

const ProtectedRoute: React.FC<{ children: React.ReactNode; adminOnly?: boolean }> = ({
  children,
  adminOnly = false,
}) => {
  const { user, loading } = useAuth();
  if (loading) return <LoadingBlock label="Checking session..." />;
  if (!user) return <Navigate to="/login" replace />;
  if (adminOnly && !['super_admin', 'regional_admin'].includes(user.role)) {
    return <Navigate to="/dashboard" replace />;
  }
  return <>{children}</>;
};

export function App() {
  useEffect(() => {
    prewarmServer();
  }, []);

  return (
    <LanguageProvider>
      <AuthProvider>
        <BrowserRouter>
          <Layout>
            <Suspense fallback={<LoadingBlock label="Loading page..." />}>
              <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/about" element={<AboutPage />} />
                <Route path="/how-it-works" element={<HowItWorksPage />} />
                <Route path="/chapters" element={<ChaptersPage />} />
                <Route path="/chapters/:id" element={<ChapterDetailPage />} />
                <Route path="/directory" element={<DirectoryPage />} />
                <Route path="/directory/:id" element={<MemberProfilePage />} />
                <Route path="/membership" element={<MembershipPage />} />
                <Route path="/events" element={<EventsPage />} />
                <Route path="/success-stories" element={<SuccessStoriesPage />} />
                <Route path="/contact" element={<ContactPage />} />

                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route path="/verify-email" element={<VerifyEmailPage />} />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                <Route path="/reset-password" element={<ResetPasswordPage />} />

                <Route
                  path="/dashboard"
                  element={
                    <ProtectedRoute>
                      <MemberDashboardPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin"
                  element={
                    <ProtectedRoute adminOnly>
                      <AdminDashboardPage />
                    </ProtectedRoute>
                  }
                />

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </Layout>
        </BrowserRouter>
      </AuthProvider>
    </LanguageProvider>
  );
}

export default App;
