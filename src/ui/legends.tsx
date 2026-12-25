// In-context legends for the game's systems — the deepest levers (hubs,
// spool-up, seasonality, marketing, hedging, slots, takeovers) each get an
// explainer next to the place they are used, plus the original pair for the
// easily-confused cabin/service tiers. Every number is read from the live
// tuning constants — a legend can never drift from the engine.

import { TITLE_FARES_BP } from '../data/titles'
import {
  CABIN_REFIT_COST_BP,
  CABIN_SEATS_BP,
  CABIN_WEIGHT,
  CABIN_YIELD_BP,
  CABIN_YIELD_BP_V5,
  CONNECT_DETOUR_MAX_BP,
  CONNECT_FARE_DISCOUNT_BP,
  CONNECT_WILLING_BP,
  DOMINANCE_PARITY_MULT_BP,
  DOMINANCE_SCRUTINY_MAX_BP,
  ENTRANT_EVERY_QUARTERS,
  GROUNDING_AGE_QUARTERS,
  GROUNDING_MAX_BP,
  GROUNDING_REPAIR_BP,
  REPUTATION_HIT_PER_GROUNDING,
  REPUTATION_RECOVERY_BP,
  RESTRUCTURE_MAX,
  HEDGE_MAX_QUARTERS,
  HEDGE_MIN_QUARTERS,
  HEDGE_PREMIUM_PER_AIRCRAFT,
  INSOLVENCY_QUARTERS_TO_FAIL,
  LOAN_AMORT_BP,
  MARKETING_BASE_PER_LEVEL,
  MARKETING_PER_ROUTE_PER_LEVEL,
  MARKETING_WEIGHT_BP_PER_LEVEL,
  ROUTE_MEMORY_QUARTERS,
  ROUTE_SPOOL_BP,
  SEASON_TOUR_BP_PER_POINT,
  SERVICE_COST_PER_PAX,
  SERVICE_LEVEL_WEIGHT,
  SLOTS_PER_GRANT,
  EXPANSION_EVERY_QUARTERS,
  TAKEOVER_PREMIUM_BP,
  MERGER_EARNINGS_QUARTERS,
  MERGER_GAP_QUARTERS,
  MERGER_SHARE_MAX_BP,
  TRANSFER_HANDLING_PER_PAX,
  HEDGE_PREMIUM_BP_OF_FUEL_V6,
} from '../data/constants'

import { STANDING_BREAK, SWEETENER_MAX } from '../data/pacts'
import { AIRPORT_PRICE_QUARTERS, AIRPORT_RESALE_BP } from '../data/airports'
import { EXEC_CANDIDATES, EXEC_REVIEW_QUARTERS, EXEC_ROLES, EXEC_SEATS, EXEC_SEVERANCE_QUARTERS, POACH_FEE_QUARTERS, EXEC_TERM_QUARTERS } from '../data/executives'
import { PROJECTS } from '../data/projects'
import { LENS_COLORS, LENS_DASH, LENS_LABELS, type LensBucket, type MapLens } from './mapStyle'

const pctFrom = (bp: number): string => {
  const delta = (bp - 10000) / 100
  return `${delta >= 0 ? '+' : '−'}${Math.abs(delta).toFixed(0)}%`
}

const CABIN_NAMES = ['Dense', 'Standard', 'Premium']
const SERVICE_NAMES = ['Basic', 'Standard', 'Premium']

export function ProjectsLegend() {
  return (
    <details className="game-legend" data-testid="projects-legend">
      <summary className="dim">What are company projects?</summary>
      <p className="dim">
        Things worth building besides routes: an engineering base, a crew academy, a home terminal, a
        cargo division, a reservations computer and a flyers’ club. Each has {PROJECTS[0]!.stages.length} stages.
        You pay for a stage up front, it opens a few quarters later, and it works for the rest of the
        career. The builders take one job at a time, so order matters: savings pay best on a big fleet,
        and nothing pays back if the career ends first. Rivals build too.
      </p>
    </details>
  )
}

