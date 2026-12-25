// The company history, written from the record. Reads the archive of resolved
// quarters and the final books; decides nothing and invents nothing.
import { getLandmark, landmarkInText } from '../data/landmarks'
import { getTitle } from '../data/titles'
import { getAircraftType, isSupersonic, isWidebodyAircraft } from '../data/aircraft'
import { distanceKm, getCity } from '../data/cities'
import { getProject } from '../data/projects'
import { getScenario } from '../data/scenarios'
import type { GameEvent, GameState } from '../engine'
import { objectiveScoreAt, quarterOf, yearOf } from '../engine/queries'
import { count, money } from './format'
import { EVENT_NAMES } from './toasts'

export interface StoryQuarter { turn: number; events: readonly GameEvent[] }
export interface Chapter { turn: number; title: string; detail: string; tone: 'good' | 'bad' | 'plain'; weight: number }

const cityName = (id: string) => getCity(id).name

// Who led the era's own measure after each quarter, by airline id.
function leaders(state: GameState): (number | null)[] {
  const kind = getScenario(state.scenario).objective.kind
  const quarters = Math.max(...state.airlines.map((a) => a.history.length), 0)
  return Array.from({ length: quarters }, (_, i) => {
    let best: number | null = null, score = 0
    for (const a of state.airlines) {
      const at = a.history.length - (quarters - i) + 1
      if (at < 1 || (a.bankrupt && a.history[at - 1]!.netWorth === 0)) continue
      const mine = objectiveScoreAt(a, kind, at)
      if (best === null || mine > score) { best = a.id; score = mine }
    }
    return score > 0 ? best : null
  })
}

export function careerStory(state: GameState, archive: readonly StoryQuarter[], seat: number, limit = 8): Chapter[] {
  const me = state.airlines[seat]!, chapters: Chapter[] = []
  const add = (turn: number, weight: number, tone: Chapter['tone'], title: string, detail: string) => chapters.push({ turn, weight, tone, title, detail })
  const seen = new Set<string>()
  const once = (key: string) => !seen.has(key) && !!seen.add(key)
  const mine = (e: GameEvent) => 'airline' in e && e.airline === seat
  let news: string | null = null, carried = 0
  let best: { turn: number; profit: number } | null = null, worst: { turn: number; profit: number; news: string | null } | null = null
  let earned = false, lost = false
  for (const { turn, events } of archive) {
    for (const e of events) {
      if (e.type === 'world_event_started') news = EVENT_NAMES[e.eventId] ?? null
      if (e.type === 'world_event_ended') news = null
      if (e.type === 'route_result' && mine(e) && e.pax > 0 && once('flight')) {
        const route = me.routes.find((r) => r.id === e.routeId)
        add(turn, 100, 'plain', 'First flight', route ? `${cityName(route.from)} to ${cityName(route.to)}` : 'The first passengers climb aboard')
      }
      if (e.type === 'aircraft_delivered' && mine(e)) {
        const name = getAircraftType(e.aircraftType).name
        // Delivered as the year closes, before anyone else could order it.
        const next = { ...state, turn: turn + 1 }
        if (quarterOf(next) === 1 && getAircraftType(e.aircraftType).availableFrom === yearOf(next) && once('launch')) add(turn, 84, 'good', `First in the world with the ${name}`, 'The launch customer takes delivery')
        else if (isSupersonic(e.aircraftType) && once('concorde')) add(turn, 88, 'good', 'Faster than sound', `A ${name} joins the fleet`)
        else if (isWidebodyAircraft(e.aircraftType) && once('widebody')) add(turn, 62, 'plain', 'The first widebody', `A ${name} joins the fleet`)
      }
      if (e.type === 'landmark_opened' && mine(e)) add(turn, 74, 'good', `${cityName(e.city)} opens ${landmarkInText(e.landmark)}`, getLandmark(e.landmark).text)
      if (e.type === 'project_opened' && mine(e) && e.stage === 3 && once(e.project)) add(turn, 58, 'good', `The ${getProject(e.project).stages[2]!.name.toLowerCase()} opens`, `The ${getProject(e.project).name.toLowerCase()} is complete`)
      if (e.type === 'title_won' && mine(e) && once('title')) add(turn, 44, 'good', `${getTitle(e.title).name} is yours`, `${getTitle(e.title).blurb}, and the first title the airline held`)
      if (e.type === 'base_opened' && mine(e)) add(turn, 76, 'good', `A second home in ${cityName(e.city)}`, 'Another head office, and another crowd at the gate')
      if (e.type === 'airline_bankrupt' && !mine(e)) add(turn, 54, 'plain', `${state.airlines[e.airline]!.name} goes under`, 'One rival fewer in the timetable')
      if (e.type === 'aircraft_grounded' && mine(e) && once('grounded')) add(turn, 20, 'bad', 'A jet is grounded', `${money(e.repairK)} to put it right`)
      if (e.type === 'quarter_report' && mine(e)) {
        if (best === null || e.profit > best.profit) best = { turn, profit: e.profit }
        if (worst === null || e.profit < worst.profit) worst = { turn, profit: e.profit, news }
        if (e.profit < 0) lost = true
        else if (!earned) { earned = true; if (lost) add(turn, 50, 'good', 'Into the black', `The first profitable quarter, ${money(e.profit)}`) }
        const before = carried
        carried += e.pax
        for (const mark of [1_000_000, 10_000_000, 50_000_000]) if (before < mark && carried >= mark) add(turn, 40 + mark / 2_000_000, 'good', `Passenger number ${count(mark)}`, 'With flowers at the gate')
      }
    }
  }
  for (const a of state.airlines) if (a.soldTo?.airline === seat) add(a.soldTo.turn, 90, 'good', `${a.name} joins the family`, a.soldTo.merger ? `Bought in its prime for ${money(a.soldTo.priceK)}` : `Rescued for ${money(a.soldTo.priceK)}`)
  if (best && best.profit > 0) add(best.turn, 72, 'good', 'The best quarter of all', `${money(best.profit)} profit in three months`)
  if (worst && worst.profit < 0) add(worst.turn, 70, 'bad', 'The hardest quarter', `${money(-worst.profit)} lost${worst.news ? `, with the news full of the ${worst.news.toLowerCase()}` : ''}`)
  // The race: when the lead first came, and when it was last won or lost.
  const lead = leaders(state), from = Math.max(3, lead.length - me.history.length)
  const first = lead.findIndex((id, i) => i >= from && id === seat)
  if (first >= 0) add(first, 80, 'good', 'Out in front', first === from ? 'Leading from the early days' : 'The lead of the whole field, for the first time')
  for (let i = lead.length - 1; i > Math.max(from, first); i--) if ((lead[i] === seat) !== (lead[i - 1] === seat)) {
    if (lead[i] === seat) add(i, 78, 'good', 'The lead, for good', lead[i - 1] === null ? 'And never given back' : `Taken back from ${state.airlines[lead[i - 1]!]!.name}`)
    else add(i, 78, 'bad', 'The lead slips away', lead[i] === null ? 'Nobody saw it coming' : `${state.airlines[lead[i]!]!.name} goes in front, and stays there`)
    break
  }
  if (state.encore) add(getScenario(state.scenario).quarters - 1, 95, state.encore.result === 'won' ? 'good' : 'plain', `${getScenario(state.scenario).name} is ${state.encore.result === 'won' ? 'won' : 'over'}`, 'The score was settled, and the airline flew on')
  // One moment a quarter, the weightiest; then the best few, in order.
  const byTurn = new Map<number, Chapter>()
  for (const c of chapters) if ((byTurn.get(c.turn)?.weight ?? -1) < c.weight) byTurn.set(c.turn, c)
  return [...byTurn.values()].sort((a, b) => b.weight - a.weight || a.turn - b.turn).slice(0, limit).sort((a, b) => a.turn - b.turn)
}

