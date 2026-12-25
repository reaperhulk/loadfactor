import { landmarkInText } from '../data/landmarks'
import type { GameEvent, GameState } from '../engine'
import { lotInText } from '../data/auctions'
import { getTitle } from '../data/titles'
import { getAircraftType } from '../data/aircraft'
import { getCity, pairKey } from '../data/cities'
import { getExecRole } from '../data/executives'
import { getProject } from '../data/projects'
import { EVENT_NAMES } from './toasts'

const cancelledShareBp = (o?: { scheduledTrips: number; cancelledTrips: number }): number => o && o.scheduledTrips > 0 ? Math.floor((o.cancelledTrips * 10000) / o.scheduledTrips) : 0

// Quiet is conservative: every decision, disruption, big swing or first
// report still opens the complete report.
export function needsFullReport(state: GameState, events: GameEvent[], seat: number): boolean {
  const airline=state.airlines[seat]!, now=airline.history.at(-1), before=airline.history.at(-2)
  if (state.turn<=3 || state.phase!=='planning' || !now || !before || now.cash<0 || now.profit<0) return true
  if (Math.abs(now.profit-before.profit)>Math.max(500,Math.floor(Math.abs(before.profit)/5))) return true
  // A check or two out of hundreds of flights is routine, not news.
  if (cancelledShareBp(now.operations)>=500) return true
  const pairs=new Set(airline.routes.map(r=>pairKey(r.from,r.to)))
  const cities=new Set(airline.routes.flatMap(r=>[r.from,r.to]))
  if (state.world.offers.some(o=>(o.airline??0)===seat && o.expiresTurn<=state.turn+1)) return true
  return events.some(event=>{
    if (['game_over','offer_made','offer_expired','deal_ended','world_event_started','world_event_announced','world_event_ended','airline_bankrupt','airline_restructured','airline_entered','aircraft_introduced'].includes(event.type)) return true
    if (event.type==='strike_hit' || event.type==='airlift_flown') return event.airline===seat
    if (event.type==='route_opened') return event.airline===seat || pairs.has(pairKey(event.from,event.to))
    if (event.type==='operations_changed' && event.airline!==seat) {
      const campaign=state.airlines[event.airline]?.campaign
      return !!campaign && campaign.fromTurn===state.turn && cities.has(campaign.city)
    }
    return 'airline' in event && event.airline===seat && ['aircraft_delivered','launch_slipped','aircraft_grounded','slots_granted','milestone_reached','route_closed','command_rejected'].includes(event.type)
  })
}

// Flying on to the year's end hands the controls back the moment there is
// something to decide. Says what, or null while the quarters stay quiet.
export function whyStop(state: GameState, events: readonly GameEvent[], seat: number): string | null {
  const me = state.airlines[seat]!, now = me.history.at(-1), before = me.history.at(-2)
  if (state.phase !== 'planning' || !now) return 'the career is over'
  const mine = (e: GameEvent) => !('airline' in e) || e.airline === undefined || e.airline === seat
  const cities = new Set(me.routes.flatMap((r) => [r.from, r.to])), regions = new Set([...cities].map((c) => getCity(c).region))
  const pairs = new Set(me.routes.map((r) => pairKey(r.from, r.to)))
  if (now.cash < 0) return 'the airline is out of cash'
  if (now.profit < 0) return 'the quarter lost money'
  for (const e of events) {
    if (e.type === 'milestone_reached' && mine(e)) return 'you reached a milestone'
    if (e.type === 'offer_made' && mine(e)) return 'an offer is on your desk'
    if (e.type === 'world_event_started' || e.type === 'world_event_announced') {
      if ((!e.city && !e.region) || (e.city && cities.has(e.city)) || (e.region && regions.has(e.region))) return `the news changed: ${(EVENT_NAMES[e.eventId] ?? e.eventId).toLowerCase()}`
    }
    // A replacement flies its predecessor's route from the first day. Only an
    // aircraft with nowhere to go needs the player.
    if (e.type === 'aircraft_delivered' && mine(e) && me.fleet.some((a) => a.id === e.aircraftId && a.routeId === null)) return `a ${getAircraftType(e.aircraftType).name} arrived`
    if (e.type === 'slots_granted' && mine(e)) return `${getCity(e.city).name} granted your slots`
    if (e.type === 'landmark_opened' && mine(e)) return `${getCity(e.city).name} opened ${landmarkInText(e.landmark)}`
    if (e.type === 'project_opened' && mine(e)) return `the ${getProject(e.project).stages[e.stage - 1]!.name.toLowerCase()} opened`
    if (e.type === 'charter_done' && mine(e)) return `the charter to ${getCity(e.charter.to).name} is finished`
    if (e.type === 'title_won' && e.from === seat) return `${state.airlines[e.airline]!.name} took ${getTitle(e.title).name} from you`
    if (e.type === 'lot_posted') return `${lotInText(e.lot)} is up for auction`
    if (e.type === 'dilemma_posted' && mine(e)) return 'somebody is waiting at your desk'
    if (e.type === 'exec_bid' && mine(e)) return `${state.airlines[e.bid.rival]!.name} wants your ${getExecRole(e.exec.role).title.toLowerCase()}`
    if (e.type === 'exec_left' && mine(e)) return `your ${getExecRole(e.exec.role).title.toLowerCase()} ${e.reason === 'poached' ? 'left for a rival' : 'retired'}`
    if (e.type === 'route_opened' && e.airline !== seat && pairs.has(pairKey(e.from, e.to))) return `${state.airlines[e.airline]!.name} opened ${getCity(e.from).name} to ${getCity(e.to).name} against you`
    if (e.type === 'pact_ended' && mine(e)) return `your agreement with ${state.airlines[e.rival]!.name} ended`
    if (e.type === 'strike_hit' && mine(e)) return `a strike hit ${getCity(e.city).name}`
    if (e.type === 'deal_ended' && mine(e)) return 'a deal ran out'
    if (e.type === 'launch_slipped' && mine(e)) return `the ${getAircraftType(e.aircraftType).name} is running late`
    if (e.type === 'aircraft_introduced') return `the ${e.name} went on sale`
    if (e.type === 'airline_bankrupt') return `${state.airlines[e.airline]!.name} went under`
  }
  if (state.world.offers.some((o) => (o.airline ?? 0) === seat && o.expiresTurn <= state.turn)) return 'an offer is about to lapse'
  if (before && now.profit < before.profit - Math.max(500, Math.floor(before.profit / 4))) return 'profit fell sharply'
  if (cancelledShareBp(now.operations) >= 1000) return 'too many flights were cancelled'
  return null
}
