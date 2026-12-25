import type { Region } from '../data/cities'
import type { ProjectId } from '../data/projects'
import type { HouseRuleId } from '../data/houseRules'
import type { Rivalry } from '../data/rivalry'
import type { ExecRole, ExecSkill } from '../data/executives'
import type { TitleId } from '../data/titles'
import type { LotId } from '../data/auctions'
import type { LandmarkId } from '../data/landmarks'
import type { PactKind } from '../data/pacts'
import type { Rng } from './rng'

// GameState is the entire simulation. It must stay plain JSON data: no classes,
// Maps, functions, or undefined holes. JSON round-tripping mid-career is
// lossless (determinism.test.ts proves it). A full game is
// (scenario, seed, Command[]) — see PLAN.md §3.1.

export type Phase = 'planning' | 'won' | 'lost'

export interface RngStreams {
  economy: Rng
  events: Rng
  rivals: Rng
  offers: Rng
}

export interface Loan {
  id: number
  principal: number // $k
  annualRateBp: number
}

export interface OwnedAircraft {
  operations?: AircraftOperations
  secondaryRouteId?: number
  reserve?: boolean
  charter?: Charter // rules 14: out on a job; `reserve` is set along with it
  maintainedUntil?: number
  id: number
  type: string // AircraftType id
  ageQuarters: number
  routeId: number | null
  // Leased airframes cost a quarterly payment instead of capital: no resale
  // value, no ownership cost, returned (not sold) when disposed.
  leased: boolean
  // Cabin fit: 1 = high-density (more seats, less appeal), 2 = standard,
  // 3 = premium (fewer seats, more appeal and yield). Refits cost cash.
  cabin: number
  // Grounded for maintenance until this turn: the airframe still draws crew
  // salaries and ownership, it just cannot fly. Old metal breaks (F2).
  groundedUntil?: number
}

// Rules 16: a question on the desk (data/dilemmas.ts), and how it was answered.
export interface OpenDilemma { id: string; city: string; sinceTurn: number; chosen?: number; good?: boolean }
// Rules 15: who holds a title (data/titles.ts), and with what.
export interface HeldTitle { airline: number; score: number; sinceTurn: number }
// Rules 14: a whole aircraft hired by the quarter (data/charters.ts).
export interface Charter { kind: string; from: string; to: string; payK: number; untilTurn: number }
export interface AircraftOperations {
  base: string
  flightMinutes: number
  cycles: number
  sinceCheckMinutes: number
  sinceCheckCycles: number
  checkedTurn: number
  storedQuarters: number
  checkStart?: number // absolute calendar minutes
  checkEnd?: number
  repairUntil?: number
}
export interface OperationsPolicy { reserveBp: number; recovery: boolean }
export interface OperationsSummary {
  turn: number
  scheduledTrips: number
  completedTrips: number
  disruptedTrips: number
  coveredTrips: number
  charterTrips: number
  cancelledTrips: number
  affectedPassengers: number // estimate, not additional carried passengers
  repairCost: number
  checkCost: number
  recoveryCost: number
  availabilityBp: number
  routes: { routeId: number; scheduled: number; completed: number; covered: number; cancelled: number; unservedSeats: number }[]
  aircraft: { aircraftId: number; unavailableMinutes: number; flightMinutes: number; cycles: number; spareMinutes: number }[]
}

export interface AircraftOrder {
  launch?: true // rules 10: bought before the type entered service; may slip once
  slipped?: true // rules 10: a launch aircraft that already ran late
  paidK?: number // launch orders: what was actually paid, for refunds
  early?: true // rules 7: a production slot bought from an offer (counts against the order line)
  replacesAircraftId?: number
  id: number
  type: string
  quartersLeft: number
  leased: boolean
}

// A used airframe on this quarter's market: instant delivery, already aged.
export interface UsedOffer {
  id: number
  type: string
  ageQuarters: number
  price: number // $k
}

// A fuel hedge locks the airline's effective fuel index for a few quarters.
export interface FuelHedge {
  bp: number
  quartersLeft: number
  // Rules 6: share of the fuel burn the hedge covers (bp); absent = all of it.
  coverBp?: number
}

