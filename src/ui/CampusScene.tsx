// The airline's home field, drawn from what it has actually built. Empty
// plots are pegged out, a project under construction stands under a crane,
// and every finished stage changes the skyline. Decoration for the cards
// below it, which say all of this in words.
import { useId, type ReactElement } from 'react'
import type { ProjectId } from '../data/projects'
import type { CompanyProjects } from '../engine/types'

const SKIES = [
  ['#27506d', '#8fb6c2', '#f3d9b8'], // Q1, a cold bright morning
  ['#1f6f92', '#7cc3cf', '#eaf3da'],
  ['#2b5876', '#d79a63', '#ffd99a'], // Q3, late summer light
  ['#141f3d', '#51466f', '#d9826a'], // Q4, dusk with the lamps lit
] as const

const WALL = '#e6ddc8', SHADE = '#bcae93', ROOF = '#40545f', GLASS = '#8fd0d8', DARK = '#1d2b33'
const G = 200 // ground line

function Windows({ x, y, cols, rows, dx = 9, dy = 10, w = 5, h = 5, lit }: { x: number; y: number; cols: number; rows: number; dx?: number; dy?: number; w?: number; h?: number; lit: string }) {
  let d = ''
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) d += `M${x + c * dx} ${y + r * dy}h${w}v${h}h-${w}z`
  return <path d={d} fill={lit} />
}

type Art = (stage: number, lit: string, livery: string) => ReactElement
const HANGAR = (x: number, w: number, livery: string) => <g key={x}><path d={`M${x} ${G}v-26q${w / 2}-30 ${w} 0v26z`} fill={WALL} /><path d={`M${x} ${G - 26}q${w / 2}-30 ${w} 0l-3 3q${3 - w / 2}-27 ${6 - w} 0z`} fill={livery} /><path d={`M${x + 7} ${G}v-22h${w - 14}v22z`} fill={DARK} /></g>

