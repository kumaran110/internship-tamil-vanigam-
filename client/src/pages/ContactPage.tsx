import React, { useState } from 'react';
import { Mail, MapPin, Phone, Send } from 'lucide-react';
import { api } from '../lib/api';
import { AlertBanner } from '../components/ui';

export const ContactPage: React.FC = () => {
  const [form, setForm] = useState({ name: '', email: '', phone: '', company: '', subject: '', message: '' });
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await api<{ message: string }>('/api/public/contact', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      setFeedback({ type: 'success', message: res.message });
      setForm({ name: '', email: '', phone: '', company: '', subject: '', message: '' });
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <section className="bg-navy py-16 text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-gold">Connect With Us</p>
          <h1 className="mt-2 text-4xl font-extrabold text-white">Contact Tamil Vanigam</h1>
          <p className="mt-3 max-w-2xl text-slate-300">
            Questions about launching a chapter, membership eligibility, or regional partnerships? Our desk responds within one business day.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-3">
          <div className="space-y-4">
            {[
              { icon: <MapPin className="h-5 w-5 text-brand-blue" />, title: 'Global Headquarters', text: 'Module 402, Guindy Business Towers, Anna Salai, Chennai 600032, Tamil Nadu, India' },
              { icon: <Mail className="h-5 w-5 text-brand-blue" />, title: 'Email Desk', text: 'desk@tamilvanigam.org' },
              { icon: <Phone className="h-5 w-5 text-brand-blue" />, title: 'Telephone', text: '+91 44 4892 7100 (Mon–Sat, 9 AM – 6 PM IST)' },
            ].map((item) => (
              <div key={item.title} className="card flex items-start gap-3.5 p-5">
                <div className="rounded-lg bg-brand-blue-light p-2.5">{item.icon}</div>
                <div>
                  <h3 className="text-sm font-bold text-navy">{item.title}</h3>
                  <p className="mt-1 text-sm text-slate-600">{item.text}</p>
                </div>
              </div>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="card space-y-4 p-7 lg:col-span-2">
            <h2 className="text-xl font-bold text-navy">Send an Inquiry</h2>
            {feedback && <AlertBanner type={feedback.type} message={feedback.message} onDismiss={() => setFeedback(null)} />}
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label-field">Full Name *</label>
                <input required className="input-field" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Your full name" />
              </div>
              <div>
                <label className="label-field">Work Email *</label>
                <input required type="email" className="input-field" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="you@company.com" />
              </div>
              <div>
                <label className="label-field">Phone</label>
                <input className="input-field" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+91 98xxx xxxxx" />
              </div>
              <div>
                <label className="label-field">Company</label>
                <input className="input-field" value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} placeholder="Your organization" />
              </div>
            </div>
            <div>
              <label className="label-field">Subject *</label>
              <input required className="input-field" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} placeholder="Chapter visit, membership, or partnership" />
            </div>
            <div>
              <label className="label-field">Message *</label>
              <textarea required rows={4} className="input-field" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} placeholder="Tell us how we can support your business..." />
            </div>
            <button type="submit" disabled={submitting} className="btn-primary">
              <Send className="h-4 w-4" /> {submitting ? 'Sending...' : 'Submit Inquiry'}
            </button>
          </form>
        </div>
      </section>
    </div>
  );
};
