import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, MapPin, Search, ShieldCheck, Users } from 'lucide-react';
import { apiCached } from '../lib/api';
import { useLang } from '../lib/i18n';
import { formatINR } from '../lib/format';
import type { Chapter } from '../types';
import { ChapterMap } from '../components/ChapterMap';
import { LoadingBlock, StatusBadge } from '../components/ui';

export const ChaptersPage: React.FC = () => {
  const { t } = useLang();
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [day, setDay] = useState('');
  const [region, setRegion] = useState('');
  const [selected, setSelected] = useState<Chapter | null>(null);

  const load = async (query = q, d = day, r = region) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (query.trim()) params.set('q', query.trim());
      if (d) params.set('day', d);
      if (r) params.set('region', r);
      const res = await apiCached<{ chapters: Chapter[] }>(`/api/chapters?${params.toString()}`, (d) => setChapters(d.chapters));
      setChapters(res.chapters);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div>
      <section className="bg-navy py-14 text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-gold">Find a Chapter</p>
          <h1 className="mt-2 text-4xl font-extrabold text-white">{t('chapters_title')}</h1>
          <p className="mt-3 max-w-2xl text-slate-300">
            Browse local and global hybrid chapters on the map, inspect open industry seats, and request a visitor pass.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        {/* Search & Filters */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            load();
          }}
          className="card mb-8 grid gap-3 p-4 md:grid-cols-4"
        >
          <div className="relative md:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <input
              className="input-field pl-9"
              placeholder="Search chapter name, city, or code..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <select
            className="input-field"
            value={day}
            onChange={(e) => {
              setDay(e.target.value);
              load(q, e.target.value, region);
            }}
          >
            <option value="">All Meeting Days</option>
            {['Tuesday', 'Wednesday', 'Thursday', 'Friday'].map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
          <div className="flex gap-2">
            <select
              className="input-field"
              value={region}
              onChange={(e) => {
                setRegion(e.target.value);
                load(q, day, e.target.value);
              }}
            >
              <option value="">All Regions</option>
              <option value="Tamil Nadu North">TN North</option>
              <option value="Tamil Nadu West">TN West</option>
              <option value="Tamil Nadu South">TN South</option>
              <option value="Tamil Nadu Central">TN Central</option>
              <option value="Karnataka">Karnataka</option>
              <option value="Global Diaspora">Global Diaspora</option>
            </select>
            <button type="submit" className="btn-primary shrink-0">Filter</button>
          </div>
        </form>

        {/* Interactive Map */}
        <div className="mb-10">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">
              Interactive Chapter Map ({chapters.length})
            </h2>
            <span className="text-xs text-slate-400">Powered by OpenStreetMap</span>
          </div>
          <ChapterMap
            chapters={chapters}
            selectedId={selected?.id}
            onSelect={(ch) => setSelected(ch)}
            height="380px"
          />
        </div>

        {/* Chapters Grid */}
        {loading ? (
          <LoadingBlock label="Loading chapters..." />
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {chapters.map((ch) => (
              <div
                key={ch.id}
                onMouseEnter={() => setSelected(ch)}
                className={`card-hover flex flex-col p-6 ${selected?.id === ch.id ? 'border-brand-blue ring-1 ring-brand-blue/30' : ''}`}
              >
                <div className="flex items-center justify-between">
                  <StatusBadge className="bg-navy-50 text-navy border-navy-100">{ch.code}</StatusBadge>
                  <StatusBadge className="bg-emerald-50 text-emerald-700 border-emerald-200">{ch.meeting_format}</StatusBadge>
                </div>
                <h3 className="mt-3 text-xl font-bold text-navy">{ch.name}</h3>
                <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-500">
                  <MapPin className="h-4 w-4 text-brand-blue shrink-0" /> {ch.city}, {ch.country}
                </p>
                <p className="mt-1.5 flex items-center gap-1.5 text-xs text-slate-600">
                  <CalendarDays className="h-3.5 w-3.5 text-brand-gold-dark shrink-0" /> {ch.meeting_day} · {ch.meeting_time}
                </p>
                <p className="mt-3 flex-1 text-sm text-slate-600 line-clamp-2">{ch.description}</p>

                <div className="mt-4 grid grid-cols-3 gap-2 rounded-lg bg-surface-light p-3 text-center">
                  <div>
                    <p className="text-base font-bold text-navy tabular-nums">{ch.member_count}</p>
                    <p className="text-[10px] font-semibold uppercase text-slate-500">Members</p>
                  </div>
                  <div>
                    <p className="text-base font-bold text-brand-blue tabular-nums">{ch.open_categories_count ?? 0}</p>
                    <p className="text-[10px] font-semibold uppercase text-slate-500">Open Seats</p>
                  </div>
                  <div>
                    <p className="text-base font-bold text-emerald-700 tabular-nums">{formatINR(ch.business_generated || 0, true)}</p>
                    <p className="text-[10px] font-semibold uppercase text-slate-500">Closed</p>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between pt-3 border-t border-surface-border">
                  <span className="flex items-center gap-1 text-xs text-slate-500">
                    <ShieldCheck className="h-3.5 w-3.5 text-brand-blue" />
                    {ch.enforce_exclusivity ? 'Exclusive seats' : 'Open categories'}
                  </span>
                  <Link to={`/chapters/${ch.id}`} className="btn-primary px-4 py-2 text-xs">
                    <Users className="h-3.5 w-3.5" /> View Chapter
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
