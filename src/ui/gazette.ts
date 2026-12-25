// The front page: the quarter as a newspaper would tell it. Reads the
// resolved quarter's events and the books; the words are picked by a stateless
// hash, so a reload prints the same paper.
import { getLandmark, landmarkInText } from '../data/landmarks'
import { lotInText } from '../data/auctions'
import { getTitle } from '../data/titles'
import { aircraftFamily, getAircraftType } from '../data/aircraft'
import { getCity, pairKey } from '../data/cities'
import { getProject } from '../data/projects'
import { getScenario } from '../data/scenarios'
import type { GameEvent, GameState } from '../engine'
import { objectiveScoreAt, quarterOf, yearOf } from '../engine/queries'
import { fnv1a } from '../engine/rng'
import { count, money } from './format'

export interface Story { key: string; weight: number; headline: string; deck: string; city?: string; aircraft?: string }
export interface FrontPage { masthead: string; date: string; price: string; lead: Story; also: Story[] }

const MASTHEADS = ['The Aviation Courier', 'The Evening Altimeter', 'The Transport Gazette', 'The Daily Windsock']

const WORLD: Record<string, readonly [string, string]> = {
  recession: ['World economy stalls', 'Travellers count their money, and airlines count their seats'],
  boom: ['Good times take off', 'Order books fill from factory gate to first class'],
  oil_shock: ['Oil price soars', 'Pump prices climb, and airlines feel it first'],
  olympics: ['{city} welcomes the Games', 'Every bed taken, every flight full'],
  expo: ['World’s Fair opens in {city}', 'Pavilions, monorails, and a queue round the block'],
  conflict: ['Conflict closes skies over {region}', 'Travellers stay at home as routes empty'],
  tourism_wave: ['Everyone is going to {region}', 'Travel agents run out of brochures'],
  travel_slump: ['Travellers stay away from {region}', 'Hotels cut rates, airlines cut losses'],
  alliance_boom: ['Business travel surges', 'Briefcases outnumber beach bags at the gate'],
  airport_works: ['Runway dug up at {city}', 'Fewer movements while the concrete sets'],
  ash_cloud: ['Ash closes the skies over {region}', 'A volcano nobody can pronounce grounds everyone'],
  controllers_strike: ['Controllers walk out across {region}', 'Passengers learn a great deal about the departure lounge'],
  hit_film: ['The film everyone saw was shot in {city}', 'Now everyone wants to stand where the kiss was'],
  world_cup: ['{region} goes football mad', 'Fans follow their teams, and their teams keep losing'],
  oil_glut: ['Oil nobody wants', 'Tankers wait offshore while fuel bills shrink'],
  currency_crisis: ['Currencies tumble', 'Holidays abroad suddenly cost a great deal more'],
}
// What comes round more than once in a career is told differently each time.
const AGAIN: Record<string, readonly (readonly [string, string])[]> = {
  recession: [['The money stops', 'First class is quiet, and the bar on the ground is not'], ['Hard times, says everyone', 'Economists agree for once, and are sorry about it']],
  boom: [['Everybody is hiring', 'And everybody they hire needs to be in another city by Tuesday'], ['The good years are back', 'Champagne sales outpace aircraft orders, narrowly']],
  oil_shock: [['Fuel bills double back', 'Accountants are seen running'], ['Oil jumps overnight', 'Airlines that bought ahead say very little, and smile']],
  oil_glut: [['Too much oil', 'The old thirsty jets get one more summer'], ['Fuel is cheap again', 'Nobody believes it will last, and everybody fills the tanks']],
  alliance_boom: [['Meetings everywhere', 'The world shakes hands, and flies there to do it']],
  tourism_wave: [['{region} is the place to be', 'Sun hats sell out in three capitals']],
  travel_slump: [['{region} falls out of fashion', 'Hoteliers wave at passing aircraft']],
  ash_cloud: [['Volcano stops the traffic in {region}', 'Stranded travellers discover the train']],
  controllers_strike: [['Towers fall silent across {region}', 'Talks continue, unlike the flights']],
  currency_crisis: [['Money is worth less this morning', 'Travellers rediscover the charms of home']],
}
const REGIONS: Record<string, string> = { na: 'North America', sa: 'South America', eu: 'Europe', af: 'Africa', me: 'the Middle East', as: 'Asia', oc: 'Oceania' }

