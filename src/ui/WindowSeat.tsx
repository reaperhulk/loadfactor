// The ride itself: a cabin window, the wing in your paint, and the captain.
import { useEffect, useMemo, useRef, useState } from 'react'
import { aircraftFamily, getAircraftType, isSupersonic } from '../data/aircraft'
import { getCity } from '../data/cities'
import type { GameState } from '../engine'
import { quarterOf } from '../engine/queries'
import type { OwnedAircraft, Route } from '../engine/types'
import { Dialog } from './Dialog'
import { reducedMotion } from './display'
import { EMBLEMS, PLAIN } from './livery'
import { LANDMARKS } from './posterArt'
import { PALETTES, posterFor } from './posters'
import { getLivery, getPlayerColor, viewSeat } from './session'
import { shipName } from './shipNames'
import { holdMusic, playCue } from './sounds'
import { announcement, clockText, planFlight, viewAt, type View } from './windowSeat'
import { createWindowScene, DROP, FOV, type WindowScene } from './windowScene'
import './windowSeat.css'

const TALL = 0.85, AWAY = 4 // the landmark stands taller than life, km

function Landmark({ cityId }: { cityId: string }) {
  const spec = posterFor(cityId), ink = PALETTES[spec.palette]
  return <svg viewBox="0 0 120 112" aria-hidden="true">{LANDMARKS[spec.landmark].map(([tone, d], i) => <path key={i} d={d} fill={ink[tone]} />)}</svg>
}

function Wing({ type, color }: { type: string; color: string }) {
  const { trim, emblem } = getLivery() ?? PLAIN, prop = type === 'cv240'
  const mark = EMBLEMS.find((e) => e.id === emblem)!.path
  if (isSupersonic(type)) {
    return <svg className="seat-wing" viewBox="0 0 160 100" aria-hidden="true"><path d="M160 74Q132 78 104 90L92 100H160z" fill="url(#seat-metal)" /><path d="M104 90Q132 78 160 74V76Q134 80 106 92z" fill="#fff" opacity=".5" /><Metal /></svg>
  }
  return (
    <svg className="seat-wing" viewBox="0 0 160 100" aria-hidden="true">
      <Metal />
      {prop
        ? <><path d="M160 70L70 62.500 66 64.500 160 96z" fill="url(#seat-metal)" /><path d="M128 78q-7 -8 14 -11h18v18z" fill="#5d6a72" /><path d="M160 67h-18q-12 1.500 -14 5h32z" fill={color} /></>
        : <><path d="M160 72L62 57.500 55 58 53 59.500 118 82 160 100z" fill="url(#seat-metal)" />
          <path d="M160 72L62 57.500 61 58.200 160 75z" fill="#f6f9fb" opacity=".75" />
          <path d="M58 60.800L122 80 160 95M75 60.500L70 63.500M97 64L90 70M122 68L112 77" stroke="#53616b" strokeWidth=".5" fill="none" opacity=".7" />
          <path d="M55 58L53 59.500 47.500 45 50.500 45z" fill={color} /><path d="M50.500 45L55 58 56 57.800 52 45z" fill={trim} />
          {mark && <path d={mark} fill={trim} transform="translate(51 51.500) scale(.2 .28)" />}</>}
      <circle className="seat-beacon" cx={prop ? 68 : 53.5} cy={prop ? 63 : 60} r="1" />
    </svg>
  )
}
const Metal = () => <defs><linearGradient id="seat-metal" x1="0" y1="0" x2=".7" y2="1"><stop offset="0" stopColor="#cfd8de" /><stop offset=".5" stopColor="#aab6be" /><stop offset="1" stopColor="#7f8d96" /></linearGradient></defs>

