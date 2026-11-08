"use client";

type MachineIdleLogoProps = { variant?: "hub" | "header" };

export default function MachineIdleLogo({ variant = "hub" }: MachineIdleLogoProps) {
  return (
    <span className={`machine-idle-logo machine-idle-logo-${variant}`} role="img" aria-label="Machine Idle">
      <span className="machine-idle-mark" aria-hidden="true">
        <svg viewBox="0 0 64 64" role="presentation">
          <defs>
            <linearGradient id={`machine-core-${variant}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#d5ffe5"/>
              <stop offset=".48" stopColor="#49e88e"/>
              <stop offset="1" stopColor="#087445"/>
            </linearGradient>
            <filter id={`machine-glow-${variant}`} x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="2.6" result="blur"/>
              <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
            </filter>
          </defs>
          <g fill="none" stroke={`url(#machine-core-${variant})`} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" filter={`url(#machine-glow-${variant})`}>
            <path d="M22 5v8M32 3v8M42 5v8M22 51v8M32 53v8M42 51v8M5 22h8M3 32h8M5 42h8M51 22h8M53 32h8M51 42h8"/>
            <rect x="12" y="12" width="40" height="40" rx="9" fill="#071a12" strokeWidth="2.6"/>
            <path d="M21 22h22v20H21z" strokeWidth="2"/>
            <path d="m26 36 5-12 7 12M28 32h8" strokeWidth="2.7"/>
            <path d="M32 16v5M32 43v5M16 32h5M43 32h5" strokeWidth="1.8" opacity=".75"/>
          </g>
          <circle cx="32" cy="32" r="2.2" fill="#eafff1"/>
        </svg>
      </span>
      <span className="machine-idle-wordmark">
        <b className="machine-idle-word-machine">MACHINE</b>
        <b className="machine-idle-word-idle">IDLE</b>
        <small>BUILD · UPGRADE · PRODUCE</small>
      </span>
    </span>
  );
}
