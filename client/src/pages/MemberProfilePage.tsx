import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Bookmark, CheckCircle2, Globe, Handshake, Linkedin, Lock, Mail, MapPin, MessageSquare, Phone, Send, UserPlus } from 'lucide-react';
import { api, resolveAssetUrl } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useLang } from '../lib/i18n';
import { getInitials } from '../lib/format';
import type { MemberSummary } from '../types';
import { AlertBanner, LoadingBlock, Modal, StatusBadge } from '../components/ui';

export const MemberProfilePage: React.FC = () => {
  const { id } = useParams();
  const { user } = useAuth();
  const { t, tIndustry, tRole, tStatus } = useLang();
  const navigate = useNavigate();
  const [member, setMember] = useState<MemberSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const [connModal, setConnModal] = useState(false);
  const [connType, setConnType] = useState<'network' | 'collaboration' | 'partnership'>('network');
  const [connMsg, setConnMsg] = useState('');
  const [shareContact, setShareContact] = useState(true);

  const [msgModal, setMsgModal] = useState(false);
  const [msgBody, setMsgBody] = useState('');

  useEffect(() => {
    setLoading(true);
    api<{ member: MemberSummary }>(`/api/members/${id}`)
      .then((res) => setMember(res.member))
      .finally(() => setLoading(false));
  }, [id]);

  const handleToggleFav = async () => {
    if (!user) return navigate('/login');
    if (!member) return;
    const res = await api<{ is_favorite: boolean; message: string }>(`/api/members/${member.id}/favorite`, { method: 'POST' });
    setMember({ ...member, is_favorite: res.is_favorite });
    setFeedback({ type: 'success', message: res.message });
  };

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return navigate('/login');
    try {
      const res = await api<{ message: string }>('/api/connections', {
        method: 'POST',
        body: JSON.stringify({ recipient_id: member!.id, connection_type: connType, message: connMsg, share_contact: shareContact }),
      });
      setMember({ ...member!, connection_status: 'pending' });
      setFeedback({ type: 'success', message: res.message });
      setConnModal(false);
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message });
    }
  };

  const handleMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return navigate('/login');
    try {
      await api('/api/connections/messages', {
        method: 'POST',
        body: JSON.stringify({ recipient_id: member!.id, subject: `Intro from ${user.full_name}`, body: msgBody }),
      });
      setFeedback({ type: 'success', message: 'Direct message delivered.' });
      setMsgBody('');
      setMsgModal(false);
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message });
    }
  };

  if (loading) return <LoadingBlock label="Loading member profile..." />;
  if (!member) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center">
        <h1 className="text-2xl font-bold text-navy">Profile not found</h1>
        <Link to="/directory" className="btn-primary mt-4">Back to Directory</Link>
      </div>
    );
  }

  return (
    <div className="bg-surface-light py-10">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 space-y-6">
        <Link to="/directory" className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-navy">
          <ArrowLeft className="h-3.5 w-3.5" /> {t('prof_back')}
        </Link>

        {feedback && <AlertBanner type={feedback.type} message={feedback.message} onDismiss={() => setFeedback(null)} />}

        <div className="card overflow-hidden">
          <div className="h-28 bg-gradient-to-r from-navy via-navy-600 to-brand-blue" />
          <div className="px-6 pb-6 sm:px-8">
            <div className="-mt-12 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div className="flex items-end gap-4">
                {member.avatar_url ? (
                  <img src={resolveAssetUrl(member.avatar_url)} alt={member.full_name} className="h-24 w-24 rounded-2xl border-4 border-white bg-white object-cover shadow-md" />
                ) : (
                  <div className="flex h-24 w-24 items-center justify-center rounded-2xl border-4 border-white bg-navy text-2xl font-extrabold text-brand-gold shadow-md">
                    {getInitials(member.full_name)}
                  </div>
                )}
                <div className="pb-1">
                  <h1 className="flex items-center gap-2 text-2xl font-extrabold text-navy">
                    {member.full_name}
                    {(member.profile_completion ?? 0) >= 85 && (
                      <StatusBadge className="bg-emerald-50 text-emerald-700 border-emerald-200 text-[11px]">
                        <CheckCircle2 className="mr-1 h-3 w-3" /> {t('verified_profile')}
                      </StatusBadge>
                    )}
                  </h1>
                  <p className="text-sm text-slate-600">{member.designation} · <span className="font-semibold text-navy">{member.business_name}</span></p>
                </div>
              </div>
              {user?.id !== member.id && (
                <div className="flex flex-wrap gap-2">
                  <button onClick={handleToggleFav} className="btn-secondary px-3 py-2 text-xs">
                    <Bookmark className={`h-4 w-4 ${member.is_favorite ? 'fill-brand-gold text-brand-gold-dark' : ''}`} />
                    {member.is_favorite ? t('saved') : t('save')}
                  </button>
                  <button onClick={() => (user ? setMsgModal(true) : navigate('/login'))} className="btn-secondary px-3 py-2 text-xs">
                    <MessageSquare className="h-4 w-4" /> {t('prof_message')}
                  </button>
                  {member.connection_status ? (
                    <StatusBadge className="bg-emerald-50 text-emerald-700 border-emerald-200 px-3 py-2">
                      {tStatus(member.connection_status)}
                    </StatusBadge>
                  ) : (
                    <button onClick={() => (user ? setConnModal(true) : navigate('/login'))} className="btn-primary px-4 py-2 text-xs">
                      <UserPlus className="h-4 w-4" /> {t('prof_connect')}
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-2.5 text-xs">
              {member.industry_name && <StatusBadge className="bg-brand-blue-light text-brand-blue border-blue-200">{tIndustry(member.industry_name)}</StatusBadge>}
              {member.chapter_name && (
                <Link to={`/chapters/${member.chapter_id}`}>
                  <StatusBadge className="bg-navy-50 text-navy border-navy-100">{member.chapter_name} ({tRole(member.chapter_role)})</StatusBadge>
                </Link>
              )}
              <span className="flex items-center gap-1 text-slate-500">
                <MapPin className="h-3.5 w-3.5 text-brand-blue" /> {member.location_city}, {member.country}
              </span>
            </div>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2 space-y-6">
            <div className="card p-6">
              <h2 className="text-base font-bold text-navy">{t('prof_about')}</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{member.bio || '—'}</p>

              <h3 className="mt-6 text-sm font-bold text-navy">{t('prof_services')}</h3>
              <p className="mt-1.5 text-sm text-slate-600">{member.services_offered || '—'}</p>

              {member.skills && (
                <>
                  <h3 className="mt-6 text-sm font-bold text-navy">{t('prof_skills')}</h3>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {member.skills.split(',').map((s) => s.trim()).filter(Boolean).map((skill) => (
                      <span key={skill} className="rounded-lg bg-surface-light px-3 py-1 text-xs font-medium text-charcoal">
                        {skill}
                      </span>
                    ))}
                  </div>
                </>
              )}
            </div>

            <div className="card p-6">
              <h2 className="text-base font-bold text-navy">{t('prof_asks')}</h2>
              <p className="mt-2 text-sm text-slate-600">{member.business_requirements || '—'}</p>
              {member.networking_interests && (
                <p className="mt-3 text-xs text-slate-500">
                  <strong className="text-navy">{t('prof_interests')}:</strong> {member.networking_interests}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-6">
            <div className="card p-6">
              <h3 className="text-sm font-bold text-navy">{t('prof_track')}</h3>
              <div className="mt-4 grid grid-cols-2 gap-3 text-center">
                <div className="rounded-lg bg-surface-light p-3">
                  <p className="text-xl font-extrabold text-navy tabular-nums">{member.referrals_given ?? 0}</p>
                  <p className="text-[10px] font-semibold uppercase text-slate-500">{t('prof_given')}</p>
                </div>
                <div className="rounded-lg bg-surface-light p-3">
                  <p className="text-xl font-extrabold text-emerald-700 tabular-nums">{member.referrals_converted ?? 0}</p>
                  <p className="text-[10px] font-semibold uppercase text-slate-500">{t('prof_converted')}</p>
                </div>
              </div>
              {user && user.id !== member.id && ['member', 'chapter_leader', 'regional_admin', 'super_admin'].includes(user.role) && (
                <Link to={`/dashboard?tab=referrals&to=${member.id}`} className="btn-gold mt-4 w-full text-xs">
                  <Handshake className="h-4 w-4" /> {t('prof_send_ref')}
                </Link>
              )}
            </div>

            <div className="card p-6">
              <h3 className="text-sm font-bold text-navy">{t('prof_contact_links')}</h3>
              {member.can_view_contact ? (
                <div className="mt-3 space-y-2.5 text-sm text-slate-700">
                  {member.contact_email && (
                    <p className="flex items-center gap-2"><Mail className="h-4 w-4 text-brand-blue" /> {member.contact_email}</p>
                  )}
                  {member.contact_phone && (
                    <p className="flex items-center gap-2"><Phone className="h-4 w-4 text-brand-blue" /> {member.contact_phone}</p>
                  )}
                </div>
              ) : (
                <div className="mt-3 flex items-start gap-2 rounded-lg bg-surface-light p-3 text-xs text-slate-600">
                  <Lock className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                  <span>{t('prof_locked_contact')}</span>
                </div>
              )}
              <div className="mt-4 flex flex-col gap-2">
                {member.website && /^https?:\/\//i.test(member.website) && (
                  <a href={member.website} target="_blank" rel="noopener noreferrer" className="btn-secondary justify-start text-xs">
                    <Globe className="h-4 w-4 text-brand-blue" /> {t('prof_visit_web')}
                  </a>
                )}
                {member.linkedin_url && /^https?:\/\//i.test(member.linkedin_url) && (
                  <a href={member.linkedin_url} target="_blank" rel="noopener noreferrer" className="btn-secondary justify-start text-xs">
                    <Linkedin className="h-4 w-4 text-brand-blue" /> {t('linkedin')}
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      <Modal open={connModal} onClose={() => setConnModal(false)} title={`Connect with ${member.full_name}`}>
        <form onSubmit={handleConnect} className="space-y-4">
          <div>
            <label className="label-field">Request Type</label>
            <select className="input-field" value={connType} onChange={(e) => setConnType(e.target.value as any)}>
              <option value="network">Network Connection</option>
              <option value="collaboration">Business Collaboration</option>
              <option value="partnership">Strategic Partnership</option>
            </select>
          </div>
          <div>
            <label className="label-field">Introduction Note</label>
            <textarea rows={3} className="input-field" value={connMsg} onChange={(e) => setConnMsg(e.target.value)} placeholder="Briefly share why you would like to connect." />
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-700">
            <input type="checkbox" checked={shareContact} onChange={(e) => setShareContact(e.target.checked)} className="rounded" />
            Consent to share my contact details once accepted
          </label>
          <button type="submit" className="btn-primary w-full">{t('prof_send_req')}</button>
        </form>
      </Modal>

      <Modal open={msgModal} onClose={() => setMsgModal(false)} title={`Message ${member.full_name}`}>
        <form onSubmit={handleMessage} className="space-y-4">
          <textarea required rows={4} className="input-field" value={msgBody} onChange={(e) => setMsgBody(e.target.value)} placeholder="Write your message..." />
          <button type="submit" className="btn-primary w-full"><Send className="h-4 w-4" /> {t('prof_send_msg')}</button>
        </form>
      </Modal>
    </div>
  );
};