export function TeamLegend({ offers = false }: { offers?: boolean }) {
  return (
    <details className="game-legend" data-testid="team-legend">
      <summary className="dim">Who should be on my team?</summary>
      <p className="dim">
        Whoever works on your biggest bill. A fuel buyer suits thirsty jets, a chief engineer an old fleet, a network
        planner a year of openings. {EXEC_ROLES.length} jobs compete for {EXEC_SEATS} seats, and {EXEC_CANDIDATES} new people look for work each year. Pay is
        set by your size on the day, so hiring before you grow is cheaper. Every {EXEC_REVIEW_QUARTERS / 4} years a member improves and pay
        is agreed again, and after {EXEC_TERM_QUARTERS / 4} years they retire. Letting someone go costs {EXEC_SEVERANCE_QUARTERS} quarters’ pay.
      </p>
      {offers && <p className="dim">
        Good people get noticed. A rival may offer one of yours a job: pay the same and they stay, or release them for{' '}
        {POACH_FEE_QUARTERS} quarters’ pay and some goodwill. Either way that rival, or somebody else, may be back in a few years.
        Airlines you have an agreement with leave your team alone.
      </p>}
    </details>
  )
}

export function ChartersLegend() {
  return (
    <details className="game-legend" data-testid="charters-legend">
      <summary className="dim">When should I take a charter?</summary>
      <p className="dim">
        When an aircraft would earn less where it is. The fee is yours to keep, since the customer buys the fuel, but the
        aircraft must come off its route first and flies nothing else until the job ends. A bigger aircraft than the job
        asks for earns no more. The board under Fleet, Charters changes every half year.
      </p>
    </details>
  )
}

export function TitlesLegend() {
  return (
    <details className="game-legend" data-testid="titles-legend">
      <summary className="dim">How do I win a title?</summary>
      <p className="dim">
        Fly the longest route, serve the most cities, carry the most passengers, run the busiest route or keep the youngest
        fleet. Each belongs to one airline, which charges {(TITLE_FARES_BP / 100).toFixed(1)}% more for every ticket until somebody
        beats it. Company, Rivals shows who holds what and exactly what it takes. The youngest fleet and the longest route are
        within reach of a small airline.
      </p>
    </details>
  )
}

export function DilemmasLegend() {
  return (
    <details className="game-legend" data-testid="dilemmas-legend">
      <summary className="dim">Who is that at my desk?</summary>
      <p className="dim">
        About once a year somebody brings a question. What you say changes how business, leisure or budget travellers think of
        you, which wins or loses share wherever a rival flies too, and wears off over a year or two. The card shows what each
        answer does, with the odds if it is a gamble. You can always say nothing.
      </p>
    </details>
  )
}

export function LandmarksLegend() {
  return (
    <details className="game-legend" data-testid="landmarks-legend">
      <summary className="dim">What do I do with all this money?</summary>
      <p className="dim">
        Give some of it away. Under Company, Projects you can give a city a landmark, from a botanical garden to the tallest
        tower in the world. It brings more travellers to that city for the rest of the career, for you and for anybody else
        who flies there. A small one in your busiest city repays its price in a few years. A great one never will, and it
        comes off your net worth, so watch the goal. What you gave is remembered when the career ends.
      </p>
    </details>
  )
}

export function AuctionsLegend() {
  return (
    <details className="game-legend" data-testid="auctions-legend">
      <summary className="dim">How much should I bid?</summary>
      <p className="dim">
        Less than it is worth to you, and more than anybody else writes. Every year and a half one thing is sold by sealed
        bid, and the winner pays what it wrote. The card on your desk says what it would earn on today’s network, who wants it
        most and who is short of cash. A rival will usually write between half and most of its worth. Every envelope is opened
        the quarter after, so you can see how close it was.
      </p>
    </details>
  )
}

export function BasesLegend() {
  return (
    <details className="game-legend" data-testid="bases-legend">
      <summary className="dim">When is a second base worth it?</summary>
      <p className="dim">
        One head office gets less efficient with every route it runs: twenty routes cost four times as much to manage as
        ten. A second base, on the Projects page, takes over the routes that touch it. It needs a real hub to run, at least
        three of your routes far from home, so plan the hub first. Below a dozen routes it seldom pays.
      </p>
    </details>
  )
}