const LEAST = 360
export function WindowSeat({ state, route, plane, onClose }: { state: GameState; route: Pick<Route, 'from' | 'to' | 'lastLoadFactorBp' | 'lastPax' | 'history'>; plane: OwnedAircraft; onClose: () => void }) {
  const [back, setBack] = useState(false)
  const seat = viewSeat(), [from, to] = back ? [route.to, route.from] : [route.from, route.to]
  const flight = useMemo(() => planFlight(state, seat, plane, from, to), [state, seat, plane, from, to])
  const [still] = useState(reducedMotion)
  const canvas = useRef<HTMLCanvasElement>(null), scene = useRef<WindowScene | null>(null), pane = useRef<HTMLDivElement>(null)
  const clock = useRef(0), slider = useRef<HTMLInputElement>(null), mark = useRef<HTMLDivElement>(null)
  const [outside, setOutside] = useState<WindowScene | null>(null)
  const [ready, setReady] = useState<'loading' | 'shader' | 'plain'>('loading')
  const [playing, setPlaying] = useState(!still)
  const [leg, setLeg] = useState(0)
  const [done, setDone] = useState(false)
  const paint = useRef<() => View | null>(() => null)

  useEffect(() => {
    paint.current = () => {
      const view = viewAt(flight, clock.current), here = flight.legs[view.leg]!, box = pane.current, node = canvas.current
      if (!box || !node) return null
      scene.current?.draw({
        ...here.fix, alt: view.alt, along: view.along, cloud: view.cloud, cover: view.cover, bank: view.bank, hour: view.hour, fade: view.fade,
        season: quarterOf(state) - 1, town: here.kind === 'cruise' ? 0 : 1, rain: here.weather === 'rain' ? 1 : here.weather === 'snow' ? 2 : 0, time: clock.current,
      })
      if (slider.current) slider.current.value = String(clock.current)
      // The landmark keeps its place on the ground as the runway goes by.
      const thing = mark.current
      if (thing) {
        const east = (here.kind === 'climb' ? 0.7 : -0.7) - view.along, shown = here.kind !== 'cruise' && view.alt < 1.9
        thing.style.display = shown ? '' : 'none'
        if (shown) {
          const half = box.clientWidth / 2, a = (-view.bank * Math.PI) / 180
          const x = east / AWAY / FOV, y = -view.alt / AWAY / FOV + DROP
          thing.style.width = `${(TALL / AWAY / FOV) * half * (120 / 112)}px`
          thing.style.transform = `translate(${half + (x * Math.cos(a) - y * Math.sin(a)) * half}px, ${box.clientHeight / 2 - (x * Math.sin(a) + y * Math.cos(a)) * half}px) translate(-50%, -97%) rotate(${view.bank}deg)`
          thing.style.opacity = String(Math.min(1, (1.9 - view.alt) / 0.8) * (here.weather === 'clear' ? 0.9 : 0.7) * view.fade)
          const light = Math.max(0, Math.sin(((view.hour - 6) / 12) * Math.PI))
          thing.style.filter = `brightness(${0.45 + 0.6 * Math.min(1, light * 3)})`
        }
      }
      return view
    }
    paint.current()
  }, [flight, state, ready])

  useEffect(() => {
    let gone = false
    const node = canvas.current!
    // Keep the shape of the pane, and no more pixels than the view needs.
    const fit = () => { const w = Math.min(1100, Math.round(node.clientWidth * Math.min(2, devicePixelRatio))); if (w && node.width !== w) { node.width = w; node.height = Math.round((w * node.clientHeight) / node.clientWidth); paint.current() } }
    fit()
    const watch = new ResizeObserver(fit)
    watch.observe(node)
    createWindowScene(node).catch(() => null).then((made) => {
      if (gone) { made?.dispose(); return }
      scene.current = made
      setOutside(made)
      setReady(made ? 'shader' : 'plain')
    })
    return () => { gone = true; watch.disconnect(); scene.current?.dispose(); scene.current = null }
  }, [])

  useEffect(() => {
    if (ready === 'loading' || !playing) return
    const cabin = holdMusic()
    let frame = 0, last = performance.now(), late = 0, shown = viewAt(flight, clock.current).leg
    if (clock.current === 0) playCue('takeoff')
    const step = (now: number) => {
      const gap = now - last
      last = now
      clock.current = Math.min(flight.seconds, clock.current + Math.min(0.1, gap / 1000))
      const view = paint.current(), node = canvas.current
      // A slow machine gets a softer picture, not a slower flight.
      late = gap > 34 ? late + 1 : Math.max(0, late - 0.25)
      if (late > 6 && node && node.width > LEAST) { late = 0; node.width = Math.max(LEAST, Math.round(node.width * 0.7)); node.height = Math.round((node.width * node.clientHeight) / node.clientWidth) }
      if (view && view.leg !== shown) { shown = view.leg; setLeg(shown); if (shown === 1 || shown === flight.legs.length - 1) playCue('slots') }
      if (clock.current >= flight.seconds) { setPlaying(false); setDone(true) } else frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => { cancelAnimationFrame(frame); cabin() }
  }, [ready, playing, flight])

  const go = (at: number, play = playing) => {
    clock.current = at
    setDone(false)
    setLeg(viewAt(flight, at).leg)
    setPlaying(play)
    paint.current()
  }
  const here = flight.legs[leg]!, ship = shipName(getLivery(), plane.id)
  const words = announcement(state, seat, flight, leg, plane, route, ship, outside?.water(here.fix.lat, here.fix.lon) ?? false)
  const dark = here.hour < 6 || here.hour > 18.5
  return (
    <Dialog label={`Window seat, ${getCity(from).name} to ${getCity(to).name}`} className="gameover-overlay" testId="window-seat" onClose={onClose}>
      <div className={`cabin cabin-${aircraftFamily(plane.type)} ${dark ? 'cabin-dark' : ''}`}>
        <header>
          <div><strong>{getCity(from).name} to {getCity(to).name}</strong><span>{getAircraftType(plane.type).name}{ship && <>, <em className="ship">{ship}</em></>}</span></div>
          <button onClick={onClose} aria-label="Leave the window seat" data-testid="window-seat-close">✕</button>
        </header>
        <div className="cabin-window">
          <div className={`cabin-pane scene-${ready}`} ref={pane} data-testid="window-pane" data-ready={ready} data-leg={here.kind}>
            <canvas ref={canvas} aria-hidden="true" />
            <div className="seat-landmark" ref={mark}><Landmark cityId={here.kind === 'climb' ? from : to} /></div>
            <Wing type={plane.type} color={getPlayerColor() ?? '#d87457'} />
          </div>
        </div>
        <p className="cabin-words" aria-live="polite" data-testid="captain">{words}</p>
        <div className="cabin-strip">
          <span>{from}<small>{clockText(flight.departs)}</small></span>
          <input ref={slider} type="range" min="0" max={flight.seconds} step="0.1" defaultValue="0" aria-label="Position in the flight" onChange={(e) => go(Number(e.target.value))} />
          <span>{to}<small>{clockText(flight.arrives)}</small></span>
        </div>
        <footer>
          {/* One button all the way, so the keyboard never loses its place. */}
          <button className={done ? 'primary' : undefined} data-testid={done ? 'window-seat-back' : undefined} onClick={() => {
            if (!done) { setPlaying(!playing); return }
            setBack(!back); clock.current = 0; setLeg(0); setDone(false); setPlaying(!still)
          }}>{done ? `Fly back to ${getCity(from).name}` : playing ? 'Pause' : 'Fly'}</button>
          {done && <button onClick={() => go(0, !still)}>Again</button>}
          <button onClick={onClose}>Back to the office</button>
        </footer>
      </div>
    </Dialog>
  )
}
