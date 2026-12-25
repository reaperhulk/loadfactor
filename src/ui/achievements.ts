// Achievements: career milestones persisted across games. Evaluated in the
// session after every engine call — pure checks over state/events, stored as
// unlock flags in localStorage. Presentation-only; the engine knows nothing.

import { LANDMARKS } from '../data/landmarks'
import { landmarksOf } from '../engine/landmarks'
import { TITLES } from '../data/titles'
import { titlesHeld } from '../engine/titles'
import { distanceKm, getCity, pairKey } from '../data/cities'
import { getAircraftType, isSupersonic, isWidebodyAircraft } from '../data/aircraft'
import { AIRPORT_LOTS } from '../data/airports'
import { EXEC_SEATS } from '../data/executives'
import type { GameEvent, GameState } from '../engine'
import { yearAwards } from './awards'
import { netWorth, objectiveScore, quarterOf, slotCities, yearOf } from '../engine/queries'
import { medalFor } from '../data/medals'
import { getScenario, objectiveOf } from '../data/scenarios'

export interface AchievementDef {
  id: string
  icon: string
  name: string
  desc: string
  test: (state: GameState, events: GameEvent[]) => boolean
}

// The prizes just handed out, in the call that closed a calendar year.
const yearClosed = (s: GameState, events: GameEvent[]) =>
  s.turn > 0 && s.turn % 4 === 0 && events.some((e) => e.type === 'quarter_report') ? yearAwards(s, s.turn - 4) : []

