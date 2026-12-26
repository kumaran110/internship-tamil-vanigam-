import React from 'react';
import { X, AlertCircle, CheckCircle2, Info } from 'lucide-react';

export const StatusBadge: React.FC<{ children: React.ReactNode; className?: string }> = ({
  children,
  className = 'bg-slate-100 text-slate-700 border-slate-200',
}) => (
  <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${className}`}>
    {children}
  </span>
);

export const SectionHeading: React.FC<{
  eyebrow?: string;
  title: string;
  subtitle?: string;
  align?: 'left' | 'center';
  inverted?: boolean;
}> = ({ eyebrow, title, subtitle, align = 'left', inverted = false }) => (
  <div className={align === 'center' ? 'mx-auto max-w-2xl text-center' : 'max-w-2xl'}>
    {eyebrow && (
      <p
        className={`mb-2.5 text-xs font-bold uppercase tracking-[0.16em] ${
          inverted ? 'text-brand-gold' : 'text-brand-blue'
        }`}
      >
        {eyebrow}
      </p>
    )}
    <h2 className={`text-3xl font-bold tracking-tight sm:text-4xl ${inverted ? 'text-white' : 'text-navy'}`}>
      {title}
    </h2>
    {subtitle && (
      <p className={`mt-3 text-base leading-relaxed ${inverted ? 'text-slate-300' : 'text-slate-600'}`}>
        {subtitle}
      </p>
    )}
  </div>
);

export const Modal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidth?: string;
  children: React.ReactNode;
}> = ({ open, onClose, title, subtitle, maxWidth = 'max-w-xl', children }) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy/60 p-4 backdrop-blur-[2px]">
      <div className={`w-full ${maxWidth} max-h-[90vh] overflow-y-auto rounded-2xl border border-surface-border bg-white shadow-2xl`}>
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-surface-border bg-white px-6 py-4">
          <div>
            <h3 className="text-lg font-bold text-navy">{title}</h3>
            {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-surface-light hover:text-navy"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
};

export const AlertBanner: React.FC<{
  type?: 'success' | 'error' | 'info' | 'warning';
  message: string;
  onDismiss?: () => void;
}> = ({ type = 'info', message, onDismiss }) => {
  const styles = {
    success: 'bg-emerald-50 border-emerald-200 text-emerald-800',
    error: 'bg-rose-50 border-rose-200 text-rose-800',
    warning: 'bg-amber-50 border-amber-200 text-amber-900',
    info: 'bg-brand-blue-light border-blue-200 text-navy',
  }[type];
  const Icon = type === 'success' ? CheckCircle2 : type === 'info' ? Info : AlertCircle;
  return (
    <div className={`flex items-start justify-between gap-3 rounded-lg border px-4 py-3 text-sm ${styles}`}>
      <div className="flex items-start gap-2.5">
        <Icon className="mt-0.5 h-4 w-4 shrink-0" />
        <span>{message}</span>
      </div>
      {onDismiss && (
        <button onClick={onDismiss} className="opacity-60 hover:opacity-100">
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
};

export const LoadingBlock: React.FC<{ label?: string }> = ({ label = 'Loading data...' }) => (
  <div className="flex flex-col items-center justify-center py-16 text-sm text-slate-500">
    <div className="mb-3 h-7 w-7 animate-spin rounded-full border-2 border-slate-200 border-t-brand-blue" />
    <span>{label}</span>
  </div>
);

export const EmptyState: React.FC<{
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ icon, title, description, action }) => (
  <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-surface-light/60 px-6 py-12 text-center">
    {icon && <div className="mb-3 text-slate-400">{icon}</div>}
    <h4 className="text-base font-semibold text-navy">{title}</h4>
    <p className="mt-1 max-w-md text-sm text-slate-500">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);
