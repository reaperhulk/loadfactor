import { checkDueIn } from '../engine/operations'
import { useEffect, useState } from 'react'
import type { GameState } from '../engine'
import { isGrounded } from '../engine/queries'
import { idleSlotRent } from '../engine/slots'

const KEY = 'loadfactor:inbox:v1'
type Seen = Record<string, string[]>
function read(): Seen {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    if (value && typeof value === 'object' && !Array.isArray(value)) return Object.fromEntries(
      Object.entries(value).filter((entry): entry is [string, string[]] => Array.isArray(entry[1]) && entry[1].every((x: unknown) => typeof x === 'string')))
  } catch { /* Session-only acknowledgement when storage is unavailable. */ }
  return {}
}

// One entry per thing the Desk would raise, not one per aircraft or route: a
// badge that says eighteen every quarter says nothing. The members are part of
// the entry, so a new loss or another idle jet still counts as news.
export function inboxItems(state: GameState, seat: number, cashAfter: number): string[] {
  const a = state.airlines[seat]!
  const group = (kind: string, ids: (number | string)[]) => (ids.length ? [`${kind}-${ids.join(',')}`] : [])
  return [
    ...group('idle', a.fleet.filter((f) => f.routeId === null && !f.reserve && !isGrounded(f, state.turn)).map((f) => f.id)),
    ...group('grounded', a.fleet.filter((f) => isGrounded(f, state.turn)).map((f) => f.id)),
    ...group('loss', a.routes.filter((r) => r.lastCapacity > 0 && r.lastRevenue < r.lastCost).map((r) => r.id)),
    ...state.world.offers.filter((o) => (o.airline ?? 0) === seat).map((o) => `offer-${o.id}`),
    ...(state.auction ? [`auction-${state.auction.lot}`] : []),
    ...(a.dilemma && a.dilemma.chosen === undefined ? [`dilemma-${a.dilemma.id}`] : []),
    ...group('job-offer', (a.team ?? []).filter((e) => e.bid).map((e) => e.id)),
    ...group('check-due', a.fleet.filter((f) => a.operationsPolicy && checkDueIn(a, f, state.turn) === 0 && f.operations?.checkStart === undefined).map((f) => f.id)),
    ...((a.history.at(-1)?.operations?.affectedPassengers ?? 0) > 0 ? ['service-disruption'] : []),
    ...(cashAfter < 0 ? ['cash'] : []),
    ...(idleSlotRent(a) > 0 ? ['unused-slots'] : []),
    ...(a.fuelHedge?.quartersLeft === 1 ? ['hedge-expiry'] : []),
    // A rival's plan is news in the quarter it is announced.
    ...state.airlines.filter((r) => r.id !== seat && !r.bankrupt && r.campaign?.fromTurn === state.turn).map((r) => `campaign-${r.id}-${r.campaign!.untilTurn}`),
  ].map((id) => `${state.turn}:${id}`)
}

export function useInbox(state: GameState, seat: number, cashAfter: number, open: boolean): number {
  const [seen, setSeen] = useState(read)
  const career = `${state.scenario}:${state.seed}:${seat}`
  const signature = inboxItems(state, seat, cashAfter).sort().join('|')
  const items = signature ? signature.split('|') : []
  if (open && items.some((id) => !seen[career]?.includes(id))) {
    const keys = [...new Set([...(seen[career] ?? []).filter((id) => id.startsWith(`${state.turn}:`)), ...items])]
    setSeen(Object.fromEntries([...Object.entries(seen).filter(([key]) => key !== career).slice(-11), [career, keys]]))
  }
  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(seen)) } catch { /* session state still works */ }
  }, [seen])
  return open ? 0 : items.filter((id) => !seen[career]?.includes(id)).length
}
