// A small poster for each thing that can come under the hammer.
import type { ReactElement } from 'react'
import type { LotId } from '../data/auctions'

const ART: Record<LotId, { sky: [string, string]; draw: ReactElement }> = {
  mail: { sky: ['#31597a', '#e9b27a'], draw: <>
    <path d="M0 96h148v24H0z" fill="#23404f" />
    <path d="M24 97c-9-22-6-41 9-47l4-9h16l3 9c17 7 20 27 10 47z" fill="#c9b184" /><path d="M36 46h22" stroke="#7b5a34" strokeWidth="3" /><path d="M33 66h26v17H33zM33 66l13 10 13-10" fill="#efe4c8" stroke="#8c6a3d" strokeWidth="1.5" />
    <path d="M72 98c-5-15-3-28 7-32l3-7h12l2 7c12 5 14 19 7 32z" fill="#b69a6b" /><path d="M81 64h16" stroke="#7b5a34" strokeWidth="2.5" />
    <g transform="rotate(-14 112 36)"><path d="M92 26h40v24H92zM92 26l20 14 20-14" fill="#fff8e6" stroke="#c0b18d" strokeWidth="1.4" /><path d="M94 47h36" stroke="#c9493c" strokeWidth="3" strokeDasharray="5 5" /></g>
  </> },
  fair: { sky: ['#1b2c5c', '#e88f6d'], draw: <>
    <path d="M0 98h148v22H0z" fill="#17263f" />
    <circle cx="50" cy="62" r="31" fill="none" stroke="#f6dfae" strokeWidth="2.6" />{[0, 45, 90, 135].map((a) => <path key={a} d="M19 62h62" transform={`rotate(${a} 50 62)`} stroke="#f6dfae" strokeWidth="1.2" />)}
    {[0, 45, 90, 135, 180, 225, 270, 315].map((a, i) => <circle key={a} cx="81" cy="62" r="4" transform={`rotate(${a} 50 62)`} fill={['#e4604e', '#f2c14e', '#7fd1b9', '#fff'][i % 4]} />)}<path d="M50 62L36 99M50 62l14 37" stroke="#f6dfae" strokeWidth="3" />
    <path d="M94 98V74h42v24z" fill="#efe2c2" /><path d="M89 74l26-19 26 19z" fill="#e4604e" /><path d="M115 55V41l13 4-13 4" fill="#f2c14e" stroke="#f6dfae" strokeWidth="1.4" /><path d="M108 98V83h14v15z" fill="#5d3a2e" />
    <path d="M22 18l3 7 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z" fill="#f2c14e" transform="scale(.7) translate(130 -6)" />
  </> },
  film: { sky: ['#27213f', '#a7586b'], draw: <>
    <path d="M0 92h148v28H0z" fill="#191529" /><path d="M96 92l-70-52 6-9 78 61z" fill="#ffe9b0" opacity=".16" />
    <path d="M78 56h46v32H78z" fill="#2d2a35" /><circle cx="88" cy="42" r="13" fill="#3e3a48" /><circle cx="113" cy="44" r="11" fill="#3e3a48" /><circle cx="88" cy="42" r="4" fill="#d9c9a3" /><circle cx="113" cy="44" r="3.4" fill="#d9c9a3" /><path d="M78 64l-15-7v26l15-7z" fill="#4c4758" /><circle cx="117" cy="64" r="3" fill="#e4604e" /><path d="M94 88l-13 30M108 88l14 30M101 88v28" stroke="#4c4758" strokeWidth="4" />
    <g transform="rotate(-9 32 82)"><path d="M12 74h40v26H12z" fill="#f2ead6" /><path d="M12 64h40v10H12z" fill="#26222f" /><path d="M16 74l6-10M27 74l6-10M38 74l6-10" stroke="#f2ead6" strokeWidth="4" /><path d="M17 82h30M17 90h18" stroke="#8c8494" strokeWidth="2" /></g>
  </> },
  tanks: { sky: ['#2c5f74', '#f0c48a'], draw: <>
    <circle cx="112" cy="36" r="13" fill="#fff0c4" opacity=".9" /><path d="M0 94h148v26H0z" fill="#1f4654" /><path d="M8 106h26M52 110h36M100 105h34" stroke="#8fc3c9" strokeWidth="2" opacity=".6" />
    <path d="M10 94V56h40v38z" fill="#e9dfc8" /><path d="M10 56q20-10 40 0z" fill="#bda981" /><path d="M10 66h40v6H10z" fill="#c9553f" /><path d="M54 94V64h32v30z" fill="#d8cbae" /><path d="M54 64q16-8 32 0z" fill="#a8946d" /><path d="M44 56l10 38M49 56l10 38" stroke="#6e5d43" strokeWidth="1.3" />
    <path d="M90 96h50l-7 12H97z" fill="#7a2f2a" /><path d="M94 90h30v6H94z" fill="#33424c" /><path d="M124 80h10v16h-10z" fill="#efe6d2" /><path d="M127 80v-9h5v9z" fill="#c9553f" />
  </> },
  chef: { sky: ['#4a2f3d', '#c98a5a'], draw: <>
    <path d="M0 100h148v20H0z" fill="#efe3cd" />
    <path d="M26 100q4-36 48-38 44 2 48 38z" fill="#d6dde0" /><path d="M36 95q6-24 32-28" stroke="#fff" strokeWidth="4" fill="none" strokeLinecap="round" opacity=".8" /><circle cx="74" cy="58" r="5" fill="#b9c3c8" /><path d="M18 100h112v5H18z" fill="#a9b4ba" />
    {[46, 74, 102].map((x, i) => <path key={x} d="M0-9l2.6 5.8 6.4.7-4.8 4.3 1.4 6.3L0 5-5.6 8.1l1.4-6.3L-9-2.5l6.4-.7z" fill="#f4cd62" transform={`translate(${x} ${i === 1 ? 24 : 31})`} />)}
  </> },
}

export function LotArt({ id }: { id: LotId }) {
  const { sky, draw } = ART[id]
  return <svg className="lot-art" viewBox="0 0 148 120" aria-hidden="true" focusable="false">
    <defs><linearGradient id={`lot-${id}`} x2="0" y2="1"><stop stopColor={sky[0]} /><stop offset="1" stopColor={sky[1]} /></linearGradient></defs>
    <path d="M0 0h148v120H0z" fill={`url(#lot-${id})`} />{draw}
  </svg>
}
