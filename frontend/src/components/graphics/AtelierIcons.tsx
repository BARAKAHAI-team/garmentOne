import * as React from 'react';

export function PatternsAtelierIcon({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M4 20V5a1 1 0 0 1 1-1h10l5 5v11a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M14 4v6h6" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path
        d="M8 16c2.5-4.5 5-5.5 8-6"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <circle cx="8" cy="16" r="1.2" fill="currentColor" />
    </svg>
  );
}

export function CalculatorAtelierIcon({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect
        x="4"
        y="3"
        width="16"
        height="18"
        rx="2"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <rect x="7.5" y="6.5" width="9" height="3.5" rx="0.75" stroke="currentColor" strokeWidth="1.4" />
      <circle cx="8.5" cy="13.5" r="1" fill="currentColor" />
      <circle cx="12" cy="13.5" r="1" fill="currentColor" />
      <circle cx="15.5" cy="13.5" r="1" fill="currentColor" />
      <circle cx="8.5" cy="17" r="1" fill="currentColor" />
      <circle cx="12" cy="17" r="1" fill="currentColor" />
      <circle cx="15.5" cy="17" r="1" fill="currentColor" />
    </svg>
  );
}

export function CustomJobsAtelierIcon({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M5 17.5 16.5 6a2.12 2.12 0 0 1 3 3L8 20.5 4 21l1-3.5Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M14.5 8 17.5 11" stroke="currentColor" strokeWidth="1.6" />
      <path d="M3 10.5 10.5 3 13 5.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M18.5 14 21 16.5 13.5 24" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" opacity="0.45" />
    </svg>
  );
}

export function ApparelStoreAtelierIcon({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M12 6a2 2 0 1 0-2-2c0 1.1 2 2 2 2Zm0 0-8.5 5.2a1 1 0 0 0 .5 1.8h16a1 1 0 0 0 .5-1.8L12 6Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M6.5 13v6.5a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1V13" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}
