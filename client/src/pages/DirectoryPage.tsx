import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Bookmark, Building2, CheckCircle2, MapPin, Search, Sparkles } from 'lucide-react';
import { api, resolveAssetUrl } from '../lib/api';
import { useLang } from '../lib/i18n';
import { useAuth } from '../lib/auth';
import { getInitials } from '../lib/format';
import type { Chapter, Industry, MemberSummary } from '../types';
import { EmptyState, LoadingBlock, StatusBadge } from '../components/ui';

export const DirectoryPage: React.FC = () => {
  const { user } = useAuth();
  const { t } = useLang();
  const [searchParams] = useSearchParams();
  const [members, setMembers] = useState<MemberSummary[]>([]);
  const [matches, setMatches] = useState<any[]>([]);
  const [industries, setIndustries] = useState<Industry[]>([]);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [loading, setLoading] = useState(true);

  const [q, setQ] = useState('');
  const [industryId, setIndustryId] = useState(searchParams.get('industry_id') || '');
  const [city, setCity] = useState('');
  const [chapterId, setChapterId] = useState('');
  const [onlyFavs, setOnlyFavs] = useState(false);

  const loadMembers = async (overrides?: { q?: string; ind?: string; c?: string; ch?: string; fav?: boolean }) => {
    setLoading(true);
    try {
      const p = new URLSearchParams();
      const qv = overrides?.q ?? q;
      const iv = overrides?.ind ?? industryId;
      const cv = overrides?.c ?? city;
      const chv = overrides?.ch ?? chapterId;
      const fv = overrides?.fav ?? onlyFavs;
      if (qv.trim()) p.set('q', qv.trim());
      if (iv) p.set('industry_id', iv);
      if (cv) p.set('city', cv);
      if (chv) p.set('chapter_id', chv);
      if (fv) p.set('favorites', '1');
      const res = await api<{ members: MemberSummary[] }>(`/api/members?${p.toString()}`);
      setMembers(res.members);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    Promise.all([
      api<{ industries: Industry[] }>('/api/public/industries'),
      api<{ chapters: Chapter[] }>('/api/chapters'),
    ]).then(([i, c]) => {
      setIndustries(i.industries);
      setChapters(c.chapters);
    });
    loadMembers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (user) {
      api<{ matches: any[] }>('/api/members/me/matches').then((r) => setMatches(r.matches)).catch(() => {});
    }
  }, [user]);

  const toggleFav = async (targetId: string) => {
    if (!user) return;
    const res = await api<{ is_favorite: boolean }>(`/api/members/${targetId}/favorite`, { method: 'POST' });
    setMembers((prev) => prev.map((m) => (m.id === targetId ? { ...m, is_favorite: res.is_favorite } : m)));
  };

  return (
    <div>
      <section className="bg-navy py-14 text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-gold">Business Directory</p>
          <h1 className="mt-2 text-4xl font-extrabold text-white">{t('directory_title')}</h1>
          <p className="mt-3 max-w-2xl text-slate-300">
            Search members by expertise, industry category, city, or chapter to spark trusted collaborations and referrals.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        {/* Filters */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadMembers();
          }}
          className="card mb-8 grid gap-3 p-4 md:grid-cols-5"
        >
          <div className="relative md:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <input
              className="input-field pl-9"
              placeholder="Search name, business, skills, services..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <select
            className="input-field"
            value={industryId}
            onChange={(e) => {
              setIndustryId(e.target.value);
              loadMembers({ ind: e.target.value });
            }}
          >
            <option value="">All Industries</option>
            {industries.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
          </select>
          <select
            className="input-field"
            value={chapterId}
            onChange={(e) => {
              setChapterId(e.target.value);
              loadMembers({ ch: e.target.value });
            }}
          >
            <option value="">All Chapters</option>
            {chapters.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <div className="flex gap-2">
            <select
              className="input-field"
              value={city}
              onChange={(e) => {
                setCity(e.target.value);
                loadMembers({ c: e.target.value });
              }}
            >
              <option value="">All Cities</option>
              {['Chennai', 'Coimbatore', 'Madurai', 'Tiruchirappalli', 'Bengaluru', 'Singapore'].map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <button type="submit" className="btn-primary shrink-0">Go</button>
          </div>
        </form>

        {user && (
          <div className="mb-8 flex items-center justify-between">
            <button
              onClick={() => {
                const next = !onlyFavs;
                setOnlyFavs(next);
                loadMembers({ fav: next });
              }}
              className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors ${
                onlyFavs ? 'border-brand-gold bg-brand-gold-light text-navy' : 'border-surface-border bg-white text-slate-600 hover:bg-surface-light'
              }`}
            >
              <Bookmark className="h-3.5 w-3.5" /> {onlyFavs ? 'Showing Saved Businesses' : 'Filter Saved Businesses'}
            </button>
            <span className="text-xs text-slate-500">{members.length} profiles matching</span>
          </div>
        )}

        {/* Smart Matches for signed-in users */}
        {user && matches.length > 0 && !onlyFavs && !q && (
          <div className="mb-10 rounded-2xl border border-blue-200 bg-brand-blue-light/50 p-6">
            <div className="flex items-center gap-2 text-sm font-bold text-navy">
              <Sparkles className="h-4 w-4 text-brand-gold-dark" /> Recommended Partners for You
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {matches.slice(0, 3).map((m) => (
                <Link key={m.id} to={`/directory/${m.id}`} className="card-hover flex items-center justify-between gap-3 p-4">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-navy">{m.full_name}</p>
                    <p className="truncate text-xs text-slate-500">{m.business_name} · {m.industry_name}</p>
                    <p className="mt-1 text-[11px] font-medium text-brand-blue">{m.match_reason}</p>
                  </div>
                  <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-bold text-emerald-700">
                    {m.match_score}%
                  </span>
                </Link>
              ))}
            </div>
          </div>
        )}

        {loading ? (
          <LoadingBlock label="Searching directory..." />
        ) : members.length === 0 ? (
          <EmptyState
            icon={<Building2 className="h-10 w-10" />}
            title="No businesses matched your filters"
            description="Try clearing your search term or switching city/industry filters."
            action={
              <button
                onClick={() => {
                  setQ('');
                  setIndustryId('');
                  setCity('');
                  setChapterId('');
                  setOnlyFavs(false);
                  loadMembers({ q: '', ind: '', c: '', ch: '', fav: false });
                }}
                className="btn-secondary text-xs"
              >
                Reset Filters
              </button>
            }
          />
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {members.map((m) => (
              <div key={m.id} className="card-hover flex flex-col p-6">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {m.avatar_url ? (
                      <img src={resolveAssetUrl(m.avatar_url)} alt={m.full_name} className="h-12 w-12 rounded-full object-cover border border-surface-border" />
                    ) : (
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-navy text-sm font-bold text-brand-gold">
                        {getInitials(m.full_name)}
                      </div>
                    )}
                    <div className="min-w-0">
                      <h3 className="flex items-center gap-1 truncate text-base font-bold text-navy">
                        <span className="truncate">{m.full_name}</span>
                        {(m.profile_completion ?? 0) >= 85 && (
                          <span title="Verified Profile" className="shrink-0 text-emerald-600">
                            <CheckCircle2 className="h-4 w-4" />
                          </span>
                        )}
                      </h3>
                      <p className="truncate text-xs text-slate-500">{m.designation || 'Member'}</p>
                    </div>
                  </div>
                  {user && user.id !== m.id && (
                    <button
                      onClick={() => toggleFav(m.id)}
                      className={`rounded-lg p-1.5 transition-colors ${
                        m.is_favorite ? 'bg-brand-gold-light text-brand-gold-dark' : 'text-slate-400 hover:bg-surface-light'
                      }`}
                      title={m.is_favorite ? 'Remove favorite' : 'Save business'}
                    >
                      <Bookmark className={`h-4 w-4 ${m.is_favorite ? 'fill-current' : ''}`} />
                    </button>
                  )}
                </div>

                <p className="mt-4 text-sm font-semibold text-navy">{m.business_name || 'Independent Business'}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {m.industry_name && <StatusBadge className="bg-brand-blue-light text-brand-blue border-blue-200">{m.industry_name}</StatusBadge>}
                  {m.chapter_name && <StatusBadge className="bg-slate-100 text-slate-700 border-slate-200">{m.chapter_name}</StatusBadge>}
                </div>
                <p className="mt-3 flex-1 text-xs leading-relaxed text-slate-600 line-clamp-3">{m.services_offered || m.bio}</p>

                <div className="mt-4 flex items-center justify-between border-t border-surface-border pt-4">
                  <span className="flex items-center gap-1 text-xs text-slate-500">
                    <MapPin className="h-3.5 w-3.5 text-brand-blue" /> {m.location_city || 'India'}
                  </span>
                  <Link to={`/directory/${m.id}`} className="text-xs font-semibold text-brand-blue hover:underline">
                    View Profile →
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
