import { memo, use, useId } from 'react'
import { aircraftFamily, getAircraftType, isSupersonic, isWidebodyAircraft } from '../data/aircraft'
import { EMBLEMS, LiveryContext } from './livery'
// Nose points along +x, matching SVG animateMotion's automatic rotation.
export function aircraftGlyph(type: string): string {
  if (isSupersonic(type)) return 'M-12,-1 L-2,-2 L5,-10 L7,-10 L5,-2 L14,0 L5,2 L7,10 L5,10 L-2,2 L-12,1 L-14,5 L-16,5 L-14,0 L-16,-5 L-14,-5Z'
  if (isWidebodyAircraft(type)) return 'M-11,-2 L-2,-2 L-5,-12 L-1,-12 L5,-3 L13,-1 L15,0 L13,1 L5,3 L-1,12 L-5,12 L-2,2 L-11,2 L-14,6 L-16,6 L-14,0 L-16,-6 L-14,-6Z'
  if (type === 'cv240') return 'M-10,-1 L-2,-1 L-2,-10 L1,-10 L3,-2 L12,-1 L14,0 L12,1 L3,2 L1,10 L-2,10 L-2,1 L-10,1 L-12,5 L-14,5 L-12,0 L-14,-5 L-12,-5Z'
  return 'M-10,-1 L-2,-1 L-5,-10 L-2,-10 L4,-2 L12,-1 L14,0 L12,1 L4,2 L-2,10 L-5,10 L-2,1 L-10,1 L-13,5 L-15,5 L-13,0 L-15,-5 L-13,-5Z'
}
// Stylized fleet portraits: proportions and engine/tail arrangements identify
// the airframe. Shared paths keep a full catalog light; no filters or bitmaps.
const LENGTHS: Record<string, number> = { cv240: 154, caravelle: 185, b727: 215,
  b737_200: 180, dc8_62: 232, b747_100: 246, b747_200: 246, dc10_30: 229,
  b767: 216, concorde: 251, b757: 225, a320: 192, md11: 239, a340: 245, b777: 246,
  b707: 226, b747_400: 248, a330: 238, b737_800: 194, b777_300: 256, e190: 172, a380: 244, b787: 236, a350: 247, a320neo: 193,
  a321xlr: 212, b777_9: 258, overture: 244 }

