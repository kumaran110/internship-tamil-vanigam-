import React from 'react';
import { useLang } from '../lib/i18n';

/**
 * Original Tamil Vanigam brand mark featuring authentic Tamil script ("தவ" monogram
 * and "தமிழ் வணிகம்" wordmark) in Deep Navy (#101D35) and Premium Gold (#D9A441).
 */
export const BrandLogo: React.FC<{ inverted?: boolean; compact?: boolean }> = ({
  inverted = false,
  compact = false,
}) => {
  const { lang } = useLang();

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <svg
        width="40"
        height="40"
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0 drop-shadow-sm"
        aria-label="தமிழ் வணிகம்"
      >
        <defs>
          <linearGradient id={inverted ? 'tvGoldInv' : 'tvGoldLight'} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#E6BC63" />
            <stop offset="100%" stopColor="#C9922F" />
          </linearGradient>
        </defs>
        <rect width="64" height="64" rx="14" fill={inverted ? '#1A2D4F' : '#101D35'} />
        <rect
          x="3.5"
          y="3.5"
          width="57"
          height="57"
          rx="11"
          fill="none"
          stroke={`url(#${inverted ? 'tvGoldInv' : 'tvGoldLight'})`}
          strokeWidth="2.2"
          strokeOpacity="0.9"
        />
        {/* Subtle top crown dot */}
        <circle cx="32" cy="12" r="2.2" fill="#D9A441" />
        {/* Authentic Tamil monogram: த (Tamil) + வ (Vanigam) */}
        <text
          x="32"
          y="40"
          textAnchor="middle"
          fontFamily="'Noto Sans Tamil', 'Nirmala UI', 'Latha', sans-serif"
          fontSize="22"
          fontWeight="800"
          letterSpacing="-0.5"
        >
          <tspan fill="#FFFFFF">த</tspan>
          <tspan fill="#D9A441">வ</tspan>
        </text>
        {/* Elegant gold base bar */}
        <path
          d="M17 50 H47"
          stroke={`url(#${inverted ? 'tvGoldInv' : 'tvGoldLight'})`}
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </svg>

      {!compact && (
        <span className="flex flex-col leading-none">
          <span
            className={`text-[16px] font-extrabold tracking-tight ${inverted ? 'text-white' : 'text-navy'}`}
            style={{ fontFamily: "'Noto Sans Tamil', 'Plus Jakarta Sans', sans-serif" }}
          >
            தமிழ் <span className="text-brand-gold">வணிகம்</span>
          </span>
          <span
            className={`mt-1 text-[9.5px] font-semibold uppercase tracking-[0.14em] ${
              inverted ? 'text-slate-300' : 'text-slate-500'
            }`}
          >
            {lang === 'ta' ? 'வணிக வலையமைப்பு' : 'TAMIL VANIGAM'}
          </span>
        </span>
      )}
    </span>
  );
};