export interface RouteQuarter {
  turn: number
  pax: number
  transferPax: number // of pax, how many were connecting over a hub
  capacity: number
  loadFactorBp: number
  revenue: number // $k
  cost: number // $k
}

// Rules 6: why a route earned what it did — the pair's market and where the
// route's money went last quarter. Quarterly passengers and $k.
export interface RouteMarketResult {
  demand: number // travellers wanting this city pair at the standard fare
  carried: number // flown by anyone, direct or connecting (discounts can push this past demand)
  own: number // of them, flown on this route nonstop
  unserved: number // standard-fare demand that did not fly: priced out, or no seat left
  full: boolean // the route sold out (≥ 95%): unserved travellers are spill
}
export interface RouteCostResult { fuel: number; fees: number; flightPay: number; service: number }

export interface Route {
  lastMarket?: RouteMarketResult
  lastCostParts?: RouteCostResult
  lastSegments?: { business: number; leisure: number; budget: number }
  lastTransferRevenue?: number
  id: number
  from: string // city id, lexicographically < to
  to: string
  fareLevel: number // -2..+2
  serviceLevel: number // 1..3
  // Requested round trips per week. The schedule actually flown is
  // min(frequency, what the assigned fleet can fly) — see queries.ts.
  frequency: number
  // Last quarter's results, for the UI and bot policies.
  lastPax: number
  lastCapacity: number
  lastLoadFactorBp: number
  lastRevenue: number // $k
  lastCost: number // $k
  lastTransferPax: number
  // Rolling recent quarters (newest last, capped at ROUTE_HISTORY_QUARTERS).
  history: RouteQuarter[]
}

// A place on an airport's waiting list. The fee is paid at command time and
// refunded in full on cancellation; the queue is served in (queuedTurn,
// airline id) order, and a request holds its place until capacity exists.
export interface PendingSlotRequest {
  city: string
  fee: number // $k, already paid at command time
  queuedTurn: number
}

// Where the quarter's money went, $k. Sums exactly to QuarterStats.costs —
// every screen that explains costs draws from this, never from re-derivation.
export interface CostBreakdown {
  fuel: number
  fees: number // landing + handling
  flightPay: number // crew flight pay by block hour
  service: number // per-pax cabin service
  salaries: number // crew salaries per airframe, flying or not
  ownership: number // depreciation+insurance on owned, lease payments on leased
  maintenance: number
  admin: number // per-airframe administration
  slots: number // quarterly rent on every airport slot held
  overhead: number // airline overhead + quadratic route-count complexity
  marketing: number // brand spend (level × network size)
  interest: number
}

export interface QuarterStats {
  operations?: OperationsSummary
  turn: number
  cash: number
  revenue: number
  costs: number
  profit: number
  debtPayment?: number // principal amortized this quarter (cash out, not a cost)
  pax: number
  transferPax?: number // connecting passengers carried (hub objectives)
  capacity?: number // seats flown (cost-per-seat objectives)
  netWorth: number
  projectIncome?: number // rules 8: freight and booking income inside revenue
  charterIncome?: number // rules 14: fees for aircraft on hire, inside revenue
  lotIncome?: number // rules 18: a mail contract won at auction, inside revenue
  titleIncome?: number // rules 15: what the titles held added to ticket sales, inside revenue
  airportIncome?: number // rules 13: airport shares' part of the takings, inside revenue
  pkmM?: number // millions of passenger-kilometres, in the era scored on them
  breakdown: CostBreakdown
}