// What the airline will be remembered as: the first line that is true of it.
export function epitaph(state: GameState, seat: number): { title: string; because: string } {
  const me = state.airlines[seat]!, field = state.airlines.filter((a) => !a.bankrupt || a.id === seat)
  const total = (id: number, f: (h: (typeof me.history)[number]) => number) => state.airlines[id]!.history.reduce((n, h) => n + f(h), 0)
  const tops = (f: (h: (typeof me.history)[number]) => number) => field.length > 1 && field.every((a) => a.id === seat || total(a.id, f) < total(seat, f))
  const pax = total(seat, (h) => h.pax), transfer = total(seat, (h) => h.transferPax ?? 0)
  const km = me.routes.length ? Math.floor(me.routes.reduce((n, r) => n + distanceKm(r.from, r.to), 0) / me.routes.length) : 0
  const built = Object.values(me.projects?.built ?? {}).reduce((n, s) => n + s, 0)
  const regions = new Set(me.routes.flatMap((r) => [getCity(r.from).region, getCity(r.to).region])).size
  if (me.bankrupt || me.cash < 0) return pax > 1_000_000 ? { title: 'The one that flew too close', because: `${count(pax)} people flew with you before the money ran out` } : { title: 'A brief flight', because: 'The money ran out before the timetable filled' }
  if (pax === 0) return { title: 'The airline that never flew', because: 'Not one passenger was carried' }
  const bought = state.airlines.filter((a) => a.soldTo?.airline === seat && a.soldTo.merger)
  if (bought.length) return { title: 'The dealmaker', because: `${bought.map((a) => a.name).join(' and ')} fly in your colours` }
  const gifts = (state.world.landmarks ?? []).filter((l) => l.giver === seat && l.opensTurn <= state.turn)
  if (gifts.length >= 3) return { title: 'The benefactor', because: `${gifts.length} cities have something to thank you for` }
  if (built >= 10) return { title: 'The builder', because: `${built} project stages opened at ${cityName(me.hq)}` }
  if ((me.bases ?? []).some((b) => b.opensTurn <= state.turn)) return { title: me.bases!.length > 1 ? 'At home everywhere' : 'The airline with two homes', because: `Run from ${[me.hq, ...me.bases!.filter((b) => b.opensTurn <= state.turn).map((b) => b.city)].map(cityName).join(' and ')}` }
  if (transfer * 20 > pax * 7) return { title: 'The great connector', because: `${Math.round((transfer * 100) / pax)}% of your passengers changed planes with you` }
  if (tops((h) => h.pax)) return { title: 'The people’s airline', because: `${count(pax)} passengers, more than anyone else` }
  if (km > 5000) return { title: 'The long-haul house', because: `An average route of ${count(km)} km` }
  if (regions >= 5) return { title: 'The world airline', because: `Routes across ${regions} regions of the world` }
  if (me.loans.length === 0 && tops((h) => h.profit)) return { title: 'The safe pair of hands', because: 'No debt, and the best profits in the field' }
  if (km > 0 && km < 1600) return { title: 'The neighbour', because: `Short hops done well, ${count(km)} km on average` }
  return { title: 'The quiet professional', because: `${count(pax)} passengers, carried without fuss` }
}
