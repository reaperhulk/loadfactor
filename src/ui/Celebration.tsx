import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import type { GameEvent, GameState } from '../engine/types'
import { getAircraftType } from '../data/aircraft'
import { distanceKm, getCity } from '../data/cities'
import { getLandmark, landmarkInText } from '../data/landmarks'
import { RunwayAircraft } from './RunwayAircraft'
import { playCue } from './audioScore'
import { Dialog } from './Dialog'
import { setDisplayPreferences, useDisplayPreferences, useReducedMotion } from './display'
import './celebration.css'
import './landmarks.css'

const LandmarkArt = lazy(() => import('./LandmarkArt').then((m) => ({ default: m.LandmarkArt })))

type Milestone = Extract<GameEvent, { type: 'aircraft_delivered' | 'route_opened' | 'landmark_opened' }>
type Opening = Extract<GameEvent, { type: 'landmark_opened' }>

// How long a scene plays before the report takes over, and how soon the same
// kind of scene may play again. A mature career takes sixty-odd deliveries;
// the first in a year is the moment, the rest are a toast.
export const CELEBRATION_MS = 2000
// Six in a career at the very most, and each one cost a fortune.
const LANDMARK_MS = 6000
const REPEAT_QUARTERS = 4

// Consume each engine event batch once, including batches received while
// disabled. Preferences, rerenders, loading a save and changing seats must
// never replay a previous celebration. No presentation state enters the sim.
export function useCelebration(events: GameEvent[], seat: number, planning: boolean, turn = 0) {
  const preferences = useDisplayPreferences(), reduced = useReducedMotion()
  const enabled = preferences.celebrations && !reduced && planning
  // `shown` is the last turn each kind of scene played for this seat —
  // presentation memory only, carried in state so render stays pure.
  const [observed, setObserved] = useState<{ events: GameEvent[]; seat: number; shown: Record<string, number> }>({ events, seat, shown: {} })
  const [pending, setPending] = useState<Milestone[]>([])
  if (observed.events !== events || observed.seat !== seat) {
    const shown = observed.seat === seat ? { ...observed.shown } : {}
    const fresh = enabled && observed.events !== events ? events.filter((e): e is Milestone =>
      (e.type === 'aircraft_delivered' || e.type === 'route_opened' || e.type === 'landmark_opened') && e.airline === seat) : []
    // An opening has the stage to itself; whatever else happened is a toast.
    const kinds = fresh.some((e) => e.type === 'landmark_opened') ? ['landmark_opened'] : [...new Set(fresh.map((e) => e.type))].filter((k) => turn - (shown[k] ?? -REPEAT_QUARTERS) >= REPEAT_QUARTERS)
    for (const k of kinds) shown[k] = turn
    setObserved({ events, seat, shown })
    setPending(fresh.filter((e) => (kinds as string[]).includes(e.type)))
  } else if (!enabled && pending.length) setPending([])
  const dismiss = useCallback(() => setPending([]), [])
  return { milestones: enabled ? pending : [], dismiss }
}

interface CelebrationProps {
  milestones: Milestone[]; state: GameState; onClose: () => void
  // Where the next step lives: the hint under the scene is a real link.
  onNext?: (page: 'routes' | 'fleet' | 'projects') => void
}

export function Celebration(props: CelebrationProps) {
  const opening = props.milestones.find((e): e is Opening => e.type === 'landmark_opened')
  return opening ? <LandmarkOpening {...props} event={opening} /> : <Flyby {...props} />
}

// A scene ends by itself. Returning to a hidden tab should not strand a modal
// or restart a flyby.
function useCurtain(onClose: () => void, ms: number, milestones: Milestone[]): void {
  useEffect(() => {
    const timer = window.setTimeout(onClose, ms)
    const hide = () => { if (document.hidden) onClose() }
    document.addEventListener('visibilitychange', hide)
    return () => { window.clearTimeout(timer); document.removeEventListener('visibilitychange', hide) }
  }, [onClose, ms, milestones])
}

