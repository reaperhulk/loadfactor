// One picture for each landmark, rising out of its own blueprint: `built` is
// how much of it stands, from 0 (a drawing) to 1 (open).
import { useId, type ReactElement } from 'react'
import type { LandmarkId } from '../data/landmarks'

const windows = (x: number, y: number, cols: number, rows: number, dx: number, dy: number, w: number, h: number, fill: string) =>
  Array.from({ length: cols * rows }, (_, i) => <rect key={i} x={x + (i % cols) * dx} y={y + Math.floor(i / cols) * dy} width={w} height={h} fill={fill} />)

const ART: Record<LandmarkId, { sky: [string, string]; draw: ReactElement }> = {
  garden: { sky: ['#8fd0c4', '#f6e3b0'], draw: <>
    <path d="M0 112c50-16 90-14 150-6s110 4 150-6v40H0z" fill="#4d8a5b" />
    <path d="M92 116V84a58 46 0 0 1 116 0v32z" fill="#dff3ee" opacity=".85" /><path d="M92 84h116M108 116V54M129 116V42M150 116V38M171 116V42M192 116V54" stroke="#5a8f86" strokeWidth="2.4" fill="none" /><path d="M92 84a58 46 0 0 1 116 0" fill="none" stroke="#5a8f86" strokeWidth="3.4" />
    <path d="M144 38h12l-6-12z" fill="#5a8f86" /><path d="M58 116V92h34v24zM208 116V92h34v24z" fill="#cbe8e0" stroke="#5a8f86" strokeWidth="2.4" />
    <path d="M150 112V72M150 72c-14-8-24-4-28 6M150 72c14-8 24-4 28 6M150 72c-5-12-15-14-22-10M150 72c5-12 15-14 22-10" stroke="#2f7a4a" strokeWidth="4" fill="none" strokeLinecap="round" />
    <path d="M143 116v-14h14v14z" fill="#8a5a3c" />{[24, 40, 262, 280].map((x, i) => <g key={x}><path d={`M${x} 124v-18`} stroke="#6b4a34" strokeWidth="3" /><circle cx={x} cy="100" r="11" fill={i % 2 ? '#3c7d4c' : '#5fa05f'} /></g>)}
    {[70, 84, 214, 230].map((x, i) => <circle key={x} cx={x} cy={124 - (i % 2) * 3} r="3.4" fill={['#e4604e', '#f2c14e'][i % 2]} />)}
  </> },
  observatory: { sky: ['#101a3f', '#5b4a86'], draw: <>
    {[[30, 24], [66, 44], [96, 18], [214, 30], [246, 16], [272, 48], [188, 14], [120, 40]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="1.5" fill="#fff6d8" />)}<path d="M228 40l26-10" stroke="#fff6d8" strokeWidth="1.2" opacity=".7" />
    <path d="M0 140V122c60-6 96-28 150-28s90 22 150 28v18z" fill="#1b2347" />
    <path d="M112 100V76h76v24z" fill="#e8e2d2" /><path d="M108 76h84v-6h-84z" fill="#c8bfa8" /><path d="M114 70a36 36 0 0 1 72 0z" fill="#f7f3e7" /><path d="M150 34l12 2-6 34h-14z" fill="#26305c" /><path d="M150 62l17-34 7 3-14 35z" fill="#9aa3c4" />
    {windows(122, 82, 5, 1, 13, 0, 6, 12, '#ffd98a')}<path d="M84 104V90h28v12zM188 102V90h28v14z" fill="#d6cfbd" /><path d="M140 140l8-40h6l10 40z" fill="#8b7f9d" opacity=".5" />
  </> },
  opera: { sky: ['#f2a65a', '#fbe3b8'], draw: <>
    <path d="M0 116h300v24H0z" fill="#2c6f86" /><path d="M20 126h50M110 132h60M210 125h60" stroke="#8fd0dc" strokeWidth="2" opacity=".7" /><path d="M62 118v-10h176v10z" fill="#b98f68" />
    <path d="M70 108c4-34 22-56 48-64 4 26-4 48-22 64z" fill="#fffaf0" stroke="#d9c8a8" strokeWidth="1.6" /><path d="M100 108c4-42 24-70 54-80 6 32-4 60-26 80z" fill="#fff" stroke="#d9c8a8" strokeWidth="1.6" /><path d="M136 108c4-36 22-58 48-66 5 27-3 50-22 66z" fill="#fffaf0" stroke="#d9c8a8" strokeWidth="1.6" />
    <path d="M174 108c3-26 16-42 36-48 4 20-2 36-16 48z" fill="#fff" stroke="#d9c8a8" strokeWidth="1.6" /><path d="M212 108c0-16 8-26 22-30 2 12-1 22-10 30z" fill="#fffaf0" stroke="#d9c8a8" strokeWidth="1.6" />
  </> },
  museum: { sky: ['#7fb4d8', '#e8eef0'], draw: <>
    <path d="M0 116h300v24H0z" fill="#7c9a78" /><path d="M52 116V70h196v46z" fill="#eee5d2" /><path d="M44 70h212L150 34z" fill="#d8ccb2" /><path d="M66 66h168l-84-26z" fill="#f7f1e2" />
    {[62, 86, 110, 180, 204, 228].map((x) => <path key={x} d={`M${x} 112V76h10v36z`} fill="#fffaf0" stroke="#c9bca0" />)}<path d="M128 116V76h44v40z" fill="#31485c" />
    <g transform="translate(150 92) rotate(-12)"><path d="M-26-3h50l6 3-6 3h-50z" fill="#d87457" /><path d="M-4-14h9v28h-9z" fill="#f0b44d" /><path d="M-26-9h6v12h-6z" fill="#f0b44d" /></g><path d="M150 76v12" stroke="#c9d3da" />
    <path d="M46 116v6h208v-6zM38 122v6h224v-6z" fill="#cfc3a8" />
  </> },
  bridge: { sky: ['#e58a6f', '#f8d9a8'], draw: <>
    <circle cx="236" cy="52" r="17" fill="#fff0c4" /><path d="M0 104h300v36H0z" fill="#2f5f7d" /><path d="M0 104c18-22 40-24 58-4zM300 104c-20-26-44-24-66-2z" fill="#4d5a52" /><path d="M30 122h60M130 130h70M220 120h40" stroke="#8fb7cc" strokeWidth="2" opacity=".6" />
    <path d="M86 118V30h9v88zM205 118V30h9v88z" fill="#b8402f" /><path d="M84 46h13M84 64h13M203 46h13M203 64h13" stroke="#b8402f" strokeWidth="5" /><path d="M0 84Q50 78 90 32 150 128 209 32 250 78 300 84" fill="none" stroke="#b8402f" strokeWidth="3" />
    {[104, 116, 128, 140, 152, 164, 176, 188, 198].map((x) => { const t = (x - 90) / 119, y = (1 - t) ** 2 * 32 + 2 * t * (1 - t) * 128 + t * t * 32; return <path key={x} d={`M${x} ${y}V90`} stroke="#b8402f" strokeWidth="1.2" /> })}
    <path d="M0 88h300v7H0z" fill="#8f2f24" /><path d="M118 116h24l-4 7h-16zM128 116v-7h6v7z" fill="#f4eddc" />
  </> },
  tower: { sky: ['#2a3f74', '#f0a890'], draw: <>
    <path d="M0 112h300v28H0z" fill="#1c2748" />{[[14, 30, 40], [48, 22, 28], [74, 26, 50], [196, 26, 44], [226, 24, 30], [254, 32, 52]].map(([x, w, h]) => <path key={x} d={`M${x} 114v-${h}h${w}v${h}z`} fill="#33437a" />)}
    <path d="M132 116l6-52h24l6 52z" fill="#c9d6ea" /><path d="M138 64l4-34h16l4 34z" fill="#e2eaf6" /><path d="M143 30l5-16h4l5 16z" fill="#c9d6ea" /><path d="M150 14V2" stroke="#e4604e" strokeWidth="2.4" /><path d="M150 14v102" stroke="#93a6c8" strokeWidth="1.6" /><path d="M134 66h32v5h-32zM139 30h22v4h-22z" fill="#93a6c8" />
    {windows(141, 38, 2, 4, 12, 6, 5, 3, '#ffd98a')}{windows(138, 76, 2, 5, 17, 8, 6, 3.4, '#ffd98a')}
    <g transform="translate(222 34) rotate(-8)"><path d="M-14-1.6h26l4 1.6-4 1.6h-26z" fill="#fff" /><path d="M-3 0l-7 8h4l9-8zM-13-1l-3-6h3l4 6z" fill="#d9e2f0" /></g><path d="M176 42l32-6" stroke="#fff" opacity=".6" />
  </> },
}

