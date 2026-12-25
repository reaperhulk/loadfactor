import { getAircraftType } from '../data/aircraft'
import type { GameState } from '../engine'
import { AircraftArt } from './AircraftArt'
import { LiveryContext, rivalLivery } from './livery'
import './paint.css'

// A rival's biggest aircraft in its own colours.
export function RivalAircraft({ state, rivalId }: { state: GameState; rivalId: number }) {
  const rival = state.airlines[rivalId]!, livery = rivalLivery(state.seed, rival)
  const type = [...rival.fleet].sort((a, b) => getAircraftType(b.type).seats - getAircraftType(a.type).seats || a.id - b.id)[0]?.type
  if (!type) return null
  return (
    <figure className="rival-aircraft" style={{ '--livery': livery.color } as React.CSSProperties}>
      <LiveryContext value={livery}><AircraftArt type={type} /></LiveryContext>
      <figcaption>{rival.name} · {getAircraftType(type).name}</figcaption>
    </figure>
  )
}