const ART: Record<ProjectId, { x: number; w: number; draw: Art }> = {
  academy: { x: 14, w: 104, draw: (s, lit, livery) => <>
    <path d={`M20 ${G}v-26h52v26z`} fill={WALL} /><path d={`M16 ${G - 26}h60l-6-7H22z`} fill={ROOF} /><Windows x={26} y={G - 20} cols={5} rows={1} lit={lit} w={6} h={9} />
    {s > 1 && <><path d={`M80 ${G}l4-16M104 ${G}l-4-16M92 ${G}v-14`} stroke={SHADE} strokeWidth="2.5" /><ellipse cx="92" cy={G - 26} rx="16" ry="13" fill="#f7f3e8" /><path d={`M80 ${G - 29}q12-6 24 0v5H80z`} fill={DARK} /></>}
    {s > 2 && <><path d={`M34 ${G - 33}v-30h24v30z`} fill={SHADE} /><path d={`M30 ${G - 63}h32L46 ${G - 78}z`} fill={ROOF} /><circle cx="46" cy={G - 53} r="5" fill={lit} /><path d={`M46 ${G - 78}v-14`} stroke={SHADE} strokeWidth="1.5" /><path d={`M46 ${G - 92}h14l-4 4 4 4H46z`} fill={livery} /></>}
  </> },
  engineering: { x: 128, w: 124, draw: (s, _lit, livery) => <>
    {HANGAR(130, 56, livery)}
    {s > 1 && HANGAR(188, 62, livery)}
    {s > 1 && <path d={`M206 ${G}v-12l8-14h7l-4 14v12z`} fill="#fff" />}
    {s > 2 && <><path d={`M136 ${G - 40}v-34h9v34zM150 ${G - 41}v-26h7v26z`} fill={SHADE} /><path d={`M136 ${G - 70}h9v4h-9zM150 ${G - 62}h7v4h-7z`} fill={livery} /><path d={`M172 ${G - 38}h26v-14h-26z`} fill={WALL} /><circle cx="185" cy={G - 45} r="5" fill={DARK} /><path d={`M185 ${G - 50}v10M180 ${G - 45}h10`} stroke={WALL} strokeWidth="1" /></>}
  </> },
  terminal: { x: 352, w: 158, draw: (s, lit, livery) => <>
    <path d={`M356 ${G}v-24h62v24z`} fill={GLASS} /><path d={`M350 ${G - 22}q36-20 74 0v-5q-38-20-74 0z`} fill={livery} /><path d={`M366 ${G}v-26M378 ${G}v-28M390 ${G}v-29M402 ${G}v-27`} stroke={WALL} strokeWidth="1.6" />
    {s > 1 && <><path d={`M418 ${G}v-20h86v20z`} fill={GLASS} /><path d={`M418 ${G - 20}h90v-5h-90z`} fill={ROOF} /><path d={`M428 ${G}v-20M440 ${G}v-20M452 ${G}v-20M464 ${G}v-20M476 ${G}v-20M488 ${G}v-20`} stroke={WALL} strokeWidth="1.4" /><Windows x={421} y={G - 8} cols={7} rows={1} dx={12} w={5} h={4} lit={lit} /></>}
    {s > 2 && <><path d={`M430 ${G - 25}q38-44 78-6v6z`} fill={WALL} /><path d={`M440 ${G - 27}q30-30 60-4v4z`} fill={GLASS} /><path d={`M372 ${G - 34}h9l2-44h-13z`} fill={SHADE} /><path d={`M362 ${G - 78}h29l-4-12h-21z`} fill={lit} /><path d={`M360 ${G - 90}h33v-4h-33zM376 ${G - 94}v-12`} fill={ROOF} stroke={ROOF} strokeWidth="1.5" /></>}
  </> },
  cargo: { x: 520, w: 116, draw: (s, _lit, livery) => <>
    <path d={`M524 ${G}v-26h48v26z`} fill={SHADE} /><path d={`M520 ${G - 26}h56l-4-6h-48z`} fill={ROOF} /><path d={`M529 ${G}v-15h10v15zM543 ${G}v-15h10v15zM557 ${G}v-15h10v15z`} fill={DARK} />
    {s > 1 && <><path d={`M572 ${G}v-36h60v36z`} fill={WALL} /><path d={`M572 ${G - 36}h60v5h-60z`} fill={livery} /><path d={`M578 ${G}v-18h14v18zM596 ${G}v-18h14v18zM614 ${G}v-18h14v18z`} fill={DARK} /></>}
    {s > 2 && <><path d={`M528 ${G - 32}h16v-9h-16z`} fill="#c8694a" /><path d={`M546 ${G - 32}h16v-9h-16z`} fill="#4d8a86" /><path d={`M537 ${G - 41}h16v-9h-16z`} fill="#dcae55" /><path d={`M590 ${G - 36}v-40M560 ${G - 72}h60M590 ${G - 82}l-28 10M590 ${G - 82}l28 10M568 ${G - 72}v14`} stroke={livery} strokeWidth="2.5" fill="none" /></>}
  </> },
  reservations: { x: 646, w: 62, draw: (s, lit, livery) => <>
    <path d={`M650 ${G}v-32h50v32z`} fill={SHADE} /><path d={`M646 ${G - 32}h58v-4h-58z`} fill={ROOF} /><path d={`M655 ${G - 26}h40v5h-40zM655 ${G - 15}h40v5h-40z`} fill={lit} />
    {s > 1 && <><path d={`M654 ${G - 36}v-34h42v34z`} fill={WALL} /><path d={`M654 ${G - 70}h42v4h-42z`} fill={livery} /><circle cx="666" cy={G - 54} r="6" fill={DARK} /><circle cx="684" cy={G - 54} r="6" fill={DARK} /><circle cx="666" cy={G - 54} r="2" fill={lit} /><circle cx="684" cy={G - 54} r="2" fill={lit} /><Windows x={658} y={G - 43} cols={6} rows={1} dx={6} w={3} h={3} lit={lit} /></>}
    {s > 2 && <><path d={`M667 ${G - 70}v-12`} stroke={SHADE} strokeWidth="3" /><path d={`M654 ${G - 96}q2 18 24 16z`} fill="#f7f3e8" /><path d={`M665 ${G - 87}l9-11`} stroke={DARK} strokeWidth="1.5" /><path d={`M690 ${G - 70}v-44`} stroke={SHADE} strokeWidth="2" /><circle className="campus-beacon" cx="690" cy={G - 115} r="2.5" fill="#ff8d6b" /></>}
  </> },
  club: { x: 716, w: 74, draw: (s, lit, livery) => <>
    <path d={`M722 ${G}v-20h40v20z`} fill={WALL} /><path d={`M718 ${G - 20}h48l-5 8h-38z`} fill={livery} /><path d={`M728 ${G}v-11h10v11zM746 ${G}v-11h10v11z`} fill={lit} />
    {s > 1 && <><path d={`M726 ${G - 20}v-20h56v40h-20v-20z`} fill={GLASS} /><path d={`M722 ${G - 40}h64v-4h-64z`} fill={ROOF} /><path d={`M740 ${G - 20}v-20M754 ${G - 20}v-20M768 ${G}v-40`} stroke={WALL} strokeWidth="1.4" /></>}
    {s > 2 && <><path d={`M738 ${G - 44}v-26h32v26z`} fill={WALL} /><Windows x={742} y={G - 65} cols={4} rows={2} dx={7} dy={10} w={4} h={6} lit={lit} /><path d={`M732 ${G - 70}h44l-6-7h-32z`} fill={livery} /><path d={`M754 ${G - 77}l3-7 3 7z`} fill="#f2ce83" /></>}
  </> },
}