export function frontPage(state: GameState, events: readonly GameEvent[], seat: number): FrontPage | null {
  const me = state.airlines[seat]!, now = me.history.at(-1), prev = me.history.at(-2)
  if (!now) return null
  const at = { ...state, turn: now.turn }, year = yearOf(at)
  const roll = (key: string, n: number) => fnv1a(`${state.seed}|gazette|${now.turn}|${key}`) % n
  const pick = (key: string, lines: readonly string[]) => lines[roll(key, lines.length)]!
  const name = (id: number) => state.airlines[id]?.name ?? 'A rival'
  const stories: Story[] = []
  const add = (key: string, weight: number, headline: string, deck: string, art: Pick<Story, 'city' | 'aircraft'> = {}) => stories.push({ key, weight, headline: headline[0]!.toUpperCase() + headline.slice(1), deck, ...art })
  // Only a launch customer has a type on the day it goes on sale.
  const introducedNow = (type: string) => quarterOf(state) === 1 && getAircraftType(type).availableFrom === yearOf(state)
  const pairs = new Set(me.routes.map((r) => pairKey(r.from, r.to)))
  // Airlines are bought while the quarter is planned, so read who was sold
  // from the books: the quarter's own events never mention it.
  for (const a of state.airlines) if (a.soldTo?.turn === now.turn) add('merger', 92, `${name(a.soldTo.airline)} buys ${a.name}`, a.soldTo.merger ? `A ${money(a.soldTo.priceK)} handshake, and one tail fewer at the gate` : `${money(a.soldTo.priceK)}, and the lawyers got most of it`, { city: a.hq })

  for (const e of events) {
    if (e.type === 'airline_bankrupt') add('bankrupt', e.airline === seat ? 100 : 90, `${name(e.airline)} is no more`, 'Aircraft impounded, crews paid off, last orders at the staff bar')
    else if (e.type === 'world_event_started') {
      const told = [WORLD[e.eventId], ...(AGAIN[e.eventId] ?? [])], words = told[roll('world', told.length)]
      if (words) add(`world-${e.eventId}`, 80, words[0].replace('{city}', e.city ? getCity(e.city).name : 'the airport').replace('{region}', e.region ? REGIONS[e.region] ?? 'the region' : 'the region'), words[1], e.city ? { city: e.city } : {})
    } else if (e.type === 'cartel_fined' && e.airline === seat) add('cartel', 95, 'Airlines fixed fares, inquiry finds', `${me.name} and ${name(e.rival)} fined. Neither can recall the meeting`)
    else if (e.type === 'base_opened') add(`base-${e.airline}`, e.airline === seat ? 81 : 60, `${name(e.airline)} makes a second home in ${getCity(e.city).name}`, 'Local hotels report a shortage of rooms and a surplus of accountants', { city: e.city })
    else if (e.type === 'landmark_opened') add('landmark', 91, `${getCity(e.city).name} opens ${landmarkInText(e.landmark)}`, `A gift from ${name(e.airline)}. ${getLandmark(e.landmark).text}`, { city: e.city })
    else if (e.type === 'project_opened') add(`project-${e.airline}`, e.airline === seat ? 58 : 34, `${name(e.airline)} opens its ${getProject(e.project).stages[e.stage - 1]!.name.toLowerCase()}`, pick('project', ['Ribbon cut at the second attempt', 'The mayor spoke for forty minutes', 'Band plays on despite the drizzle', 'The paint was dry in most places', 'Staff applaud, then ask where the canteen is', 'On time, on budget, and the architect is in tears']))
    else if (e.type === 'route_opened' && e.airline !== seat && pairs.has(pairKey(e.from, e.to))) add('incursion', 66, `${name(e.airline)} takes on ${me.name}`, `A second name on the board between ${getCity(e.from).name} and ${getCity(e.to).name}`, { city: e.to })
    else if (e.type === 'lot_sold' && e.winner !== null) add('lot', e.winner === seat ? 70 : 36, `${name(e.winner)} wins ${lotInText(e.lot)}`, `The envelope said ${money(e.bids[0]!.amountK)}. ${e.bids[1] ? `The next said ${money(e.bids[1].amountK)}.` : 'Nobody else had written anything.'}`)
    else if (e.type === 'title_won' && (e.airline === seat || e.from !== undefined)) add('title', e.airline === seat || e.from === seat ? 72 : 38, `${name(e.airline)} takes ${getTitle(e.title).name}`, e.from !== undefined ? pick('pennant', [`${name(e.from)} hands over the pennant, and asks for it back by spring`, `${name(e.from)} is asked to take the poster down`, `${name(e.from)} says it was never about the pennant`, `${name(e.from)} demands a recount, and gets the same number`]) : `${getTitle(e.title).blurb}, and a pennant to prove it`)
    else if (e.type === 'launch_slipped') add('slip', 79, `${getAircraftType(e.aircraftType).name} delayed`, `${name(e.airline)} must wait ${e.quarters} more quarters. The maker blames “the rivets”`, { aircraft: e.aircraftType })
    else if (e.type === 'aircraft_delivered' && e.airline === seat && introducedNow(e.aircraftType)) add('launch', 77, `${me.name} flies the first ${getAircraftType(e.aircraftType).name}`, 'Champagne on the nose wheel, and rivals watching from the terrace', { aircraft: e.aircraftType })
    else if (e.type === 'aircraft_introduced') add('type', 74, `The ${e.name} is here`, pick('type', [`${count(getAircraftType(e.aircraftType).seats)} seats, and every airline wants to be seen in one`, `${count(getAircraftType(e.aircraftType).seats)} seats. The salesmen have stopped sleeping`, `${count(getAircraftType(e.aircraftType).seats)} seats, and the hangar doors will need widening`, 'Test pilots call it “polite”. The brochure says “thrilling”']), { aircraft: e.aircraftType })
    else if (e.type === 'aircraft_delivered' && e.airline === seat && me.fleet.filter((a) => a.type === e.aircraftType).length === 1) add('delivery', 52, `${me.name} shows off its first ${aircraftFamily(e.aircraftType)}`, pick('delivery', ['Crowds at the fence, and one small boy who knew every number', 'It still smells of new carpet', 'The crew drew straws for the first flight', 'Neighbours remark that it is quieter, or louder, than the last one']), { aircraft: e.aircraftType })
  }

  // The race, on the era's own measure, before and after this quarter.
  const kind = getScenario(state.scenario).objective.kind, live = state.airlines.filter((a) => !a.bankrupt && a.history.length > 0)
  const leader = (back: number) => {
    const field = live.filter((a) => a.history.length > back)
    return field.length > 1 ? field.reduce((a, b) => objectiveScoreAt(b, kind, b.history.length - back) > objectiveScoreAt(a, kind, a.history.length - back) ? b : a) : null
  }
  const first = leader(0), before = leader(1)
  if (first && before && first.id !== before.id && me.history.length > 4) add('lead', first.id === seat || before.id === seat ? 82 : 45, `${first.name} goes in front`, `${before.name} is left looking at its tail lights`)

  // The company's own quarter.
  const older = me.history.slice(0, -1), load = now.capacity ? now.pax / now.capacity : 0
  if (now.pax > 0 && older.every((h) => h.pax === 0)) {
    const r = me.routes.find((x) => x.lastPax > 0)
    add('first', 92, `${me.name} takes to the air`, r ? `First passengers fly between ${getCity(r.from).name} and ${getCity(r.to).name}` : 'The first passengers are aboard', r ? { city: r.to } : {})
  } else if (now.profit < 0) add('loss', prev && prev.profit >= 0 ? 78 : 48, `${me.name} loses ${money(-now.profit)}`, pick('loss', ['The chairman calls it “an investment in the future”', 'Management blames the weather', 'The board meets, and the sandwiches are smaller']))
  else if (prev && prev.profit < 0 && now.profit > 0) add('black', 76, `${me.name} back in the black`, `${money(now.profit)} profit, and a sigh of relief on the top floor`)
  else if (older.length >= 4 && now.profit > Math.max(...older.map((h) => h.profit)) && now.profit * 100 > (prev?.profit ?? 0) * 110) add('record', 56, pick('record', [`Record quarter for ${me.name}`, `${me.name} has never had it so good`, `${me.name} beats its own best`, `Best yet, says ${me.name}`]),
    pick('recordDeck', [`${money(now.profit)} profit, the best in its history`, `${money(now.profit)} profit, and the finance director was seen to smile`, `${money(now.profit)} profit. The old record lasted ${older.length - older.findIndex((h) => h.profit === Math.max(...older.map((x) => x.profit)))} quarters`.replace(/lasted 1 quarters$/, 'lasted one quarter')]))
  else if (older.length >= 4 && now.pax > Math.max(...older.map((h) => h.pax)) && roll('pax', 3) === 0) add('pax', 42, `${count(now.pax)} fly with ${me.name}`, pick('paxDeck', ['More passengers than in any quarter before', 'The most it has ever carried, and it only lost one umbrella', 'A new high, and a longer queue for the coffee']))
  const best = [...me.routes].filter((r) => r.lastPax > 0).sort((a, b) => (b.lastRevenue - b.lastCost) - (a.lastRevenue - a.lastCost) || a.id - b.id)
  const feature = best.length ? best[roll('feature', Math.min(best.length, 6))]! : null
  if (feature) {
    const town = getCity(feature.to).name
    // Taken in turn, so that a one-route airline never reads the same page twice running.
    const next = (key: string, step: number, options: string[]) => options[(now.turn * step + fnv1a(`${state.seed}|${key}`)) % options.length]!
    add('feature', 20, next('head', 3, [`${town} within reach`, `A weekend in ${town}`, `Letter from ${town}`, `The road to ${town} is in the sky`, `${town}, by breakfast`,
      `What to pack for ${town}`, `${town} on a clerk’s wages`, `Lunch in ${town}`, `${town}, and how to say hello there`, `Our correspondent gets lost in ${town}`]),
      load > 0.9 ? next('full', 2, ['Not a seat to be had, our correspondent reports', 'Standing room only at the check-in desk', 'The waiting list has a waiting list', 'Our correspondent was offered twice the fare for the seat', 'Hats on laps, coats on hats'])
        : next('deck', 3, ['Our correspondent recommends the window seat', 'Our correspondent finds the coffee improving', 'Our correspondent packs too much, again', 'Room to stretch out, and nobody snored', 'The cheese course is worth the trip']), { city: feature.to })
  }
  if (!stories.length) add('quiet', 1, 'Quiet skies this quarter', 'Little to report, and the paper is thinner for it')
  const seen = new Set<string>()
  const ranked = stories.sort((a, b) => b.weight - a.weight).filter((s) => !seen.has(s.key) && !!seen.add(s.key))
  // A front page wants a picture: a story without its own borrows the feature's.
  const lead = ranked[0]!, picture = lead.city || lead.aircraft ? lead : { ...lead, city: feature?.to }
  return {
    masthead: MASTHEADS[fnv1a(`${state.seed}|masthead`) % MASTHEADS.length]!, date: `${['Spring', 'Summer', 'Autumn', 'Winter'][quarterOf(at) - 1]} ${year}`,
    price: year < 1970 ? '5¢' : year < 1980 ? '15¢' : year < 1990 ? '30¢' : year < 2000 ? '50¢' : '$1', lead: picture, also: ranked.slice(1, 3),
  }
}
