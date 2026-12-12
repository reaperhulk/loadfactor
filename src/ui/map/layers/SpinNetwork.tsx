import type { City } from '../../../data/cities'
import type { Airline } from '../../../engine'
import { rivalColor } from '../../mapStyle'
import type { GlobeView } from '../globe'
import { cachedRoutePath } from '../projection'

// A rotating globe cannot be clicked until the pointer is released. Use
// one stroke per carrier instead of rebuilding several SVG nodes per leg.
// The same projected arc cache supplies the fully interactive view at rest.
export function SpinNetwork({ airlines, player, rivals, cities, sites, network, globe, projKey }: {
  airlines: readonly Airline[]
  player: Airline
  rivals: boolean
  cities: readonly City[]
  sites: ReadonlyMap<string, {x: number; y: number}>
  network: ReadonlySet<string>
  globe: GlobeView
  projKey: string
}) {
  function paths(airline: Airline) {
    let d = ''
    for (const route of airline.routes) d += cachedRoutePath(projKey, globe, route.from, route.to)
    return d
  }
  let served = '', other = ''
  for (const city of cities) {
    const p = sites.get(city.id)
    if (!p) continue
    const mark = `M${p.x.toFixed(1)} ${p.y.toFixed(1)}h.01`
    if (network.has(city.id)) served += mark
    else other += mark
  }
  const routes = paths(player)
  return <g pointerEvents="none" aria-hidden="true" fill="none" strokeLinecap="round">
    {rivals && airlines.map(a => a !== player && <path key={a.id} d={paths(a)} stroke={rivalColor(a.id)} strokeOpacity=".8" vectorEffect="non-scaling-stroke" />)}
    <path d={routes} stroke="#061b2b" strokeWidth="4" vectorEffect="non-scaling-stroke" />
    <path d={routes} stroke="var(--livery,var(--accent))" strokeWidth="2" vectorEffect="non-scaling-stroke" />
    <path d={other} stroke="#b9d0d8" strokeWidth="5" vectorEffect="non-scaling-stroke" />
    <path d={served} stroke="#061b2b" strokeWidth="10" vectorEffect="non-scaling-stroke" />
    <path d={served} stroke="var(--livery,var(--accent))" strokeWidth="7" vectorEffect="non-scaling-stroke" />
  </g>
}