function Crane({ x, w }: { x: number; w: number }) {
  const mast = x + w * 0.7
  return <g><path d={`M${x + 8} ${G}v-30h${w * 0.5}v30M${x + 8} ${G - 15}h${w * 0.5}M${x + 8 + w * 0.17} ${G}v-30M${x + 8 + w * 0.34} ${G}v-30`} stroke="#d8c08a" strokeWidth="1.6" fill="none" />
    <path d={`M${mast} ${G}v-86M${mast - 34} ${G - 78}h52M${mast} ${G - 90}l-32 12M${mast} ${G - 90}l16 12`} stroke="#f0b44d" strokeWidth="2.6" fill="none" />
    <g className="campus-load"><path d={`M${mast - 24} ${G - 78}v26`} stroke="#f0b44d" /><path d={`M${mast - 31} ${G - 52}h14v6h-14z`} fill="#c8694a" /></g></g>
}

function Jet({ livery }: { livery: string }) {
  return <><path d="M0 0l-5-15h8l11 13h46q10 1 13 5-4 3-14 3H6z" fill="#fff6df" /><path d="M34 3L14 21H6l12-18z" fill="#e2dcc9" /><path d="M0 0l-5-15h8l7 9z" fill={livery} /></>
}
// The last quarter of the year: a tree by the front door and lights on the roof.
const BULBS = ['#f2c14e', '#e4604e', '#7fd1b9', '#fff3d0']
function Festive({ top }: { top: number }) {
  const wire = (x: number, y: number) => <circle key={`${x},${y}`} className={`campus-bulb b${(x + y) % 3}`} cx={x} cy={y} r="1.7" fill={BULBS[(x * 7 + y) % 4]} />
  return <g data-testid="festive">
    <path d={`M343 ${G}v-6h4v6z`} fill="#6b4a33" /><path d={`M332 ${G - 5}h26l-8-11h4l-7-9h3l-5-9-5 9h3l-7 9h4z`} fill="#1f6b4c" />
    {[[338, 8], [346, 9], [353, 8], [341, 17], [349, 18], [344, 26]].map(([x, up]) => wire(x!, G - up!))}
    <path d={`M345 ${G - 41}l1.6 3.4 3.7.4-2.7 2.5.8 3.7-3.4-1.9-3.4 1.9.8-3.7-2.7-2.5 3.7-.4z`} fill="#f7d774" />
    <path d={`M270 ${top + 11}q8 6 16 0t16 0 16 0 16 0`} fill="none" stroke="#2c3b45" strokeWidth=".8" />
    {[274, 278, 282, 290, 294, 298, 306, 310, 314, 322, 326, 330].map((x, i) => wire(x, top + (i % 3 === 1 ? 14 : 13)))}
  </g>
}

// Somebody else is flying tonight, on the player's own calendar.
export const sleighNight = (now: Date): boolean => now.getMonth() === 11 && now.getDate() >= 24 && now.getDate() <= 26
function Sleigh() {
  return <g className="campus-sleigh"><g fill="#f3dfae" transform="translate(0 84)">
    <path d="M0 0h15l3-6h3l-2 9q-1 3-5 3H3q-4 0-4-4zM2 0q0-7 5-7t5 7z" /><path d="M-2 9h22q4 0 4-3" fill="none" stroke="#f3dfae" strokeWidth="1.2" /><path d="M20 0l62-3" stroke="#f3dfae" strokeWidth=".6" />
    {[34, 52, 70].map((x) => <path key={x} d={`M${x} 0q6-3 11-1l3-6 5 1-1 3-3 1-2 5-1 6h-1l0-5-7 0-3 5h-1l1-5-1-3zM${x + 15}-7l-1-4M${x + 17}-7l2-4`} stroke="#f3dfae" strokeWidth=".6" />)}
    <circle cx="89" cy="-4" r="1.5" fill="#ff5a4a" />
  </g></g>
}