export const ACHIEVEMENTS: readonly AchievementDef[] = [
  { id: 'across_regions', icon: '🌐', name: 'Beyond the horizon', desc: 'Fly a route between two world regions', test: (s) => s.airlines[0]!.routes.some((r) => r.lastPax > 0 && getCity(r.from).region !== getCity(r.to).region) },
  { id: 'widebody', icon: '🛩', name: 'The widebody era', desc: 'Operate your first widebody aircraft', test: (s) => s.airlines[0]!.fleet.some((a) => a.routeId !== null && isWidebodyAircraft(a.type)) },
  {
    id: 'first_flight',
    icon: '🛫',
    name: 'First flight',
    desc: 'Open your first route',
    test: (s) => s.airlines[0]!.routes.length >= 1,
  },
  {
    id: 'full_house',
    icon: '💺',
    name: 'Full house',
    desc: 'Fly a quarter at a 100% load factor on any route',
    test: (s) => s.airlines[0]!.routes.some((r) => r.lastCapacity > 0 && r.lastLoadFactorBp === 10000),
  },
  {
    id: 'globetrotter',
    icon: '🌍',
    name: 'Globetrotter',
    desc: 'Hold slots in 12 cities at once',
    test: (s) => slotCities(s.airlines[0]!).length >= 12,
  },
  {
    id: 'billionaire',
    icon: '💰',
    name: 'Billionaire',
    desc: 'Reach $1B net worth',
    test: (s) => netWorth(s.airlines[0]!) >= 1_000_000,
  },
  {
    id: 'concorde_club',
    icon: '🚀',
    name: 'Faster than sound',
    desc: 'Put a supersonic aircraft in your fleet',
    test: (s) => s.airlines[0]!.fleet.some((a) => isSupersonic(a.type)),
  },
  {
    id: 'war_winner',
    icon: '⚖️',
    name: 'Jumped the queue',
    desc: 'Take slots at an airport a rival had already declared for',
    // You saw the campaign announced and got your name on the list first.
    test: (_s, events) =>
      events.some(
        (e) =>
          e.type === 'slots_granted' &&
          e.airline === 0 &&
          events.some((r) => r.type === 'slot_requested' && r.airline !== 0 && r.city === e.city),
      ),
  },
  {
    id: 'oil_proof',
    icon: '🛢️',
    name: 'Shockproof',
    desc: 'Fly a profitable quarter through an oil shock',
    // Judged right after a quarter resolves, while the shock still burns.
    test: (s, events) =>
      events.some((e) => e.type === 'quarter_report' && e.airline === 0) &&
      s.world.events.some((e) => e.id === 'oil_shock') &&
      (s.airlines[0]!.history[s.airlines[0]!.history.length - 1]?.profit ?? 0) > 0,
  },
  {
    id: 'magnate',
    icon: '💼',
    name: 'Magnate',
    desc: 'Acquire a distressed rival',
    test: (_s, events) => events.some((e) => e.type === 'rival_acquired' && e.airline === 0),
  },
  {
    id: 'dealmaker',
    icon: '🖋️',
    name: 'Two names, one tail',
    desc: 'Buy a healthy rival whose owner likes you',
    test: (_s, events) => events.some((e) => e.type === 'rival_acquired' && e.airline === 0 && !!e.merger),
  },
  {
    id: 'ribbon',
    icon: '🎀',
    name: 'Cut the ribbon',
    desc: 'Finish all three stages of a company project',
    test: (s) => Object.values(s.airlines[0]!.projects?.built ?? {}).includes(3),
  },
  {
    id: 'gold_standard',
    icon: '🥇',
    name: 'Gold standard',
    desc: 'Win any career with a gold medal',
    test: (s) => !s.encore && s.phase === 'won' && medalFor(s.scenario, objectiveOf(s.scenario, s.rulesVersion).target, objectiveScore(s.airlines[0]!, getScenario(s.scenario).objective.kind)) === 'gold',
  },
  {
    id: 'handshake',
    icon: '🤝',
    name: 'Shake on it',
    desc: 'Codeshare with a rival',
    test: (s) => (s.world.pacts ?? []).some((p) => p.seat === 0 && p.kind === 'codeshare'),
  },
  {
    id: 'launch_customer',
    icon: '🍾',
    name: 'Before anyone',
    desc: 'Take delivery of an aircraft you signed for before it entered service',
    // Nobody else can have one on the first day of its first year.
    test: (s, events) => quarterOf(s) === 1 && events.some((e) => e.type === 'aircraft_delivered' && e.airline === 0 && getAircraftType(e.aircraftType).availableFrom === yearOf(s)),
  },
  {
    id: 'second_home',
    icon: '🏢',
    name: 'Second home',
    desc: 'Open a base beyond your home city',
    test: (_s, events) => events.some((e) => e.type === 'base_opened' && e.airline === 0),
  },
  {
    id: 'hard_way',
    icon: '🔥',
    name: 'The hard way',
    desc: 'Win a career against fierce rivals',
    test: (s) => !s.encore && s.phase === 'won' && s.rivalry === 'fierce',
  },
  {
    id: 'word_kept',
    icon: '🤞',
    name: 'A promise kept',
    desc: 'Win a career under a house rule',
    test: (s) => !s.encore && s.phase === 'won' && !!s.house,
  },
  {
    id: 'for_hire',
    icon: '🧳',
    name: 'For hire',
    desc: 'Fly ten charters in one career',
    test: (s) => (s.airlines[0]!.chartersFlown ?? 0) >= 10,
  },
  {
    id: 'open_door',
    icon: '🚪',
    name: 'My door is open',
    desc: 'Hear ten different questions from your own people in one career',
    test: (s) => (s.airlines[0]!.dilemmasHeard?.length ?? 0) >= 10,
  },
  {
    id: 'undisputed',
    icon: '🎗️',
    name: 'Undisputed',
    desc: 'Hold all five titles at once',
    test: (s) => titlesHeld(s, 0).length === TITLES.length,
  },
  {
    id: 'hammer',
    icon: '🔨',
    name: 'Going, going',
    desc: 'Win something at auction',
    test: (_s, events) => events.some((e) => e.type === 'lot_sold' && e.winner === 0),
  },
  {
    id: 'whisker',
    icon: '✉️',
    name: 'By a whisker',
    desc: 'Win an auction by less than 5%',
    test: (_s, events) => events.some((e) => e.type === 'lot_sold' && e.winner === 0 && e.bids.length > 1 && (e.bids[0]!.amountK - e.bids[1]!.amountK) * 20 < e.bids[0]!.amountK),
  },
  {
    id: 'patron',
    icon: '🏛️',
    name: 'Something to keep',
    desc: 'Give a city a landmark',
    test: (_s, events) => events.some((e) => e.type === 'landmark_opened' && e.airline === 0),
  },
  {
    id: 'skyline',
    icon: '🗼',
    name: 'From every window',
    desc: 'Give the world all six landmarks',
    test: (s) => landmarksOf(s, 0).filter((l) => l.opensTurn <= s.turn).length === LANDMARKS.length,
  },
  {
    id: 'landlord',
    icon: '🛂',
    name: 'Landlord',
    desc: 'Own half of an airport',
    test: (s) => s.airlines[0]!.stakes?.some((k) => k.lots >= AIRPORT_LOTS) ?? false,
  },
  {
    id: 'full_table',
    icon: '🪑',
    name: 'Every chair taken',
    desc: 'Fill all three seats on your management team',
    test: (s) => (s.airlines[0]!.team?.length ?? 0) >= EXEC_SEATS,
  },
  {
    id: 'smoke_filled',
    icon: '⚖️',
    name: 'We never met',
    desc: 'Get fined for fixing fares',
    test: (_s, events) => events.some((e) => e.type === 'cartel_fined' && e.airline === 0),
  },
  {
    id: 'ten_million',
    icon: '💐',
    name: 'Passenger ten million',
    desc: 'Carry ten million passengers in one career',
    test: (s) => s.airlines[0]!.history.reduce((n, h) => n + h.pax, 0) >= 10_000_000,
  },
  {
    id: 'first_prize',
    icon: '🥇',
    name: 'Airline of the Year',
    desc: 'Make the most profit of any airline in a calendar year',
    test: (s, events) => yearClosed(s, events).some((a) => a.id === 'profit' && a.airline === 0),
  },
  {
    id: 'clean_sweep',
    icon: '🧹',
    name: 'Clean sweep',
    desc: 'Win four annual awards in the same year',
    test: (s, events) => yearClosed(s, events).filter((a) => a.airline === 0).length >= 4,
  },
  {
    id: 'debt_free',
    icon: '🕊️',
    name: 'Owes nobody',
    desc: 'Be worth $100M without a loan to your name',
    test: (s) => s.airlines[0]!.loans.length === 0 && netWorth(s.airlines[0]!) >= 100_000,
  },
  {
    id: 'comeback',
    icon: '🐦‍🔥',
    name: 'Back from the brink',
    desc: 'Turn a profit in the quarter after running out of cash',
    test: (s, events) => {
      const [before, now] = s.airlines[0]!.history.slice(-2)
      return events.some((e) => e.type === 'quarter_report' && e.airline === 0) && !!before && !!now && before.cash < 0 && now.cash >= 0 && now.profit > 0
    },
  },
  {
    id: 'grand_hub',
    icon: '🕸️',
    name: 'Grand Central',
    desc: 'Carry 100,000 connecting passengers in a quarter',
    test: (s) => (s.airlines[0]!.history.at(-1)?.transferPax ?? 0) >= 100_000,
  },
  {
    id: 'long_haul',
    icon: '🌙',
    name: 'Two breakfasts',
    desc: 'Fly passengers on a route of 10,000 km or more',
    test: (s) => s.airlines[0]!.routes.some((r) => r.lastPax > 0 && distanceKm(r.from, r.to) >= 10_000),
  },
  {
    id: 'stood_ground',
    icon: '🛡️',
    name: 'Stood your ground',
    desc: 'Out-carry a rival on the very pair it raided',
    test: (s) => s.airlines.some((rival) => {
      const pair = rival.campaign?.kind === 'raid' && rival.campaign.target === 0 ? rival.campaign.pair : undefined
      const theirs = pair && rival.routes.find((r) => pairKey(r.from, r.to) === pair)
      const mine = pair && s.airlines[0]!.routes.find((r) => pairKey(r.from, r.to) === pair)
      return !!theirs && !!mine && theirs.lastPax > 0 && mine.lastPax > theirs.lastPax
    }),
  },
  {
    id: 'tycoon',
    icon: '🏆',
    name: 'Tycoon',
    desc: 'Win any scenario',
    test: (s) => !s.encore && s.phase === 'won',
  },
]

const KEY = 'loadfactor:achievements:v1'

export function loadAchievements(): Record<string, true> {
  try {
    const raw = localStorage.getItem(KEY)
    const parsed: unknown = raw ? JSON.parse(raw) : {}
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {}
    return Object.fromEntries(Object.entries(parsed).filter(([, unlocked]) => unlocked === true))
  } catch {
    return {}
  }
}

// Returns the defs newly unlocked by this engine result (already persisted).
export function checkAchievements(state: GameState, events: GameEvent[]): AchievementDef[] {
  const have = loadAchievements()
  const fresh = ACHIEVEMENTS.filter((a) => !have[a.id] && a.test(state, events))
  if (fresh.length === 0) return []
  try {
    for (const a of fresh) have[a.id] = true
    localStorage.setItem(KEY, JSON.stringify(have))
  } catch {
    // no storage — session-only glory
  }
  return fresh
}
