export function formatINR(value: number | null | undefined, compact = false): string {
  const num = Number(value || 0);
  if (compact) {
    if (num >= 10000000) return `₹${(num / 10000000).toFixed(2)} Cr`;
    if (num >= 100000) return `₹${(num / 100000).toFixed(1)} L`;
    if (num >= 1000) return `₹${(num / 1000).toFixed(0)}K`;
  }
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(num);
}

export function formatDate(dateStr: string | null | undefined): string {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatDateTime(dateStr: string | null | undefined): string {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getInitials(name: string | null | undefined): string {
  if (!name) return 'TV';
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');
}

export const REFERRAL_STATUS_META: Record<string, { label: string; className: string }> = {
  new: { label: 'New', className: 'bg-slate-100 text-slate-700 border-slate-200' },
  submitted: { label: 'Submitted', className: 'bg-blue-50 text-brand-blue border-blue-200' },
  accepted: { label: 'Accepted', className: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  contacted: { label: 'Contacted', className: 'bg-sky-50 text-sky-700 border-sky-200' },
  in_progress: { label: 'In Progress', className: 'bg-amber-50 text-amber-800 border-amber-200' },
  converted: { label: 'Converted', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  closed: { label: 'Closed', className: 'bg-teal-50 text-teal-800 border-teal-200' },
  rejected: { label: 'Rejected', className: 'bg-rose-50 text-rose-700 border-rose-200' },
};

export const EVENT_TYPE_LABEL: Record<string, string> = {
  chapter_meeting: 'Chapter Meeting',
  networking: 'Networking Mixer',
  workshop: 'Workshop',
  summit: 'Leadership Summit',
  visitor_day: 'Visitor Open Day',
};