export const AircraftArt = memo(function AircraftArt({ type, build = 0 }: { type: string; build?: 0 | 1 | 2 | 3 | 4 }) {
  const t = getAircraftType(type), id = useId()
  const paint = use(LiveryContext), primer = build === 2 || build === 3, shell = build === 2
  const { emblem, trim } = paint, scheme = primer ? 'full' : paint.scheme, mark = EMBLEMS.find((e) => e.id === emblem)!.path
  const wide = isWidebodyAircraft(type), supersonic = isSupersonic(type), prop = type === 'cv240'
  const jumbo = type.startsWith('b747'), superjumbo = type === 'a380', trijet = ['dc10_30', 'md11'].includes(type)
  const rear = type === 'caravelle' || type === 'b727', tTail = type === 'b727'
  const four = jumbo || superjumbo || ['b707', 'dc8_62', 'a340'].includes(type)
  const winglet = ['a320', 'a340', 'md11', 'b747_400', 'a330', 'b737_800', 'e190', 'a380', 'a350', 'a320neo', 'a321xlr', 'b777_9'].includes(type)
  const x = 262 - LENGTHS[type]!, h = supersonic ? 7 : wide ? 18 : 12
  const top = 54-h/2, bottom = 54+h/2, wing = x+(262-x)*.55
  const body = superjumbo
    ? `M${x} 55Q${x+14} 40 ${x+34} 34H222Q240 35 249 47L260 52Q268 57 254 61L234 65H${x+30}Q${x+12} 62 ${x} 55Z`
    : jumbo
    ? `M${x} 55L${x+28} 44H185L199 35H230Q242 36 250 47L260 51Q269 56 254 60L233 64H${x+29}Z`
    : supersonic
    ? `M${x} 55L${x+37} ${top}H225L269 59L245 ${bottom+1}H${x+35}Z`
    : `M${x} 55Q${x+15} ${top+2} ${x+30} ${top}H232Q245 ${top} 251 49L261 53Q268 57 254 60L234 ${bottom}H${x+30}Q${x+12} ${bottom-2} ${x} 55Z`
  const tail = `M${x+10} 53L${x+3} ${prop ? 28 : 17}H${x+16}L${x+45} 53Z`
  const windows = Array.from({length: Math.floor((225-(x+44))/6)}, (_,i) => {
    const wx = x+44+i*6, wy = top+4
    return `M${wx} ${wy}h2.5v3h-2.5Z`
  }).join(' ')
  const pod = (px: number, py: number, size = 1) => <g transform={`translate(${px} ${py}) scale(${size})`}>
    <path d="M-20-4Q-26-1-21 4H-3Q3 3 3 0Q3-4-3-4Z" fill={`url(#${id}-metal)`} stroke="#7f99a2" strokeWidth=".6" />
    <ellipse cx="1" cy="0" rx="2.1" ry="3.6" fill="#163442" />
    <path d="M-21-2H-3" stroke="#fff" strokeOpacity=".7" strokeWidth=".7" />
  </g>
  return <figure className={`aircraft-art build-${build} ${wide ? 'widebody' : supersonic ? 'supersonic' : 'regional'}`} data-aircraft-type={type}>
    <svg viewBox="0 0 280 96" role="img" aria-label={`${t.name} aircraft illustration`}>
      <defs>
        <linearGradient id={`${id}-metal`} x1="0" y1="0" x2="0" y2="1" gradientUnits="objectBoundingBox">
          <stop offset="0" stopColor="#fff9da" /><stop offset=".48" stopColor="#f3f9fa" />
          <stop offset=".58" stopColor="#a3bfc9" /><stop offset="1" stopColor="#406178" />
        </linearGradient>
        <linearGradient id={`${id}-wing`} x1="0" y1="0" x2=".7" y2="1">
          <stop stopColor="#fff2ca" /><stop offset="1" stopColor="#456c86" />
        </linearGradient>
        <clipPath id={`${id}-body`}><path d={body} /></clipPath>
        <clipPath id={`${id}-tail`}><path d={tail} /></clipPath>
      </defs>
      <path className="aircraft-apron" d="M0 81H280M30 96L91 70M124 96L149 70M219 96L207 70" />
      <ellipse className="aircraft-shadow" cx="150" cy="80" rx={(262-x)*.46} ry="3.5" />
      {/* Far wing/engine are behind the fuselage; near hardware is in front. */}
      {!shell && <path d={`M${wing+22} 51L${wing-22} 34H${wing-34}L${wing-8} 55Z`} fill="#547280" stroke="#8da8b0" strokeWidth=".6" />}
      {!shell && !rear && !supersonic && <g opacity=".7">{pod(wing-9, 42, wide ? 1 : .7)}{four && pod(wing-29, 37, .7)}</g>}
      <path d={tail} className="aircraft-tail" />
      {!primer && <g clipPath={`url(#${id}-tail)`}>{mark
        ? <path d={mark} transform={`translate(${x+14.5} ${prop ? 40 : jumbo || superjumbo ? 28 : 32}) scale(${prop ? .8 : 1})`} fill={trim} fillRule="evenodd" />
        : <path d={`M${x} 40L${x+40} 24L${x+45} 30L${x+3} 48Z`} fill={trim} opacity=".8" />}</g>}
      {tTail && <path d={`M${x+5} 20L${x-7} 24H${x+30}L${x+21} 19Z`} fill="#c9d9dc" stroke="#7898a4" strokeWidth=".6" />}
      {!shell && trijet && pod(x+29, 32, .95)}
      {!shell && tTail && pod(x+26, 37, .7)}
      <path d={body} fill={`url(#${id}-metal)`} stroke="#8aa3aa" strokeWidth=".6" />
      <g clipPath={`url(#${id}-body)`}>
        {scheme === 'full' && <path d={`M${x-2} 30H270V70H${x-2}Z`} className="aircraft-paint" opacity=".86" />}
        {scheme === 'belly' && <path d={`M${x-2} ${top+8}H270V70H${x-2}Z`} className="aircraft-paint" />}
        {scheme === 'sweep' && <><path d={`M${x-2} 30H${x+58}Q${x+96} ${top+3} ${x+150} 70H${x-2}Z`} className="aircraft-paint" /><path d={`M${x+58} 30Q${x+96} ${top+3} ${x+150} 70`} fill="none" stroke={trim} strokeWidth="2.5" /></>}
        {(scheme === 'classic' || scheme === 'double') && <path d={`M${x} ${top+8}H263`} className="aircraft-stripe" strokeWidth={supersonic ? 1.5 : 2.5} />}
        {!primer && (scheme === 'double' || scheme === 'belly' || scheme === 'full') && <path d={`M${x} ${top+(scheme === 'double' ? 10.6 : 8)}H263`} stroke={trim === '#ffffff' && scheme === 'double' ? '#24405c' : trim} strokeWidth={supersonic ? 1 : 1.6} />}
        <path d={windows} className="aircraft-window" />
        {superjumbo && <path d={windows} transform="translate(0 -9)" className="aircraft-window" />}
        {jumbo && <path d="M204 39h3v3h-3Z M211 39h3v3h-3Z M218 39h3v3h-3Z" className="aircraft-window" />}
        <path d={`M${x+36} ${top+2}v${h-3}m${(226-x-36)/2} ${3-h}v${h-3}M228 ${top+2}v${h-3}`} className="aircraft-seam" />
      </g>
      <path d={jumbo ? 'M235 40L243 43L247 47H237Z' : supersonic ? 'M236 52L246 55H238Z' : `M238 ${top+2}L247 49L251 52H240Z`} className="aircraft-cockpit" />
      {!shell && <path d={supersonic ? `M206 55L69 77L151 79L224 58Z` : `M${wing+29} 57L${wing-30} 80H${wing-49}L${wing-1} 56Z`} fill={`url(#${id}-wing)`} stroke="#b9cccf" strokeWidth=".7" />}
      {!shell && <path d={`M${wing+15} 60L${wing-33} 77`} className="aircraft-seam" />}
      {!shell && winglet && <path d={`M${wing-49} 80l-2-9 6 7Z`} className="aircraft-tail" />}
      {!tTail && <path d={`M${x+33} 55L${x+3} 65H${x+18}L${x+52} 55Z`} fill={`url(#${id}-wing)`} stroke="#b9cccf" strokeWidth=".6" />}
      {shell ? <path d={`M${x+50} 63l-6 17m12-17l6 17M214 63l-6 17m12-17l6 17`} className="build-stand" /> : rear ? pod(x+41, 55, .9) : supersonic
        ? <path d="M130 70h28v6h-28Z M167 66h25v6h-25Z" fill="#537380" stroke="#b9cccf" strokeWidth=".6" />
        : <>{pod(wing+3, 68, prop ? .65 : wide ? 1.15 : .85)}{four && pod(wing-23, 75, .85)}</>}
      {!shell && prop && <g className="aircraft-prop"><path d={`M${wing+5} 56v23`} /><ellipse cx={wing+5} cy="67.5" rx="1.4" ry="11.5" /><circle cx={wing+5} cy="67.5" r="1.6" /></g>}
      <text x="104" y="17">{supersonic ? 'SUPERSONIC' : prop ? 'PROPLINER' : wide ? 'WIDEBODY' : 'JETLINER'}</text>
      <path className="aircraft-datum" d="M104 23H146M104 21v4M146 21v4" />
    </svg>
    <figcaption>{aircraftFamily(type)} · {t.seats} seats</figcaption>
  </figure>
})