export function PactsLegend() {
  return (
    <details className="game-legend" data-testid="pacts-legend">
      <summary className="dim">How do agreements with rivals work?</summary>
      <p className="dim">
        Every boss has an opinion of you. Flying their routes sours it, up to a point; keeping your distance, leaving
        a shared route and keeping an agreement all improve it. Each kind of agreement takes a certain opinion, more
        from some bosses than others, and money can cover the last {SWEETENER_MAX} points. If you are worth twice as much as they
        are, they ask for more. Breaking your word costs {STANDING_BREAK} points at once.
      </p>
    </details>
  )
}

export function CabinLegend({ modern = false }: { modern?: boolean }) {
  return (
    <details className="game-legend" data-testid="cabin-legend">
      <summary className="dim">What do cabin fits do?</summary>
      <p className="dim">
        The cabin is the airplane's hardware: how many seats are bolted in and what each one sells for.
        Set per airframe; a refit costs {(CABIN_REFIT_COST_BP / 100).toFixed(1)}% of list price. (Service,
        set per route, is the soft product on top.)
      </p>
      <table>
        <thead>
          <tr className="dim">
            <th>fit</th>
            <th title="seat count vs the standard layout">seats</th>
            <th title="revenue per passenger vs standard">fare/pax</th>
            <th title="how strongly this cabin attracts riders in a contested split (standard = 100)">appeal</th>
          </tr>
        </thead>
        <tbody>
          {CABIN_NAMES.map((name, i) => (
            <tr key={name}>
              <td>{name}</td>
              <td>{pctFrom(CABIN_SEATS_BP[i]!)}</td>
              <td>{pctFrom((modern ? CABIN_YIELD_BP_V5 : CABIN_YIELD_BP)[i]!)}</td>
              <td>{CABIN_WEIGHT[i]}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="hint">
        Dense packs commuters onto short trunks; premium sells space on long, rich routes. There is no
        best fit — match the airplane to its market.
      </p>
    </details>
  )
}

export function ServiceLegend() {
  return (
    <details className="game-legend" data-testid="service-legend">
      <summary className="dim">What do service tiers do?</summary>
      <p className="dim">
        Service is the soft product — meals, staffing, lounges — set per route. It costs per passenger
        carried and sways riders when a pair is contested. (Cabin fits, set per airplane, are the
        hardware underneath.)
      </p>
      <table>
        <thead>
          <tr className="dim">
            <th>tier</th>
            <th title="cost per passenger carried">cost/pax</th>
            <th title="how strongly this tier attracts riders in a contested split (basic = 100)">appeal</th>
          </tr>
        </thead>
        <tbody>
          {SERVICE_NAMES.map((name, i) => (
            <tr key={name}>
              <td>{name}</td>
              <td>${SERVICE_COST_PER_PAX[i]}</td>
              <td>{SERVICE_LEVEL_WEIGHT[i]}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="hint">
        Premium service only pays where riders exist to win — monopoly routes gain appeal nobody
        contests, but the per-passenger cost is real either way.
      </p>
    </details>
  )
}

export function HubLegend() {
  return (
    <details className="game-legend" data-testid="hub-legend">
      <summary className="dim">How do hubs and connecting traffic work?</summary>
      <p className="dim">
        When two cities you serve have no direct route between them, up to{' '}
        {(CONNECT_WILLING_BP / 100).toFixed(0)}% of that pair's demand will take a one-stop over your
        network — if both legs exist, the detour stays under {(CONNECT_DETOUR_MAX_BP / 100 - 100).toFixed(0)}%
        of the direct distance, and spare seats remain (connecting riders board strictly after direct
        ones). They pay {(CONNECT_FARE_DISCOUNT_BP / 100).toFixed(0)}% of each leg's fare, and you pay
        ${TRANSFER_HANDLING_PER_PAX}/passenger per leg in transfer handling.
      </p>
      <p className="hint">
        The glowing rings on the map are your hubs — cities where connecting passengers change planes.
        A dense star of routes from one city quietly fills seats network-wide.
      </p>
    </details>
  )
}

export function SpoolLegend() {
  return (
    <details className="game-legend" data-testid="spool-legend">
      <summary className="dim">Why do new routes ramp up?</summary>
      <p className="dim">
        A new route attaches only part of its market share while riders discover it:{' '}
        {ROUTE_SPOOL_BP.map((bp) => `${bp / 100}%`).join(' → ')} over its first{' '}
        {ROUTE_SPOOL_BP.length} quarters, then 100%. The market remembers: re-open a pair you served
        within the last {ROUTE_MEMORY_QUARTERS} quarters and it flies at full strength immediately.
      </p>
      <p className="hint">
        Budget for a soft first year on genuinely new markets — and don't judge a spooling route by
        its first quarter's numbers.
      </p>
    </details>
  )
}

export function SeasonLegend() {
  return (
    <details className="game-legend" data-testid="season-legend">
      <summary className="dim">How does seasonality work?</summary>
      <p className="dim">
        Tourist demand follows the sun: each city's demand swings by {SEASON_TOUR_BP_PER_POINT / 100}%
        per point of its tourism rating — peaking in its summer quarter (Q3 north of the equator, Q1
        south) and dipping the same amount in its winter.
      </p>
      <p className="hint">
        The 🌞/❄ icons and the season map lens show which way the calendar is leaning. Beach pairs
        whipsaw; business trunks barely notice.
      </p>
    </details>
  )
}

export function MarketingLegend() {
  return (
    <details className="game-legend" data-testid="marketing-legend">
      <summary className="dim">What does marketing do?</summary>
      <p className="dim">
        Brand spend adds +{MARKETING_WEIGHT_BP_PER_LEVEL / 100}% appeal per level to EVERY route you
        fly when a pair's demand is split between airlines. It costs ${MARKETING_BASE_PER_LEVEL}k per
        level per quarter, plus ${MARKETING_PER_ROUTE_PER_LEVEL}k per route — the bill scales with
        your network.
      </p>
      <p className="hint">
        Worth most when many of your pairs are contested; pure overhead in a monopoly. Cut it first
        when cash runs thin.
      </p>
    </details>
  )
}

export function HedgeLegend({ modern = false }: { modern?: boolean }) {
  return (
    <details className="game-legend" data-testid="hedge-legend">
      <summary className="dim">How does fuel hedging work?</summary>
      {modern ? (
        <p className="dim">
          A hedge locks the fuel price for {HEDGE_MIN_QUARTERS}–{HEDGE_MAX_QUARTERS} quarters, covering
          half your burn or all of it. The premium is {HEDGE_PREMIUM_BP_OF_FUEL_V6 / 100}% of last
          quarter's fuel bill per quarter covered, scaled by the cover. Every world event is announced a
          quarter ahead, and the fuel desk prices in half of an announced shock, so hedging before the
          headline beats hedging on it. While the hedge runs, the covered share of your fuel bill
          ignores shocks, and cheap fuel does not reach it either.
        </p>
      ) : (
        <p className="dim">
          A hedge locks today's fuel price for {HEDGE_MIN_QUARTERS}–{HEDGE_MAX_QUARTERS} quarters at a
          premium of ${HEDGE_PREMIUM_PER_AIRCRAFT}k per airframe. While it runs, oil shocks cannot touch
          your fuel bill — and cheap fuel cannot reach it either.
        </p>
      )}
      <p className="hint">
        Hedge when the index is low and the era is shock-prone (the Oil Crisis, the Low-Cost Wars).
        The premium is the insurance you pay either way.
      </p>
    </details>
  )
}

export function SharesLegend() {
  return (
    <details className="game-legend" data-testid="shares-legend">
      <summary className="dim">Is an airport share a good buy?</summary>
      <p className="dim">
        If the airport is about to get busier. Each tenth costs about {AIRPORT_PRICE_QUARTERS} quarters of its part of the takings,
        measured on the last year, so a field you are about to fill is cheap and one at its peak is not. Each tenth
        already sold makes the next one dearer, selling returns {AIRPORT_RESALE_BP / 100}% of the going price, and a crisis in the city hurts
        your share as well as your routes. Shares count toward net worth. A rival whose home you buy into will not thank you.
      </p>
    </details>
  )
}

export function SlotLegend() {
  return (
    <details className="game-legend" data-testid="slot-legend">
      <summary className="dim">How do airport slots work?</summary>
      <p className="dim">
        Routes need a slot at both endpoints, and airports are full. Capacity is not auctioned — you
        join the authority's waiting list for a fee, and lists are served in the order they were
        joined, {SLOTS_PER_GRANT} slots at a time, starting the quarter after you commit. Being early
        is the whole game: no bid jumps a queue, though whoever owns half an airport is served first there.
      </p>
      <p className="dim">
        Slots are rented, not owned. Every slot bills every quarter whether an aircraft uses it or
        not, so capacity you cannot fly is a standing cost — hand it back and the rent stops. Leaving
        a waiting list refunds the fee in full: the price of a queue that went nowhere is the
        quarters you spent in it.
      </p>
      <p className="hint">
        Airports build. Every field runs a programme roughly every {EXPANSION_EVERY_QUARTERS}{' '}
        quarters, and the date is published years ahead in the city dossier and the airports board —
        so a full airport is a schedule to plan around, not a wall.
      </p>
    </details>
  )
}

export function TakeoverLegend({ mergers = false }: { mergers?: boolean }) {
  return (
    <details className="game-legend" data-testid="takeover-legend">
      <summary className="dim">How do takeovers work?</summary>
      <p className="dim">
        A rival becomes buyable when it is DISTRESSED: insolvent last quarter, or worth a quarter of
        your airline or less. The price is {TAKEOVER_PREMIUM_BP / 100}% of its net worth, and the deal
        transfers everything — fleet, routes, slots, orders, and their debt. Rivals hunt each other
        the same way (an airline {INSOLVENCY_QUARTERS_TO_FAIL} quarters insolvent liquidates instead),
        but nobody can buy you.
      </p>
      {mergers && <p className="dim">
        A healthy airline can be bought too, if its owner likes you well enough. Call them: the price
        is its worth, {MERGER_EARNINGS_QUARTERS / 4} years of its profits and a premium. It has to be worth less than you,
        together you may carry at most {MERGER_SHARE_MAX_BP / 100}% of all passengers, and one merger needs {MERGER_GAP_QUARTERS / 4} years to settle
        before the next.
      </p>}
      <p className="hint">
        Loans amortize at {LOAN_AMORT_BP / 100}% of principal a quarter, so an acquired debt pile
        keeps draining cash long after the deal closes — price that in.
      </p>
    </details>
  )
}

export function RivalryLegend() {
  return (
    <details className="game-legend" data-testid="rivalry-legend">
      <summary className="dim">Who am I actually racing?</summary>
      <p className="dim">
        Airlines do not simply die. A failing rival restructures up to{' '}
        {RESTRUCTURE_MAX} times — creditors take a haircut, the network shrinks to its best routes,
        and it keeps racing weakened. Only after that does it liquidate, and an empty seat draws a
        brand-new carrier within a few quarters (checked every {ENTRANT_EVERY_QUARTERS}). Freshly
        capitalized entrants cannot be bought straight off the runway.
      </p>
      <p className="dim">
        And dominance has a price: hold more than{' '}
        {(DOMINANCE_PARITY_MULT_BP / 100).toFixed(0)}% of your fair share of industry seats and
        regulators start charging for it — up to {(DOMINANCE_SCRUTINY_MAX_BP / 100).toFixed(0)}% of
        revenue at full monopoly. It applies to every airline, you included.
      </p>
      <p className="hint">
        The practical read: you cannot win by killing the field and coasting. Something will always
        be coming up behind you.
      </p>
    </details>
  )
}

export function ReliabilityLegend({ modern = false }: { modern?: boolean }) {
  if (modern) return <details className="game-legend" data-testid="reliability-legend"><summary className="dim">How do maintenance and reserve cover work?</summary>
    <p className="dim">Wear follows flight hours, cycles and time since the last check. Age raises costs and repair risk gradually; maintained 15–20-year-old aircraft can remain useful. Most repairs take hours or a few days. Heavy checks take 7–10 days and are due every eight quarters or sooner with high usage.</p>
    <p className="dim">Spare hours and compatible standby aircraft cover affected trips when range, base and crew limits allow. Only uncovered passenger disruption affects reputation. Book checks and choose reserve hours in Fleet policy and aircraft details.</p>
  </details>
  return (
    <details className="game-legend" data-testid="reliability-legend">
      <summary className="dim">Why do my old planes keep breaking?</summary>
      <p className="dim">
        Past {GROUNDING_AGE_QUARTERS / 4} years an airframe can fail its checks. The risk climbs with
        every further quarter of service, up to {(GROUNDING_MAX_BP / 100).toFixed(0)}% a quarter for
        the oldest metal. A grounding costs {(GROUNDING_REPAIR_BP / 100).toFixed(0)}% of list price to
        repair, takes the aircraft out of the schedule for a quarter — and it goes on drawing crew
        salaries and ownership the whole time.
      </p>
      <p className="dim">
        Each grounding also knocks {(REPUTATION_HIT_PER_GROUNDING / 100).toFixed(1)}% off your
        operational reputation, which costs you appeal on every contested pair. Reputation heals{' '}
        {(REPUTATION_RECOVERY_BP / 100).toFixed(1)}% a quarter and can never fall far enough to be a
        death spiral.
      </p>
      <p className="hint">
        This is what makes deferring fleet renewal a gamble rather than a saving: a big old fleet
        breaks more often, and the bills arrive exactly when the schedule can least afford the gap.
      </p>
    </details>
  )
}

export interface MapOwner {
  id: number
  name: string
  color: string // CSS color; the viewer's own entry uses their livery
  you: boolean
}

export interface MapEventEntry {
  key: string
  name: string
  place: string
  good: boolean
  pct: number
}

// A lens bucket's swatch: the arc itself in miniature — its colour, its dash
// and its weight — so the key matches the map for every reader, including
// the ones who cannot tell the colours apart.
function LensSwatch({ bucket }: { bucket: LensBucket }) {
  return (
    <svg className="lens-swatch" width="22" height="8" viewBox="0 0 22 8" aria-hidden="true">
      <line
        x1="1"
        y1="4"
        x2="21"
        y2="4"
        stroke={LENS_COLORS[bucket]}
        strokeWidth={bucket === 'bad' ? 3 : 2.2}
        strokeDasharray={LENS_DASH[bucket] === 'none' ? undefined : LENS_DASH[bucket]}
      />
    </svg>
  )
}

// The map's key, under the map-colors picker: what the active lens means,
// whose network is whose (ownership lens), and which world events the halos
// on the map stand for. Kept terse — it floats over the map itself.
export function MapLegend({ lens, opportunities, owners, events }: { lens: MapLens; opportunities: number; owners: readonly MapOwner[]; events: readonly MapEventEntry[] }) {
  // The player's own network leads the key, set apart from the rivals: a
  // rival can share the player's first word ("Meridian Blue" beside
  // "Meridian Air"), so position and weight have to do the telling.
  const you = owners.filter((o) => o.you)
  const rivals = owners.filter((o) => !o.you)
  return (
    <>
      {lens === 'demand' && <span className="map-data-legend" data-testid="map-data-legend">
        <span className="opportunity-key">┅┅ {opportunities > 0 ? `${opportunities} richest unflown markets from your network — thicker is more unmet demand` : 'No unflown market reachable from your network'}</span>
      </span>}
      {(lens === 'load' || lens === 'profit' || lens === 'season') && <span className="map-data-legend lens-key" data-testid="map-data-legend">
        {(['good', 'mid', 'bad'] as const).map((b) => <span key={b} className={`lens-key-item lens-key-${b}`}>
          <LensSwatch bucket={b} />{LENS_LABELS[lens][b]}
        </span>)}
      </span>}
      {lens === 'none' && owners.length > 1 && <span className="map-data-legend map-owner-key" data-testid="map-ownership-key" aria-label="route owners">
        {[...you, ...rivals].map((o) => <span key={o.id} className={o.you ? 'owner you' : 'owner'}>
          <i className="owner-swatch" style={o.you ? undefined : { background: o.color }} aria-hidden="true" />{o.name}{o.you ? ' (you)' : ''}
        </span>)}
      </span>}
      {events.length > 0 && <span className="map-data-legend map-event-key" data-testid="map-event-legend">
        {events.map((e) => <span key={e.key} className={e.good ? 'event-key boom' : 'event-key bust'}>
          <i className="event-swatch" aria-hidden="true" />{e.name} · {e.place} <small>{e.pct > 0 ? '+' : '−'}{Math.abs(e.pct)}% demand</small>
        </span>)}
      </span>}
    </>
  )
}