function LandmarkOpening({ event, milestones, state, onClose, onNext }: CelebrationProps & { event: Opening }) {
  useCurtain(onClose, LANDMARK_MS, milestones)
  useEffect(() => { playCue('opening') }, [])
  const city = getCity(event.city).name, def = getLandmark(event.landmark), title = `${city} opens ${landmarkInText(event.landmark)}`
  return <Dialog label={title} className="celebration-overlay" testId="celebration" onClose={onClose}>
    <section className="celebration-card opening" onKeyDown={(e) => {
      if (e.key === ' ' && (e.target as HTMLElement).tagName !== 'BUTTON') { e.preventDefault(); onClose() }
    }}>
      <header><span className="eyebrow">A gift from {state.airlines[event.airline]!.name}</span><button autoFocus onClick={onClose} data-testid="skip-celebration">Skip animation <span aria-hidden="true">↗</span></button></header>
      <div className="celebration-scene opening-scene" aria-hidden="true">
        <Suspense fallback={null}><LandmarkArt id={event.landmark} built={0} /><div className="opening-reveal"><LandmarkArt id={event.landmark} built={1} /></div></Suspense>
        {[[18, 24], [80, 18], [34, 14], [66, 30], [50, 12], [90, 34], [9, 38]].map(([x, y], i) => <i key={x} className="firework" style={{ left: `${x}%`, top: `${y}%`, color: ['#ffd36b', '#ff8d7a', '#9fe0ff', '#c5f09a'][i % 4], animationDelay: `${2.2 + i * 0.42}s` }} />)}
      </div>
      <div className="celebration-copy"><span className="eyebrow">{def.drawBp / 100}% more travellers, for good</span><h2>{title}</h2><p>{def.text}</p>
        <div className="celebration-footer">{onNext && <button className="link-btn celebration-next" data-testid="celebration-next" onClick={() => onNext('projects')}>See your landmarks <span aria-hidden="true">→</span></button>}<button onClick={() => { setDisplayPreferences({ celebrations: false }); onClose() }}>Don’t show these again</button></div>
      </div><div className="celebration-progress" style={{ animationDuration: `${LANDMARK_MS}ms` }} aria-hidden="true" />
    </section>
  </Dialog>
}

function Flyby({ milestones, state, onClose, onNext }: CelebrationProps) {
  const event = milestones[0] as Exclude<Milestone, Opening>
  const airline = state.airlines[event.airline]!
  const delivery = event.type === 'aircraft_delivered'
  const type = delivery ? event.aircraftType : airline.fleet.find((a) => a.routeId === event.routeId)?.type ?? airline.fleet[0]?.type ?? 'caravelle'
  const title = delivery ? `${milestones.length === 1 ? 'Aircraft' : `${milestones.length} aircraft`} delivered` : 'New route opened'
  const detail = delivery
    ? [...new Set(milestones.filter((e) => e.type === 'aircraft_delivered').map((e) => getAircraftType(e.aircraftType).name))].join(' · ')
    : `${getCity(event.from).name} — ${getCity(event.to).name}`
  useCurtain(onClose, CELEBRATION_MS, milestones)
  return <Dialog label={title} className="celebration-overlay" testId="celebration" onClose={onClose}>
    <section className={`celebration-card ${delivery ? 'delivery' : 'inauguration'}`} onKeyDown={(e) => {
      if (e.key === ' ' && (e.target as HTMLElement).tagName !== 'BUTTON') { e.preventDefault(); onClose() }
    }}>
      <header><span className="eyebrow">{airline.name} · {delivery ? 'Fleet arrival' : 'Network expansion'}</span><button autoFocus onClick={onClose} data-testid="skip-celebration">Skip animation <span aria-hidden="true">↗</span></button></header>
      <div className="celebration-scene" aria-hidden="true">
        <div className="celebration-sun" /><div className="celebration-hills" />
        <div className="celebration-perspective"><div className="celebration-ground"><div className="celebration-runway" /></div></div>
        <div className="celebration-shadow" /><div className="celebration-plane"><RunwayAircraft type={type} approaching={delivery} /></div>
        <span className="celebration-scene-label">{delivery ? 'WELCOME TO THE FLEET' : `${event.from} → ${event.to}`}</span>
      </div>
      <div className="celebration-copy"><span className="eyebrow">{delivery ? 'Ready for your next chapter' : `${distanceKm(event.from, event.to).toLocaleString('en-US')} km · A new connection`}</span><h2>{title}</h2><p>{detail}</p>
        <div className="celebration-footer">{onNext
          ? <button className="link-btn celebration-next" data-testid="celebration-next" onClick={() => onNext(delivery ? 'fleet' : 'routes')}>{delivery ? 'See your aircraft in Fleet' : 'Plan aircraft and schedules in Routes'} <span aria-hidden="true">→</span></button>
          : <span>{delivery ? 'Your aircraft are ready in Fleet.' : 'Plan aircraft and schedules in Routes.'}</span>}<button onClick={() => { setDisplayPreferences({ celebrations: false }); onClose() }}>Don’t show these again</button></div>
      </div><div className="celebration-progress" aria-hidden="true" />
    </section>
  </Dialog>
}
