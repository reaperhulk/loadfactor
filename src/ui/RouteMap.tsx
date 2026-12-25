// The airline's route map, printed the way airlines hung them in ticket
// offices: the home city across the top, the network on cream paper, and the
// figures underneath. One self-contained SVG, so what is on screen is exactly
// what is saved as a picture.
import { useMemo, useRef, useState } from 'react'
import { getCity } from '../data/cities'
import { MAP_H, MAP_W, WORLD_PATH, projectLat, projectLon } from '../data/worldmap.gen'
import type { GameState } from '../engine'
import { networkCities, routeWeeklyCapacity, yearOf } from '../engine/queries'
import { announce } from './toasts'
import { count, plural } from './format'
import { PosterArt } from './Poster'
import { PALETTES, posterFor } from './posters'
import { getPlayerColor } from './session'
import { epitaph } from './story'
import './routemap.css'

const SHEET_W = 900, SHEET_H = 1200, TOP = 392, MAP = { w: SHEET_W, h: 548 }
const INK = '#26323a'

interface Label { id: string; x: number; y: number; end: boolean }

// Names go on in order of traffic; one that would land on another is left off.
export function placeLabels(cities: readonly { id: string; x: number; y: number }[], name: (id: string) => string, size: number, width: number): Label[] {
  const taken: [number, number, number, number][] = cities.map((c) => [c.x - 5, c.y - 5, c.x + 5, c.y + 5])
  const out: Label[] = []
  for (const c of cities) {
    const w = name(c.id).length * size * 0.54
    for (const end of c.x + w + 12 > width ? [true, false] : [false, true]) {
      const x0 = end ? c.x - 9 - w : c.x + 9, box: [number, number, number, number] = [x0, c.y - size * 0.7, x0 + w, c.y + size * 0.5]
      if (x0 < 4 || x0 + w > width - 4 || taken.some((t) => box[0] < t[2] && box[2] > t[0] && box[1] < t[3] && box[3] > t[1])) continue
      taken.push(box)
      out.push({ id: c.id, x: end ? c.x - 9 : c.x + 9, y: c.y + size * 0.34, end })
      break
    }
  }
  return out
}

function network(state: GameState, seat: number) {
  const me = state.airlines[seat]!
  const at = (id: string) => ({ x: projectLon(getCity(id).lon), y: projectLat(getCity(id).lat) })
  const ids = [...networkCities(me)].sort(), points = ids.map(at)
  // Frame the network in the sheet's proportions, with room for its names.
  const x0 = Math.min(...points.map((p) => p.x)), x1 = Math.max(...points.map((p) => p.x)), y0 = Math.min(...points.map((p) => p.y)), y1 = Math.max(...points.map((p) => p.y))
  const w = Math.min(MAP_W, Math.max(150, (x1 - x0) * 1.24, ((y1 - y0) * 1.36 * MAP.w) / MAP.h)), h = (w * MAP.h) / MAP.w
  const left = Math.max(0, Math.min(MAP_W - w, (x0 + x1) / 2 - w / 2)), top = h < MAP_H ? Math.max(0, Math.min(MAP_H - h, (y0 + y1) / 2 - h / 2)) : (y0 + y1) / 2 - h / 2, k = MAP.w / w
  const place = (id: string) => { const p = at(id); return { x: (p.x - left) * k, y: (p.y - top) * k } }
  const weight = new Map(ids.map((id) => [id, id === me.hq ? Infinity : 0]))
  const routes = me.routes.map((r) => {
    const a = place(r.from), b = place(r.to), dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1, lift = Math.min(90, len * 0.18) * (dx < 0 ? -1 : 1)
    const seats = routeWeeklyCapacity(me, r, state.turn)
    for (const id of [r.from, r.to]) weight.set(id, weight.get(id)! + seats)
    return { id: r.id, d: `M${a.x.toFixed(1)} ${a.y.toFixed(1)}Q${((a.x + b.x) / 2 + (dy / len) * lift).toFixed(1)} ${((a.y + b.y) / 2 - (dx / len) * lift).toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}`, w: Math.min(6, 2 + Math.sqrt(seats) / 40) }
  })
  const cities = ids.map((id) => ({ id, ...place(id) })).sort((a, b) => weight.get(b.id)! - weight.get(a.id)! || (a.id < b.id ? -1 : 1))
  return { routes, cities, land: `translate(${(-left * k).toFixed(2)} ${(-top * k).toFixed(2)}) scale(${k.toFixed(4)})`, k }
}