export interface PassengerPath {
  airline: number; routeIds: number[]; via: string | null; journeys: number
  pair: string; demand: number; carried: number; competing: number[]; constrained: number[]
}
export interface PassengerHistory { turn: number; journeys: number; boardings: number; own: PassengerPath[]; pathCount: number }
export interface RivalCampaign {
  kind: 'price' | 'premium' | 'defend' | 'expand' | 'recover' | 'raid'
  city: string; fromTurn: number; untilTurn: number
  evidence?: string; response?: string
  // Rules 5 raids name the market they are coming for and whose it is, so
  // the player can read the threat on the map before the first flight.
  pair?: string; target?: number
}
// Rules 8 company projects: finished stages, and the one being built.
export interface CompanyProjects {
  built: Partial<Record<ProjectId, number>>
  building?: { id: ProjectId; stage: number; opensTurn: number; cost: number }
}
// Rules 12: somebody on the management team. `id` names the market they came
// from ('<year>-<place>'), which is also what their name and face hash from.
export interface Executive { id: string; role: ExecRole; skill: ExecSkill; payK: number; sinceTurn: number; bid?: JobOffer }
// Rules 17: what a rival has offered one of your people.
export interface JobOffer { rival: number; payK: number }
// Rules 13: tenths of an airport company. `valueK` is what they would sell for,
// marked at the end of every quarter.
export interface AirportStake { city: string; lots: number; paidK: number; valueK: number }
export interface AirportBooks { last: number; average: number } // $k a quarter
export interface Airline {
  chartersTaken?: string[] // rules 14: jobs taken from the current board
  chartersFlown?: number
  dilemma?: OpenDilemma
  dilemmasHeard?: string[]
  stakes?: AirportStake[]
  team?: Executive[]
  lots?: WonLot[] // rules 18: what it won at auction and still holds
  sealedBidK?: number // rules 18: a player's bid, unopened until the quarter closes
  poachedTurn?: number // rules 17: when a rival last came for one of them
  projects?: CompanyProjects
  mergedTurn?: number // rules 11: when it last bought a healthy rival
  soldTo?: { airline: number; turn: number; priceK: number; merger: boolean } // rules 11: who owns it now
  bases?: { city: string; opensTurn: number }[] // rules 10: head offices beyond home
  standing?: number[] // rules 9, rivals only: regard for each airline by id, -100..100
  customerPreference?: { business: number; leisure: number; budget: number }
  passengerHistory?: PassengerHistory
  operationsPolicy?: OperationsPolicy
  campaign?: RivalCampaign
  hubMode?: 'flexible' | 'banked'
  id: number // index into GameState.airlines; 0 = player
  name: string
  controller: 'player' | 'rival'
  personality: string // rival archetype id ('player' for the human seat)
  hq: string
  cash: number // $k
  loans: Loan[]
  fleet: OwnedAircraft[]
  orders: AircraftOrder[]
  routes: Route[]
  slots: Record<string, number> // city id → slots held (read via sorted keys only)
  slotRequests: PendingSlotRequest[]
  // Market memory: pair key → last turn the airline flew it (stamped when a
  // route closes). Re-entry within ROUTE_MEMORY_QUARTERS skips the spool-up.
  servedUntil: Record<string, number>
  fuelHedge: FuelHedge | null
  marketing: number // brand spend level 0..MARKETING_MAX_LEVEL
  insolventQuarters: number
  bankrupt: boolean
  history: QuarterStats[]
  nextId: number // shared id counter for aircraft/orders/routes/loans
  deals?: ActiveDeal[] // accepted world offers still running
  // Operational reputation in basis points (10000 = spotless). Groundings
  // damage it and it heals slowly; it scales appeal on every contested pair,
  // so an aging fleet quietly costs market share as well as repair bills.
  reputationBp?: number
  restructures?: number // rivals only: chapter-11 rounds used (see RESTRUCTURE_MAX)
  enteredTurn?: number // set on late entrants; absent for founding airlines
  // Rivals only: the authority this carrier has announced it will queue at
  // next quarter. Campaigns are declared ahead so the player can get to the
  // waiting list first — the alternative is an ambush resolved inside a pass
  // nobody can watch.
  slotInterest?: string
}

export interface ActiveEvent {
  id: string // WorldEventDef id
  quartersLeft: number
  city: string | null
  region: Region | null
}

