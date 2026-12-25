// A city's travel poster, drawn in the flat inks of a 1950s printing shop. The
// tall sheet carries the lettering; the wide one is the same picture cropped to
// a band, for the top of a dialog or a card that has its own words.

import { useId } from 'react'
import { getCity } from '../data/cities'
import { fnv1a } from '../engine/rng'
import { FRAMES, LANDMARKS, type Part } from './posterArt'
import { PALETTES, posterFor, type Palette } from './posters'
import './poster.css'

const Parts = ({ parts, ink }: { parts: readonly Part[]; ink: Palette }) => <>{parts.map(([tone, d], i) => <path key={i} d={d} fill={ink[tone]} />)}</>

function Hills({ seed, ink }: { seed: number; ink: Palette }) {
  const h = (i: number): number => 74 + ((seed >>> (i * 4)) & 15) * 1.7
  const at = (i: number): string => `${h(i % 6)}`
  return <path fill={ink.far} opacity=".75" d={`M-160 113V${at(0)}Q-135 ${at(1)} -110 ${at(2)}${[-60, -10, 40, 90, 140, 190, 240, 290].map((x, i) => `S${x - 25} ${h((i + 3) % 6) + (i % 2 ? 6 : -6)} ${x} ${at(i + 4)}`).join('')}V113z`} />
}

function Ground({ kind, ink, seed }: { kind: string; ink: Palette; seed: number }) {
  if (kind === 'sea') {
    return <><rect x="-160" y="112" width="440" height="40" fill={ink.ground} />{[116, 121, 127, 134, 142].map((y, i) => {
      const x = (seed >>> (i * 3)) % 26
      return <g key={y} fill={ink.sun} opacity={0.5 - i * 0.06}>{[-130, -84, -30, 22, 80, 136, 190, 236].map((dx, k) => <rect key={dx} x={x + dx} y={y + (k % 3) * 0.6} width={18 + ((k * 7 + i * 5) % 19)} height="1.2" />)}</g>
    })}</>
  }
  if (kind === 'street') {
    return <><rect x="-160" y="112" width="440" height="40" fill={ink.ground} /><path d="M52 112H68L96 152H24z" fill={ink.near} />{[115, 121, 130, 142].map((y, i) => <rect key={y} x={59.4 - i * 0.4} y={y} width={1.2 + i * 0.8} height={3 + i * 1.6} fill={ink.light} />)}</>
  }
  const back = kind === 'sand' ? ink.light : kind === 'snow' ? '#f4f8fa' : ink.ground
  const front = kind === 'sand' ? ink.sun : kind === 'snow' ? '#ffffff' : ink.near
  return <><path d="M-160 112H280V152H-160z" fill={back} /><path d="M-160 118Q-90 134 -40 126Q10 112 60 124T160 118T280 122V152H-160z" fill={front} opacity={kind === 'land' ? 1 : 0.75} />{kind !== 'land' && <path d="M-160 136Q-100 144 -40 140Q30 128 80 138T160 134T280 138V152H-160z" fill={back} opacity=".8" />}</>
}

export function PosterArt({ cityId, wide = false }: { cityId: string; wide?: boolean }) {
  const id = useId()
  const spec = posterFor(cityId)
  const ink = PALETTES[spec.palette]
  const seed = fnv1a(`poster|${cityId}`)
  const sunX = 22 + (seed % 77)
  const sunY = 36 + ((seed >>> 8) % 22)
  const night = spec.palette === 'night'
  const left = (seed >>> 16) % 2 === 0
  return (
    <svg className="poster-art" viewBox={wide ? '-145 22 410 104' : '0 0 120 150'} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset=".15" stopColor={ink.sky} /><stop offset=".78" stopColor={ink.low} /></linearGradient></defs>
      <rect x="-160" width="440" height="152" fill={`url(#${id})`} />
      {!night && [30, 23].map((r, i) => <circle key={r} cx={sunX} cy={sunY} r={r} fill={ink.sun} opacity={0.13 + i * 0.1} />)}
      <circle cx={sunX} cy={sunY} r={night ? 9 : 16} fill={ink.sun} opacity={night ? 1 : 0.9} />
      {night && Array.from({ length: 44 }, (_, i) => { const s = fnv1a(`${cityId}|${i}`); return <rect key={i} x={(s % 400) - 140} y={(s >>> 9) % 74} width="1" height="1" fill={ink.sun} opacity=".8" /> })}
      <Hills seed={seed} ink={ink} />
      <Parts parts={LANDMARKS[spec.landmark]} ink={ink} />
      <Ground kind={spec.ground} ink={ink} seed={seed} />
      <Parts parts={FRAMES[spec.frame]} ink={{ ...ink, shade: ink.near }} />
      <g transform={left ? `translate(${wide ? -70 : 22} ${wide ? 50 : 24}) rotate(-14)` : `translate(${wide ? 190 : 98} ${wide ? 50 : 24}) scale(-1 1) rotate(-14)`}>
        <path d="M-60 .4L-7 -.5V.5L-60 1.4z" fill={ink.light} opacity=".7" />
        <path d="M-7 -1.2H6Q10 -1 11 .6Q9 1.6 6 1.6H-6L-9 -4H-7z M-1 .6L-6 6H-3.5L4 .8z M0 -1L-3 -4.5H-1.3L4 -1z" fill={ink.light} />
      </g>
    </svg>
  )
}

export const PosterLine = ({ cityId }: { cityId: string }) => <em>{posterFor(cityId).line}</em>

export function Poster({ cityId, airline, stamp }: { cityId: string; airline: string; stamp?: string }) {
  const city = getCity(cityId)
  const spec = posterFor(cityId)
  const ink = PALETTES[spec.palette]
  return (
    <figure className="poster" data-testid={`poster-${cityId}`}>
      <PosterArt cityId={cityId} />
      <figcaption style={{ background: ink.near, color: spec.palette === 'ice' ? '#16324a' : ink.sun }}>
        <strong style={{ fontSize: `${Math.min(12, 112 / Math.max(...city.name.split(' ').map((w) => w.length)))}cqw` }}>{city.name}</strong>
        <em>{spec.line}</em>
        <small>Fly {airline}</small>
      </figcaption>
      {stamp && <span className="poster-stamp">{stamp}</span>}
    </figure>
  )
}