// Where the rest of the fleet stands, out past the buildings.
const STANDS = [832, -148, 900, -78, 868, -112] as const

// `wide` shows more field either side, so a low window still fits the tower.
export function CampusScene({ projects, livery, quarter, year, wide = false, fleet = 0 }: { wide?: boolean; fleet?: number; projects: CompanyProjects | undefined; livery: string; quarter: number; year: number }) {
  const id = useId(), sky = SKIES[quarter - 1]!, lit = quarter === 4 ? '#ffd98f' : '#4d7f8f'
  const era = Math.min(3, Math.max(0, Math.floor((year - 1960) / 12)))
  const top = G - 74 - era * 14
  return (
    <div className="campus" aria-hidden="true">
      <svg viewBox={wide ? '-160 58 1120 182' : '0 48 800 192'} preserveAspectRatio="xMidYMax slice" focusable="false">
        <defs><linearGradient id={`${id}-sky`} x2="0" y2="1"><stop stopColor={sky[0]} /><stop offset=".62" stopColor={sky[1]} /><stop offset=".9" stopColor={sky[2]} /></linearGradient></defs>
        <path d="M-300 0H1100V240H-300z" fill={`url(#${id}-sky)`} />
        <path d="M30 84l150-4 60 4zM470 70l170-4 50 4zM360 104l110-3 40 3z" fill="#fff" opacity=".18" />
        <path d={`M-300 ${G}v-18l110-20 90 14 100-12 90-0 110 10 120-18 100 16 130-14 110 12 140-10 90 12 100-16 110 12v32z`} fill={sky[0]} opacity=".45" />
        <path d={`M-300 ${G}H1100V240H-300z`} fill="#31454a" /><path d={`M-300 ${G}H1100v4H-300z`} fill="#6f8a72" />
        <path d="M-300 226h1400" stroke="#e8e0c8" strokeWidth="2.5" strokeDasharray="26 22" opacity=".6" />
        {quarter === 4 && wide && sleighNight(new Date()) && <Sleigh />}
        {/* Headquarters: always there, taller with the decades. */}
        <path d={`M276 ${G}V${top}h52V${G}z`} fill={WALL} /><path d={`M316 ${G}V${top}h12V${G}z`} fill={SHADE} />
        <Windows x={281} y={top + 18} cols={4} rows={5 + Math.floor((era * 14) / 10)} lit={lit} dy={10} dx={9} w={5} h={5} />
        <path d={`M270 ${top}h64v10h-64z`} fill={livery} /><path d={`M286 ${top}l14-15 5 0-6 15z`} fill={livery} /><path d={`M262 ${G}v-8h80v8z`} fill={ROOF} /><path d={`M296 ${G}v-13h12v13z`} fill={DARK} />
        {(Object.keys(ART) as ProjectId[]).map((id) => {
          const plot = ART[id], stage = projects?.built[id] ?? 0, busy = projects?.building?.id === id
          return <g key={id}>
            {stage === 0 && !busy && <path d={`M${plot.x + 6} ${G}v-7M${plot.x + plot.w - 6} ${G}v-7M${plot.x + 6} ${G - 5}h${plot.w - 12}`} stroke="#fff" strokeOpacity=".55" strokeWidth="1.4" strokeDasharray="5 4" />}
            {stage > 0 && plot.draw(stage, lit, livery)}
            {busy && <Crane x={plot.x} w={plot.w} />}
          </g>
        })}
        {wide && STANDS.slice(0, Math.min(STANDS.length, Math.floor(fleet / 6))).map((x, i) => <g key={x} transform={`translate(${x} ${G - 3 - (i > 3 ? 7 : 0)}) scale(${i > 3 ? 0.55 : 0.72})`}><Jet livery={livery} /></g>).reverse()}
        {quarter === 4 && <Festive top={top} />}
        <g className="campus-jet"><Jet livery={livery} /></g>
      </svg>
    </div>
  )
}
