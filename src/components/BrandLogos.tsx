import { useEffect, useState } from 'react';
import { isSafeImageDataOrUrl } from '../utils/securityLogLogic';

interface LogoProps {
  src?: string;
  alt: string;
  className?: string;
}

export function SchoolLogo({ src, alt, className = 'h-9 w-9' }: LogoProps) {
  const [failed, setFailed] = useState(false);
  const safeSrc = isSafeImageDataOrUrl(src) ? src!.trim() : '';

  useEffect(() => {
    setFailed(false);
  }, [safeSrc]);

  if (safeSrc && !failed) {
    return (
      <img
        src={safeSrc}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${className} rounded-xl border border-slate-200/80 bg-white object-contain p-0.5 dark:border-slate-700 dark:bg-slate-900`}
      />
    );
  }

  return (
    <span
      aria-label={alt}
      className={`${className} inline-flex items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700`}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-5 w-5"
        aria-hidden="true"
      >
        <path d="M12 3L3 7.5L12 12L21 7.5L12 3Z" />
        <path d="M6 10.5V16C6 17.5 8.7 19.5 12 19.5C15.3 19.5 18 17.5 18 16V10.5" />
        <path d="M21 8V14" />
      </svg>
    </span>
  );
}

export function DepartmentLogo({ src, alt, className = 'h-9 w-9' }: LogoProps) {
  const [failed, setFailed] = useState(false);
  const safeSrc = isSafeImageDataOrUrl(src) ? src!.trim() : '';

  useEffect(() => {
    setFailed(false);
  }, [safeSrc]);

  if (safeSrc && !failed) {
    return (
      <img
        src={safeSrc}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${className} rounded-xl border border-slate-200/80 bg-white object-contain p-0.5 dark:border-slate-700 dark:bg-slate-900`}
      />
    );
  }

  return (
    <span
      aria-label={alt}
      className={`${className} inline-flex items-center justify-center rounded-xl bg-emerald-600 text-white shadow-xs`}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-5 w-5"
        aria-hidden="true"
      >
        <rect x="3" y="4" width="18" height="14" rx="3" />
        <path d="M8 9L6 11L8 13" />
        <path d="M16 9L18 11L16 13" />
        <path d="M13 8.5L11 13.5" />
      </svg>
    </span>
  );
}