// A timed decision the world puts in front of the player (PLAN §2.3 / F5).
// World events are weather — they happen TO you. Offers are questions: pay
// now for a payoff later, take an asset and carry the obligation, bet on the
// fuel curve. They expire if ignored.
export type OfferKind =
  | 'capacity_commitment'
  | 'regulator_slots'
  | 'fuel_contract'
  // Rules 5 (engine/offers.ts): settle a hub strike or lose a quarter of
  // capacity there; buy a production slot that delivers next quarter; take a
  // liquidation lot of used metal before a rival does; bilateral rights that
  // keep rivals off one pair for a while.
  | 'hub_strike'
  | 'early_delivery'
  | 'fleet_sale'
  | 'route_rights'
  // Rules 6 (engine/offers.ts eventOffers): the news asks a question. Buy
  // the official-carrier deal ahead of a surge, or fly a government airlift
  // through a regional crisis at the cost of your own schedule there.
  | 'official_carrier'
  | 'airlift_contract'
  // Rules 9 (engine/pacts.ts): a rival proposes an agreement.
  | 'pact'
  // Rules 10 (engine/offers.ts launchOffers): fly a new type before anyone.
  | 'launch_customer'

export interface WorldOffer {
  airline?: number
  id: number
  kind: OfferKind
  city: string | null
  aircraftType?: string // early_delivery / fleet_sale: the metal on the table
  count?: number // fleet_sale: how many airframes
  ageQuarters?: number // fleet_sale: their age
  pair?: string // route_rights: the exclusive pair
  region?: Region | null // rules 6 event offers aimed at a region
  eventId?: string // rules 6 event offers: the announced event behind it
  incomeK?: number // airlift_contract: paid each quarter the deal runs
  capacityBp?: number // airlift_contract: share of trips in the region still flying your schedule
  rival?: number // pact: who is asking
  pact?: PactKind // pact: for what
  expiresTurn: number // decide before this turn resolves
  costK: number // paid on acceptance
  upkeepK: number // charged each quarter until untilTurn
  benefitFromTurn: number // when the upside starts (commitments pay off later)
  untilTurn: number // when the benefit and the obligation both end
  slots: number // regulator_slots: authority granted at `city`
  demandBonusBp: number // capacity_commitment: appeal on routes touching `city`
  headline: string
  detail: string
}

// An accepted offer, living on the airline until it runs out.
export interface ActiveDeal {
  offerId: number
  kind: WorldOffer['kind']
  city: string | null
  fromTurn: number // the benefit starts here (a commitment pays off later)
  untilTurn: number
  upkeepK: number
  demandBonusBp: number
  capacityBp?: number // hub_strike / airlift_contract: share of trips at `city` (or in `region`) that still fly
  pair?: string // route_rights: rivals may not open this pair while it runs
  region?: Region // rules 6: a deal aimed at a whole region
  incomeK?: number // airlift_contract: paid each quarter the deal runs
  demandBp?: number // official_carrier: extra demand on pairs touching the host
}

// Rules 18: what is under the hammer this quarter, and what somebody won.
export interface Landmark { id: LandmarkId; city: string; giver: number; opensTurn: number; costK: number }
export interface Auction { lot: LotId; reserveK: number; payK?: number }
export interface WonLot { lot: LotId; fromTurn: number; untilTurn: number; paidK: number; payK?: number }

// Rules 9: an agreement between a human airline and a rival.
export interface Pact {
  kind: PactKind
  seat: number
  rival: number
  fromTurn: number
  untilTurn: number // the first turn it no longer covers
}

export interface WorldState {
  pacts?: Pact[]
  economyBp: number // random-walk index, 10000 = neutral
  fuelBp: number // random-walk fuel price index, 10000 = baseline
  events: ActiveEvent[]
  usedMarket: UsedOffer[] // rotates deterministically each quarter
  // The macro story per resolved quarter (fuel is the EFFECTIVE index,
  // event shocks included), rolling window for the finance charts.
  indexHistory: { turn: number; economyBp: number; fuelBp: number }[]
  offers: WorldOffer[] // open questions awaiting the player's answer
  nextOfferId: number
  // Rules 6: events drawn this quarter land next quarter; until then they
  // are public news (absent under earlier rules).
  announced?: ActiveEvent[]
  // Rules 6: building programmes an airline paid to bring forward.
  terminals?: FundedTerminal[]
  landmarks?: Landmark[] // rules 19: gifts to cities, standing or being built
  // Rules 13: what airports take, for those anyone has used.
  airports?: Record<string, AirportBooks>
}