export function LandmarkArt({ id, built }: { id: LandmarkId; built: number }) {
  const key = useId(), { sky, draw } = ART[id], top = Math.round(140 * (1 - built))
  return <svg className="landmark-art" viewBox="0 0 300 140" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id={`${key}s`} x2="0" y2="1"><stop stopColor={sky[0]} /><stop offset="1" stopColor={sky[1]} /></linearGradient>
      <clipPath id={`${key}c`}><path d={`M0 ${top}h300v140H0z`} /></clipPath>
    </defs>
    {built < 1 && <g className="landmark-plan"><path d="M0 0h300v140H0z" fill="#1d4668" /><path d="M0 20h300M0 40h300M0 60h300M0 80h300M0 100h300M0 120h300M20 0v140M60 0v140M100 0v140M140 0v140M180 0v140M220 0v140M260 0v140" stroke="#9fd0ee" strokeWidth=".6" opacity=".25" /><g className="landmark-ghost">{draw}</g></g>}
    {built > 0 && <g clipPath={`url(#${key}c)`}><path d="M0 0h300v140H0z" fill={`url(#${key}s)`} />{draw}</g>}
    {built > 0 && built < 1 && <path d={`M0 ${top}h300`} stroke="#f0b44d" strokeWidth="2" strokeDasharray="8 5" />}
  </svg>
}
