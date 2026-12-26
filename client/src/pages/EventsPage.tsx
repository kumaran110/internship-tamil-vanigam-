import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, CheckCircle2, MapPin, Users } from 'lucide-react';
import { api } from '../lib/api';
import { useLang } from '../lib/i18n';
import { useAuth } from '../lib/auth';
import { EVENT_TYPE_LABEL, formatDateTime } from '../lib/format';
import type { EventItem } from '../types';
import { AlertBanner, LoadingBlock, Modal, StatusBadge } from '../components/ui';

export const EventsPage: React.FC = () => {
  const { user } = useAuth();
  const { t } = useLang();
  const navigate = useNavigate();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterType, setFilterType] = useState('');
  const [agendaEvent, setAgendaEvent] = useState<EventItem | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const load = async (type = filterType) => {
    setLoading(true);
    try {
      const qs = type ? `?type=${type}` : '';
      const res = await api<{ events: EventItem[] }>(`/api/events${qs}`);
      setEvents(res.events);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleRsvp = async (ev: EventItem, nextStatus: 'registered' | 'cancelled') => {
    if (!user) {
      navigate('/login');
      return;
    }
    try {
      const res = await api<{ message: string; rsvp_status: string }>(`/api/events/${ev.id}/rsvp`, {
        method: 'POST',
        body: JSON.stringify({ rsvp_status: nextStatus }),
      });
      setFeedback({ type: 'success', message: res.message });
      load();
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message });
    }
  };

  return (
    <div>
      <section className="bg-navy py-14 text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-gold">Events & Meetings</p>
          <h1 className="mt-2 text-4xl font-extrabold text-white">{t('events_title')}</h1>
          <p className="mt-3 max-w-2xl text-slate-300">
            Reserve your seat at curated networking mixers, regional conclaves, and chapter visitor open days.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
        {feedback && <AlertBanner type={feedback.type} message={feedback.message} onDismiss={() => setFeedback(null)} />}

        <div className="flex flex-wrap gap-2">
          {[
            ['', 'All Events'],
            ['visitor_day', 'Visitor Open Days'],
            ['summit', 'Summits'],
            ['workshop', 'Workshops'],
            ['networking', 'Networking Mixers'],
          ].map(([val, label]) => (
            <button
              key={val}
              onClick={() => {
                setFilterType(val);
                load(val);
              }}
              className={`rounded-full border px-4 py-1.5 text-xs font-semibold transition-colors ${
                filterType === val
                  ? 'border-navy bg-navy text-white'
                  : 'border-surface-border bg-white text-slate-600 hover:bg-surface-light'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {loading ? (
          <LoadingBlock label="Loading events..." />
        ) : (
          <div className="grid gap-6 md:grid-cols-2">
            {events.map((ev) => {
              const isReg = ev.my_rsvp === 'registered' || ev.my_rsvp === 'attended';
              return (
                <div key={ev.id} className="card flex flex-col p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <StatusBadge className="bg-brand-blue-light text-brand-blue border-blue-200">
                      {EVENT_TYPE_LABEL[ev.event_type] || ev.event_type}
                    </StatusBadge>
                    <span className="text-xs font-medium text-slate-500">
                      {ev.chapter_name || 'Global Tamil Vanigam'}
                    </span>
                  </div>
                  <h3 className="mt-3 text-xl font-bold text-navy">{ev.title}</h3>
                  <p className="mt-2 flex-1 text-sm text-slate-600">{ev.description}</p>

                  <div className="mt-4 space-y-1.5 rounded-lg bg-surface-light p-3.5 text-xs text-slate-700">
                    <p className="flex items-center gap-2"><Calendar className="h-3.5 w-3.5 text-brand-blue" /> {formatDateTime(ev.start_time)}</p>
                    <p className="flex items-center gap-2"><MapPin className="h-3.5 w-3.5 text-brand-gold-dark" /> {ev.venue}, {ev.city}</p>
                    <p className="flex items-center gap-2"><Users className="h-3.5 w-3.5 text-slate-500" /> {ev.registered_count} / {ev.capacity} seats reserved</p>
                  </div>

                  <div className="mt-5 flex flex-wrap items-center gap-2.5">
                    <button onClick={() => setAgendaEvent(ev)} className="btn-secondary text-xs">
                      View Agenda
                    </button>
                    {isReg ? (
                      <>
                        <StatusBadge className="bg-emerald-50 text-emerald-700 border-emerald-200 px-3 py-2">
                          <CheckCircle2 className="mr-1 h-3.5 w-3.5" /> Registered
                        </StatusBadge>
                        <button onClick={() => handleRsvp(ev, 'cancelled')} className="btn-ghost text-xs text-rose-600">
                          Cancel
                        </button>
                      </>
                    ) : (
                      <button onClick={() => handleRsvp(ev, 'registered')} className="btn-primary text-xs">
                        {user ? 'Register Now' : 'Sign In to Register'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <Modal open={Boolean(agendaEvent)} onClose={() => setAgendaEvent(null)} title={agendaEvent?.title || ''} subtitle={agendaEvent ? `${formatDateTime(agendaEvent.start_time)} · ${agendaEvent.venue}` : ''}>
        <div className="space-y-3">
          <p className="text-sm text-slate-600">{agendaEvent?.description}</p>
          <div className="rounded-xl border border-surface-border bg-surface-light p-4">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">Event Agenda</h4>
            <div className="mt-2 whitespace-pre-line text-sm leading-relaxed text-navy">
              {agendaEvent?.agenda || 'Detailed agenda will be shared with registered attendees.'}
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
};