export interface FundedTerminal {
  city: string
  funder: number
  opensTurn: number // counts toward the pool from this turn
  slots: number
  cost: number
  programme?: number // rules 7: the scheduled programme this brings forward
}

export interface GameState {
  rivalry?: Rivalry // rules 13: chosen on the start screen
  house?: HouseRuleId // a promise made on the start screen (solo careers)
  winnerSeat?: number
  rulesVersion?: number
  contentVersion?: number
  scenario: string
  seed: string
  turn: number // quarters since scenario start
  phase: Phase
  rng: RngStreams
  world: WorldState
  airlines: Airline[]
  titles?: Partial<Record<TitleId, HeldTitle>> // rules 15
  auction?: Auction // rules 18
  encore?: { quarters: number; result: 'won' | 'lost' } // years flown past the era, and the verdict that stands
}

// Player actions. Serializable, validated by applyCommand; invalid commands
// reject with a command_rejected event, never throw.
export type Command =
  | { type: 'upgrade_operations' }
  | { type: 'set_operations_policy'; reserveBp: number; recovery: boolean }
  | { type: 'set_aircraft_base'; aircraftId: number; city: string }
  | { type: 'cancel_maintenance'; aircraftId: number }
  | { type: 'order_replacement'; aircraftId: number; aircraftType: string; leased: boolean }
  | { type: 'set_rotation'; aircraftId: number; secondaryRouteId: number | null }
  | { type: 'set_reserve'; aircraftId: number; reserve: boolean }
  | { type: 'plan_maintenance'; aircraftId: number; startWeek?: number }
  | { type: 'set_hub_mode'; mode: 'flexible' | 'banked' }
  | {
      type: 'open_route'
      from: string
      to: string
      // Opening a route is a real scheduling decision: it launches with a
      // specific aircraft and a weekly frequency that aircraft can fly.
      aircraftId: number
      frequency: number
      fareLevel?: number
      serviceLevel?: number
    }
  | { type: 'close_route'; routeId: number }
  | { type: 'set_fare'; routeId: number; fareLevel: number }
  | { type: 'set_service'; routeId: number; serviceLevel: number }
  | { type: 'set_frequency'; routeId: number; frequency: number }
  | { type: 'assign_aircraft'; aircraftId: number; routeId: number | null }
  | { type: 'order_aircraft'; aircraftType: string }
  | { type: 'cancel_order'; orderId: number }
  | { type: 'withdraw_order'; orderId: number }
  | { type: 'lease_aircraft'; aircraftType: string }
  | { type: 'buy_used'; offerId: number }
  | { type: 'hedge_fuel'; quarters: number; coverBp?: number }
  | { type: 'refit_cabin'; aircraftId: number; cabin: number }
  | { type: 'sell_aircraft'; aircraftId: number }
  | { type: 'set_marketing'; level: number }
  | { type: 'acquire_rival'; target: number }
  | { type: 'accept_offer'; offerId: number }
  | { type: 'decline_offer'; offerId: number }
  | { type: 'request_slots'; city: string }
  | { type: 'fund_terminal'; city: string }
  | { type: 'start_project'; project: ProjectId }
  | { type: 'found_base'; city: string }
  | { type: 'buy_airport'; city: string }
  | { type: 'sell_airport'; city: string }
  | { type: 'take_charter'; job: string; aircraftId: number }
  | { type: 'answer_dilemma'; option: number }
  | { type: 'hire_exec'; candidate: string }
  | { type: 'dismiss_exec'; exec: string }
  | { type: 'give_landmark'; landmark: LandmarkId; city: string }
  | { type: 'place_bid'; amountK: number } // 0 takes the envelope back
  | { type: 'answer_bid'; exec: string; answer: 'match' | 'release' }
  | { type: 'propose_pact'; rival: number; pact: PactKind }
  | { type: 'end_pact'; rival: number; pact: PactKind }
  | { type: 'buy_slots'; rival: number; city: string }
  | { type: 'cancel_slot_request'; city: string }
  | { type: 'release_slots'; city: string; count: number }
  | { type: 'take_loan'; amount: number }
  | { type: 'repay_loan'; loanId: number; amount: number }
  | { type: 'fly_on' }
  | { type: 'end_quarter' }

