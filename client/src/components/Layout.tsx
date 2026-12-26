import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Bell, ChevronDown, LayoutDashboard, LogOut, Menu, ShieldCheck, X } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { useAuth } from '../lib/auth';
import { getInitials } from '../lib/format';

const NAV_LINKS = [
  { label: 'How It Works', to: '/how-it-works' },
  { label: 'Find a Chapter', to: '/chapters' },
  { label: 'Directory', to: '/directory' },
  { label: 'Membership', to: '/membership' },
  { label: 'Events', to: '/events' },
  { label: 'Stories', to: '/success-stories' },
];

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, unreadNotifications, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = useNavigate();

  const isAdmin = user && ['super_admin', 'regional_admin'].includes(user.role);

  const handleLogout = async () => {
    await logout();
    setMenuOpen(false);
    navigate('/');
  };

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <header className="sticky top-0 z-40 border-b border-surface-border/90 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" className="shrink-0" onClick={() => setMobileOpen(false)}>
            <BrandLogo />
          </Link>

          <nav className="hidden items-center gap-1 lg:flex">
            {NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                    isActive ? 'bg-brand-blue-light text-brand-blue' : 'text-charcoal hover:bg-surface-light hover:text-navy'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="hidden items-center gap-2.5 lg:flex">
            {user ? (
              <>
                <Link
                  to="/dashboard?tab=notifications"
                  className="relative rounded-lg p-2 text-slate-600 transition-colors hover:bg-surface-light hover:text-navy"
                  title="Notifications"
                >
                  <Bell className="h-5 w-5" />
                  {unreadNotifications > 0 && (
                    <span className="absolute right-1 top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-brand-gold px-1 text-[10px] font-bold text-navy">
                      {unreadNotifications > 9 ? '9+' : unreadNotifications}
                    </span>
                  )}
                </Link>
                <div className="relative">
                  <button
                    onClick={() => setMenuOpen((o) => !o)}
                    className="flex items-center gap-2 rounded-lg border border-surface-border bg-white px-2.5 py-1.5 text-sm font-medium text-navy transition-colors hover:bg-surface-light"
                  >
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-navy text-xs font-bold text-brand-gold">
                      {getInitials(user.full_name)}
                    </span>
                    <span className="max-w-[120px] truncate">{user.full_name.split(' ')[0]}</span>
                    <ChevronDown className="h-4 w-4 text-slate-400" />
                  </button>
                  {menuOpen && (
                    <div
                      className="absolute right-0 mt-2 w-56 rounded-xl border border-surface-border bg-white p-1.5 shadow-elevated"
                      onMouseLeave={() => setMenuOpen(false)}
                    >
                      <div className="border-b border-surface-border px-3 py-2">
                        <p className="truncate text-sm font-semibold text-navy">{user.full_name}</p>
                        <p className="truncate text-xs text-slate-500">{user.role_label}</p>
                      </div>
                      <Link
                        to="/dashboard"
                        onClick={() => setMenuOpen(false)}
                        className="mt-1 flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-charcoal hover:bg-surface-light hover:text-navy"
                      >
                        <LayoutDashboard className="h-4 w-4 text-brand-blue" /> Member Dashboard
                      </Link>
                      {isAdmin && (
                        <Link
                          to="/admin"
                          onClick={() => setMenuOpen(false)}
                          className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-charcoal hover:bg-surface-light hover:text-navy"
                        >
                          <ShieldCheck className="h-4 w-4 text-brand-gold-dark" /> Admin Console
                        </Link>
                      )}
                      <button
                        onClick={handleLogout}
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-rose-700 hover:bg-rose-50"
                      >
                        <LogOut className="h-4 w-4" /> Sign Out
                      </button>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <>
                <Link to="/login" className="btn-ghost">
                  Sign In
                </Link>
                <Link to="/register" className="btn-primary">
                  Join the Network
                </Link>
              </>
            )}
          </div>

          <button
            className="rounded-lg p-2 text-navy hover:bg-surface-light lg:hidden"
            onClick={() => setMobileOpen((o) => !o)}
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>

        {mobileOpen && (
          <div className="border-t border-surface-border bg-white px-4 py-4 lg:hidden">
            <nav className="flex flex-col gap-1">
              {[...NAV_LINKS, { label: 'About Us', to: '/about' }, { label: 'Contact', to: '/contact' }].map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `rounded-lg px-3 py-2.5 text-sm font-medium ${
                      isActive ? 'bg-brand-blue-light text-brand-blue' : 'text-charcoal hover:bg-surface-light'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>
            <div className="mt-4 flex flex-col gap-2 border-t border-surface-border pt-4">
              {user ? (
                <>
                  <Link to="/dashboard" onClick={() => setMobileOpen(false)} className="btn-primary w-full">
                    Member Dashboard
                  </Link>
                  {isAdmin && (
                    <Link to="/admin" onClick={() => setMobileOpen(false)} className="btn-navy w-full">
                      Admin Console
                    </Link>
                  )}
                  <button onClick={handleLogout} className="btn-secondary w-full text-rose-700">
                    Sign Out
                  </button>
                </>
              ) : (
                <>
                  <Link to="/login" onClick={() => setMobileOpen(false)} className="btn-secondary w-full">
                    Sign In
                  </Link>
                  <Link to="/register" onClick={() => setMobileOpen(false)} className="btn-primary w-full">
                    Join the Network
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      {user && !user.email_verified && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-center text-xs text-amber-900">
          <span className="font-semibold">Action required:</span> Verify your email ({user.email}) to unlock referrals, connections, and messaging.{' '}
          <Link to="/verify-email" className="font-bold text-brand-blue underline hover:text-navy">
            Verify Now →
          </Link>
        </div>
      )}
      <main className="flex-1">{children}</main>

      <footer className="bg-navy text-slate-300">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-5">
            <div className="lg:col-span-2">
              <BrandLogo inverted />
              <p className="mt-4 max-w-sm text-sm leading-relaxed text-slate-400">
                An enterprise business networking and referral ecosystem built to connect trusted founders,
                executives, and category leaders across Tamil Nadu and global Tamil business hubs.
              </p>
              <p className="mt-4 text-xs text-slate-500">
                Module 402, Guindy Business Towers, Anna Salai, Chennai 600032
              </p>
            </div>
            <div>
              <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-white">Platform</h4>
              <ul className="space-y-2 text-sm">
                <li><Link to="/about" className="hover:text-brand-gold">About Us</Link></li>
                <li><Link to="/how-it-works" className="hover:text-brand-gold">How It Works</Link></li>
                <li><Link to="/chapters" className="hover:text-brand-gold">Find a Chapter</Link></li>
                <li><Link to="/directory" className="hover:text-brand-gold">Business Directory</Link></li>
              </ul>
            </div>
            <div>
              <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-white">Growth</h4>
              <ul className="space-y-2 text-sm">
                <li><Link to="/membership" className="hover:text-brand-gold">Membership Plans</Link></li>
                <li><Link to="/events" className="hover:text-brand-gold">Events & Meetings</Link></li>
                <li><Link to="/success-stories" className="hover:text-brand-gold">Success Stories</Link></li>
                <li><Link to="/contact" className="hover:text-brand-gold">Contact Us</Link></li>
              </ul>
            </div>
            <div>
              <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-white">Member Access</h4>
              <ul className="space-y-2 text-sm">
                <li><Link to="/login" className="hover:text-brand-gold">Member Login</Link></li>
                <li><Link to="/register" className="hover:text-brand-gold">Create Account</Link></li>
                <li><Link to="/dashboard" className="hover:text-brand-gold">Member Dashboard</Link></li>
                <li><Link to="/admin" className="hover:text-brand-gold">Admin Portal</Link></li>
              </ul>
            </div>
          </div>
          <div className="mt-12 flex flex-col items-center justify-between gap-3 border-t border-white/10 pt-6 text-xs text-slate-400 sm:flex-row">
            <p>© {new Date().getFullYear()} Tamil Vanigam. Original business networking platform.</p>
            <p>Demo metrics displayed reflect live seeded database records.</p>
          </div>
        </div>
      </footer>
    </div>
  );
};
