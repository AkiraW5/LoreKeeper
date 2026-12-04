import React from 'react';

/** Ícone do LoreKeeper: livro com fechadura num azulejo Aero, com fitinha de marcador. */
export default function AppMark({ size = 32, className = '' }: { size?: number; className?: string }) {
  const id = React.useId().replace(/:/g, '');
  const g = (n: string) => `${n}-${id}`;
  return (
    <svg width={size} height={size} viewBox="0 0 1024 1024" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={g('bg')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#a8ecff" /><stop offset=".48" stopColor="#2a9fea" /><stop offset="1" stopColor="#0a5aa6" />
        </linearGradient>
        <linearGradient id={g('gl')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".95" /><stop offset="1" stopColor="#fff" stopOpacity=".08" />
        </linearGradient>
        <linearGradient id={g('pg')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" /><stop offset="1" stopColor="#e2f3ff" />
        </linearGradient>
        <linearGradient id={g('sp')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#bfe3fb" /><stop offset=".5" stopColor="#e9f6ff" /><stop offset="1" stopColor="#a6d2f2" />
        </linearGradient>
        <linearGradient id={g('kh')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0b62b3" /><stop offset="1" stopColor="#1683d8" />
        </linearGradient>
        <linearGradient id={g('rb')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffd36b" /><stop offset="1" stopColor="#f08a12" />
        </linearGradient>
        <radialGradient id={g('gw')} cx=".5" cy="1" r=".7">
          <stop offset="0" stopColor="#7fe3ff" stopOpacity=".7" /><stop offset="1" stopColor="#7fe3ff" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect x="40" y="40" width="944" height="944" rx="228" fill={`url(#${g('bg')})`} />
      <rect x="40" y="560" width="944" height="424" rx="228" fill={`url(#${g('gw')})`} />
      <rect x="46" y="46" width="932" height="932" rx="222" fill="none" stroke="#fff" strokeOpacity=".45" strokeWidth="10" />
      <path d="M584 700h104v214l-52-40-52 40z" fill={`url(#${g('rb')})`} stroke="#b8650a" strokeWidth="8" strokeLinejoin="round" />
      <rect x="290" y="236" width="456" height="584" rx="44" fill="#08487f" opacity=".32" transform="translate(10 26)" />
      <rect x="290" y="216" width="456" height="584" rx="44" fill={`url(#${g('pg')})`} />
      <path d="M650 216h52a44 44 0 0 1 44 44v496a44 44 0 0 1-44 44h-52z" fill={`url(#${g('sp')})`} />
      <path d="M650 216v584" stroke="#7fb8e0" strokeWidth="8" />
      <rect x="290" y="216" width="456" height="584" rx="44" fill="none" stroke="#0b62b3" strokeOpacity=".35" strokeWidth="8" />
      <circle cx="470" cy="452" r="68" fill={`url(#${g('kh')})`} />
      <path d="M440 492h60l26 136h-112z" fill={`url(#${g('kh')})`} />
      <path d="M40 268A228 228 0 0 1 268 40h488a228 228 0 0 1 228 228v96c-150 92-310 120-472 120S190 456 40 364z" fill={`url(#${g('gl')})`} opacity=".38" />
    </svg>
  );
}