export function RouteMapSheet({ state, seat, ref }: { state: GameState; seat: number; ref?: React.Ref<SVGSVGElement> }) {
  const me = state.airlines[seat]!, ink = PALETTES[posterFor(me.hq).palette], color = getPlayerColor() ?? '#c2552f'
  const map = useMemo(() => network(state, seat), [state, seat])
  const size = map.cities.length > 24 ? 15 : 18
  const labels = useMemo(() => placeLabels(map.cities, (id) => getCity(id).name, size, MAP.w), [map, size])
  const pax = me.history.reduce((n, h) => n + h.pax, 0), first = me.history[0]?.turn ?? 0, legacy = epitaph(state, seat)
  const from = yearOf({ ...state, turn: first }), to = yearOf({ ...state, turn: Math.max(first, state.turn - (state.phase === 'planning' ? 0 : 1)) })
  const figures: [string, string][] = [[count(pax), 'passengers'], [String(map.cities.length), 'cities'], [String(me.routes.length), me.routes.length === 1 ? 'route' : 'routes'], [String(me.fleet.length), 'aircraft']]
  const serif = 'Georgia, "Times New Roman", serif', sans = 'Inter, "Helvetica Neue", Arial, sans-serif'
  const near = posterFor(me.hq).palette === 'ice' ? '#1d3a52' : ink.near
  return (
    <svg ref={ref} xmlns="http://www.w3.org/2000/svg" className="route-sheet" viewBox={`0 0 ${SHEET_W} ${SHEET_H}`} role="img" aria-label={`${me.name} route map: ${plural(map.cities.length, 'city', 'cities')} and ${plural(me.routes.length, 'route')}`}>
      <defs><clipPath id="sheet-map"><rect y={TOP} width={MAP.w} height={MAP.h} /></clipPath></defs>
      <rect width={SHEET_W} height={SHEET_H} fill={near} />
      <svg x="0" y="0" width={SHEET_W} height="270"><PosterArt cityId={me.hq} wide /></svg>
      <text x="40" y="338" fontFamily={serif} fontWeight="700" fontSize={Math.min(66, 820 / (me.name.length * 0.58))} fill="#fbf3df">{me.name}</text>
      <text x="42" y="372" fontFamily={sans} fontSize="17" letterSpacing="3" fill="#fbf3df" opacity=".8">{`FROM ${getCity(me.hq).name.toUpperCase()} TO THE WORLD   ${from === to ? from : `${from}–${to}`}`}</text>
      <g clipPath="url(#sheet-map)"><g transform={`translate(0 ${TOP})`}>
        <rect width={MAP.w} height={MAP.h} fill="#f2e9d3" />
        <g transform={map.land}>
          <path d={Array.from({ length: 13 }, (_, i) => `M${(i * MAP_W) / 12} -400V${MAP_H + 400}`).join('') + [-20, 0, 20, 40, 60].map((l) => `M0 ${projectLat(l)}H${MAP_W}`).join('')} fill="none" stroke="#b9ab86" strokeOpacity=".5" strokeWidth={0.9 / map.k} />
          <path d={WORLD_PATH} fill="#d8c9a3" stroke="#b9a67a" strokeWidth={1 / map.k} />
        </g>
        <g fill="none" strokeLinecap="round">
          {map.routes.map((r) => <path key={r.id} d={r.d} stroke={INK} strokeOpacity=".28" strokeWidth={r.w + 2} />)}
          {map.routes.map((r) => <path key={r.id} d={r.d} stroke={color} strokeWidth={r.w} />)}
        </g>
        {map.cities.map((c) => c.id === me.hq
          ? <path key={c.id} d="M0-11L3.2-3.6 11-3.2 5 2 6.8 9.6 0 5.4-6.8 9.6-5 2-11-3.2-3.2-3.6Z" transform={`translate(${c.x} ${c.y})`} fill={INK} stroke="#f2e9d3" strokeWidth="1.5" />
          : <circle key={c.id} cx={c.x} cy={c.y} r="4.6" fill="#f2e9d3" stroke={INK} strokeWidth="2.4" />)}
        {labels.map((l) => <text key={l.id} x={l.x} y={l.y} textAnchor={l.end ? 'end' : 'start'} fontFamily={serif} fontSize={size} fontWeight={l.id === me.hq ? 700 : 400} fill={INK} stroke="#f2e9d3" strokeWidth="4" strokeLinejoin="round" paintOrder="stroke">{getCity(l.id).name}</text>)}
      </g></g>
      <rect y={TOP} width={SHEET_W} height="6" fill={color} /><rect y={TOP + MAP.h - 6} width={SHEET_W} height="6" fill={color} />
      {figures.map(([value, label], i) => <g key={label} transform={`translate(${[42, 380, 560, 730][i]} 1020)`}><text fontFamily={serif} fontSize="46" fill="#fbf3df">{value}</text><text y="28" fontFamily={sans} fontSize="16" fill="#fbf3df" opacity=".75">{label}</text></g>)}
      {pax > 0 && <text x="42" y="1112" fontFamily={serif} fontStyle="italic" fontSize="27" fill="#fbf3df">{legacy.title}</text>}
      <text x="42" y="1160" fontFamily={sans} fontSize="14" letterSpacing="2" fill="#fbf3df" opacity=".6">LOAD FACTOR</text>
    </svg>
  )
}

async function picture(sheet: SVGSVGElement): Promise<Blob> {
  const copy = sheet.cloneNode(true) as SVGSVGElement
  copy.setAttribute('width', String(SHEET_W * 2)); copy.setAttribute('height', String(SHEET_H * 2))
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(copy)], { type: 'image/svg+xml' }))
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = SHEET_W * 2; canvas.height = SHEET_H * 2
    canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height)
    return await new Promise<Blob>((done, fail) => canvas.toBlob((b) => b ? done(b) : fail(new Error('no picture')), 'image/png'))
  } finally { URL.revokeObjectURL(url) }
}

export function RouteMap({ state, seat }: { state: GameState; seat: number }) {
  const sheet = useRef<SVGSVGElement>(null), [busy, setBusy] = useState(false)
  const save = async () => {
    if (!sheet.current || busy) return
    setBusy(true)
    try {
      const blob = await picture(sheet.current), url = URL.createObjectURL(blob), a = document.createElement('a')
      a.href = url; a.download = `${state.airlines[seat]!.name.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').toLowerCase() || 'airline'}-route-map.png`; a.click()
      setTimeout(() => URL.revokeObjectURL(url), 10_000)
      announce('Route map saved')
    } catch { announce('This browser could not draw the picture', '⚠️', 'error') } finally { setBusy(false) }
  }
  return (
    <figure className="route-map" data-testid="route-map">
      <RouteMapSheet ref={sheet} state={state} seat={seat} />
      <figcaption><button data-testid="save-route-map" data-cue="paper" disabled={busy} onClick={() => void save()}>{busy ? 'Printing…' : 'Save as a picture'}</button></figcaption>
    </figure>
  )
}
