import React from 'react';

export const BrandLogo: React.FC<{ inverted?: boolean; compact?: boolean }> = ({ inverted = false, compact = false }) => (
  <span className="inline-flex items-center gap-2.5 select-none">
    <svg
      width="34"
      height="34"
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0"
      aria-hidden="true"
    >
      <rect
        width="40"
        height="40"
        rx="10"
        fill={inverted ? '#1D3356' : '#101D35'}
      />
      <path
        d="M11 14H29M20 14V29"
        stroke="#FFFFFF"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M14 21L20 29L26 21"
        stroke="#D9A441"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="20" cy="14" r="2.2" fill="#D9A441" />
    </svg>
    {!compact && (
      <span className="flex flex-col leading-none">
        <span className={`text-[16px] font-extrabold tracking-tight ${inverted ? 'text-white' : 'text-navy'}`}>
          TAMIL <span className="text-brand-gold">VANIGAM</span>
        </span>
        <span className={`mt-0.5 text-[10px] font-medium uppercase tracking-[0.14em] ${inverted ? 'text-slate-300' : 'text-slate-500'}`}>
          Business Network
        </span>
      </span>
    )}
  </span>
);
