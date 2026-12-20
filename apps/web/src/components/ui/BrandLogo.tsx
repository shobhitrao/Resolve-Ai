import React from 'react';

export function BrandLogo({
  size = 'md',
  showWordmark = true,
  subtitle,
}: {
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  subtitle?: string;
}) {
  const dims = size === 'sm' ? 'h-7 w-7' : size === 'lg' ? 'h-10 w-10' : 'h-8 w-8';
  const textSize = size === 'sm' ? 'text-sm' : size === 'lg' ? 'text-lg' : 'text-[15px]';

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div
        className={`relative flex ${dims} shrink-0 items-center justify-center rounded-xl border border-[var(--glass-border-highlight)] bg-[var(--bg-surface-elevated)] shadow-sm`}
      >
        <svg
          viewBox="0 0 32 32"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="h-5 w-5"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="resolveai-prism" x1="4" y1="4" x2="28" y2="28" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#588BFF" />
              <stop offset="100%" stopColor="#9270FF" />
            </linearGradient>
          </defs>
          <path
            d="M16 3.5L26.8 9.75V22.25L16 28.5L5.2 22.25V9.75L16 3.5Z"
            stroke="url(#resolveai-prism)"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <path
            d="M16 8.5L22.5 12.25V19.75L16 23.5L9.5 19.75V12.25L16 8.5Z"
            fill="url(#resolveai-prism)"
            fillOpacity="0.16"
            stroke="url(#resolveai-prism)"
            strokeWidth="1.25"
            strokeLinejoin="round"
          />
          <circle cx="16" cy="16" r="2.5" fill="var(--text-primary)" />
        </svg>
      </div>
      {showWordmark && (
        <div className="min-w-0 leading-tight">
          <div className={`${textSize} font-semibold tracking-tight text-[var(--text-primary)]`}>
            Resolve<span className="text-[var(--accent-primary)]">AI</span>
          </div>
          {subtitle && (
            <div className="truncate text-[11px] text-[var(--text-muted)]">{subtitle}</div>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Lightweight SVG optical refraction filter rendered once in the root tree
 * for subtle edge distortion on hero glass frames without affecting text readability.
 */
export function LiquidGlassSvgFilters() {
  return (
    <svg className="pointer-events-none absolute h-0 w-0 overflow-hidden" aria-hidden="true">
      <defs>
        <filter id="liquid-glass-refract" x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.012 0.018"
            numOctaves="2"
            seed="7"
            result="noise"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="noise"
            scale="2"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
      </defs>
    </svg>
  );
}