// Observable effects — the only channel out of the engine. The UI report,
// tests, and bot telemetry are all built from these.
export type GameEvent =
  | { type: 'operations_report'; airline: number; summary: OperationsSummary }
  | { type: 'operations_changed'; airline: number; detail: string }
  | { type: 'command_rejected'; airline: number; command: Command; reason: string }
  | { type: 'route_opened'; airline: number; routeId: number; from: string; to: string }
  | { type: 'route_closed'; airline: number; routeId: number }
  | { type: 'fare_set'; airline: number; routeId: number; fareLevel: number }
  | { type: 'service_set'; airline: number; routeId: number; serviceLevel: number }
  | { type: 'frequency_set'; airline: number; routeId: number; frequency: number }
  | { type: 'aircraft_assigned'; airline: number; aircraftId: number; routeId: number | null }
  | { type: 'aircraft_ordered'; airline: number; orderId: number; aircraftType: string; price: number }
  | { type: 'order_cancelled'; airline: number; orderId: number; refund: number }
  | { type: 'aircraft_leased'; airline: number; orderId: number; aircraftType: string; paymentPerQuarter: number }
  | { type: 'used_bought'; airline: number; aircraftId: number; aircraftType: string; price: number; ageQuarters: number }
  | { type: 'fuel_hedged'; airline: number; bp: number; quarters: number; premium: number; coverBp?: number }
  | { type: 'cabin_refit'; airline: number; aircraftId: number; cabin: number; cost: number }
  | { type: 'charter_taken'; airline: number; aircraftId: number; charter: Charter }
  | { type: 'charter_done'; airline: number; aircraftId: number; charter: Charter }
  | { type: 'dilemma_posted'; airline: number; dilemma: string; city: string }
  | { type: 'dilemma_answered'; airline: number; dilemma: string; option: number; good: boolean; costK: number }
  | { type: 'title_won'; airline: number; title: TitleId; score: number; from?: number }
  | { type: 'launch_slipped'; airline: number; orderId: number; aircraftType: string; quarters: number; refundK: number }
  | { type: 'aircraft_delivered'; airline: number; aircraftId: number; aircraftType: string }
  | { type: 'aircraft_sold'; airline: number; aircraftId: number; proceeds: number }
  | { type: 'marketing_set'; airline: number; level: number }
  | { type: 'slot_requested'; airline: number; city: string; fee: number; queuePosition: number }
  | { type: 'airport_expanded'; city: string; slots: number }
  | { type: 'terminal_funded'; airline: number; city: string; cost: number; slots: number; opensTurn: number }
  | { type: 'base_founded'; airline: number; city: string; cost: number; opensTurn: number }
  | { type: 'base_opened'; airline: number; city: string }
  | { type: 'airport_bought'; airline: number; city: string; lots: number; price: number }
  | { type: 'airport_sold'; airline: number; city: string; lots: number; price: number }
  | { type: 'exec_hired'; airline: number; exec: Executive }
  | { type: 'exec_review'; airline: number; exec: Executive; before: number; improved: boolean }
  | { type: 'exec_left'; airline: number; exec: Executive; cost: number; reason: 'dismissed' | 'retired' | 'poached'; to?: number }
  | { type: 'exec_bid'; airline: number; exec: Executive; bid: JobOffer }
  | { type: 'exec_kept'; airline: number; exec: Executive }
  | { type: 'landmark_given'; airline: number; landmark: LandmarkId; city: string; cost: number; opensTurn: number }
  | { type: 'landmark_opened'; airline: number; landmark: LandmarkId; city: string }
  | { type: 'lot_posted'; lot: LotId; reserveK: number }
  | { type: 'bid_placed'; airline: number; lot: LotId; amountK: number }
  | { type: 'lot_sold'; lot: LotId; winner: number | null; bids: { airline: number; amountK: number }[] }
  | { type: 'lot_over'; airline: number; lot: LotId }
  | { type: 'project_started'; airline: number; project: ProjectId; stage: number; cost: number; opensTurn: number }
  | { type: 'project_opened'; airline: number; project: ProjectId; stage: number }
  | { type: 'pact_signed'; airline: number; rival: number; pact: PactKind; untilTurn: number; priceK: number }
  | { type: 'pact_ended'; airline: number; rival: number; pact: PactKind; how: 'expired' | 'broken' | 'caught' | 'gone' }
  | { type: 'cartel_fined'; airline: number; rival: number; fineK: number }
  | { type: 'slots_bought'; airline: number; rival: number; city: string; slots: number; priceK: number }
  | { type: 'rival_acquired'; airline: number; target: number; price: number; aircraft: number; routes: number; merger?: true }
  | { type: 'slot_request_cancelled'; airline: number; city: string; refund: number }
  | { type: 'slots_released'; airline: number; city: string; slots: number }
  | { type: 'slots_granted'; airline: number; city: string; slots: number; waited: number }
  | { type: 'loan_taken'; airline: number; loanId: number; amount: number; annualRateBp: number }
  | { type: 'loan_repaid'; airline: number; loanId: number; amount: number; remaining: number }
  | { type: 'world_event_started'; eventId: string; city: string | null; region: Region | null }
  | { type: 'world_event_announced'; eventId: string; city: string | null; region: Region | null; startsTurn: number }
  | { type: 'world_event_ended'; eventId: string }
  | { type: 'aircraft_introduced'; aircraftType: string; name: string }
  | { type: 'strike_hit'; airline: number; city: string; trips: number }
  | { type: 'airlift_flown'; airline: number; city: string; trips: number }
  | { type: 'economy_updated'; economyBp: number; fuelBp: number }
  | {
      type: 'route_result'
      airline: number
      routeId: number
      pax: number
      capacity: number
      loadFactorBp: number
      transferPax: number
      revenue: number // $k
      cost: number // $k
      market?: RouteMarketResult // rules 6
      costParts?: RouteCostResult // rules 6
    }
  | {
      type: 'quarter_report'
      airline: number
      turn: number
      revenue: number
      costs: number
      profit: number
      debtPayment: number // principal amortized (cash out, not a cost)
      cash: number
      netWorth: number
      pax: number
      breakdown: CostBreakdown
    }
  | { type: 'airline_bankrupt'; airline: number }
  | { type: 'airline_restructured'; airline: number; routesClosed: number; fleetSold: number; debtWiped: number }
  | { type: 'airline_entered'; airline: number; name: string; hq: string; capitalK?: number; backed?: boolean }
  | { type: 'offer_made'; offerId: number; kind: WorldOffer['kind']; headline: string; expiresTurn: number; airline?: number }
  | { type: 'offer_accepted'; offerId: number; kind: WorldOffer['kind']; costK: number }
  | { type: 'offer_declined'; offerId: number }
  | { type: 'offer_expired'; offerId: number; headline: string; airline?: number }
  | { type: 'deal_ended'; kind: WorldOffer['kind']; city: string | null }
  | { type: 'aircraft_grounded'; airline: number; aircraftId: number; aircraftType: string; quarters: number; repairK: number }
  | { type: 'milestone_reached'; airline: number; label: string; pctOfTarget: number }
  | { type: 'game_over'; result: 'won' | 'lost'; reason: string }
  | { type: 'flew_on'; airline: number; quarters: number }
  | { type: 'encore_ended'; airline: number }

export interface EngineResult {
  state: GameState
  events: GameEvent[]
}
