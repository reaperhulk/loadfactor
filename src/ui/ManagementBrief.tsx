import { LANDMARKS, landmarkInText } from '../data/landmarks'
import { landmarkBlocked, landmarkCost, landmarksOf } from '../engine/landmarks'
import { routeBreaksHouse } from '../engine/houseRules'
import { expansionOptions, type ExpansionOption } from '../engine/expansion'
import { titleInReach, titleMark, titleName, titleNeeds, titleOurs } from './titleText'
import { checkDueIn } from '../engine/operations'
import { useMemo } from 'react'
import { getAircraftType } from '../data/aircraft'
import { distanceKm, getCity } from '../data/cities'
import { applyCommandBatchFor, type GameState } from '../engine'
import { EXEC_SEATS, getExecRole, SKILL_NAMES } from '../data/executives'
import { AIRPORT_LOTS, AIRPORT_MAX_CITIES } from '../data/airports'
import { airportBooks, buyLotBlocked, lotPrice, lotsHeld, stakeIncome } from '../engine/airports'
import { candidatesFor, execPay, hireBlocked } from '../engine/executives'
import { forecastExec } from '../engine/forecast'
import { execEffect } from './execText'
import { planningEvaluator, planningForecast } from './forecast'
import { mergePlanningCommands, usePlanningCommands } from './planningDrafts'
import { idleSlotRent } from '../engine/slots'
import { estimateAircraftQuarterCost, estimateWeeklySeats, pairWeeklyDemand } from '../engine/market'
import { cabinSeats, isGrounded, roundTripsPerWeek, slotsFree } from '../engine/queries'
import { viewSeat } from './session'
import { money, plural, tone } from './format'
import { campaignTitle, execPerson } from './bosses'
import { PosterBand } from './PosterBand'
import { getProject } from '../data/projects'
import { baseCost } from '../engine/bases'
import { projectCommands } from '../engine/policy'
import { projectCost, projectStage } from '../engine/projects'
import { pactQuote } from '../engine/pacts'
import { charterBlocked, charterBoard } from '../engine/charters'
import { getEventDef } from '../data/events'
import { eventImpact } from './toasts'

type BriefTab = 'routes' | 'fleet' | 'finance' | 'rivals' | 'airports' | 'projects' | 'team' | 'charters'

// A campaign's remaining run in words: never "0 quarters remaining".
export function campaignLeft(quarters: number): string {
  if (quarters <= 0) return 'ends this quarter'
  return quarters === 1 ? '1 quarter to run' : `${quarters} quarters to run`
}

type Hedge = { quartersLeft: number; coverBp?: number } | null | undefined
// A hedge protects next quarter's bill only if it is still running then.
export function hedgeCovers(hedge: Hedge): boolean {
  return !!hedge && hedge.quartersLeft > 1
}

// What to do about an announced fuel shock depends on the hedge already in
// place: "Hedge now" is wrong advice when the fuel bill is already locked.
export function fuelAdvice(hedge: Hedge): string {
  if (hedgeCovers(hedge)) {
    const partial = hedge!.coverBp !== undefined && hedge!.coverBp < 10000
    return partial
      ? `Your hedge locks ${hedge!.coverBp! / 100}% of your fuel for ${hedge!.quartersLeft} more quarters; the rest rides the shock. Trim thin routes or keep extra cash.`
      : `Your fuel hedge covers the shock for ${hedge!.quartersLeft} more quarters. Plan for the bill when it expires.`
  }
  if (hedge) return 'Your hedge expires as the shock lands. Hedge again (the desk has priced in half of it), trim thin routes, or keep extra cash.'
  return 'Hedge now (the desk has priced in half of it), trim thin routes, or keep extra cash.'
}
export function ManagementBrief({ state, onTab, onInspect, onPlan, onAircraft }: { state: GameState; onTab: (tab: BriefTab) => void; onAircraft: (id: number) => void; onInspect: (routeId: number) => void; onPlan: (from: string, to: string, preset?: Pick<ExpansionOption, 'aircraftId' | 'frequency'>) => void }) {
  const seat = viewSeat(), draft=usePlanningCommands()
  const { forecast, firstFlights } = useMemo(() => {
    const firstPlan=draft.length && state.airlines[seat]!.routes.length===0 ? applyCommandBatchFor(state,draft.map(command=>({seat,command}))).state : state
    const a = firstPlan.airlines[seat]!
    const evaluate=planningEvaluator(state,seat), forecast=evaluate(draft)
    const idle = a.fleet.find((f) => f.routeId === null && !f.reserve && !isGrounded(f, state.turn))
    const candidates = a.routes.length === 0 && idle ? Object.keys(a.slots).filter((to) => to !== a.hq && !routeBreaksHouse(seat === 0 ? state.house : undefined, a.hq, a.hq, to) && slotsFree(a, to) > 0 && distanceKm(a.hq, to) <= getAircraftType(idle.type).rangeKm)
      .sort((x, y) => pairWeeklyDemand(state, a.hq, y) - pairWeeklyDemand(state, a.hq, x)).slice(0, 2) : []
    const firstFlights = candidates.map((to) => {
      const km = distanceKm(a.hq, to)
      const launch = a.fleet.filter((f) => f.routeId === null && !f.reserve && !isGrounded(f, state.turn) && getAircraftType(f.type).rangeKm >= km).sort((x,y) => {
        const perSeat = (f: typeof x) => Math.floor(estimateAircraftQuarterCost(state, f.type, km) * 1000 / Math.max(1, estimateWeeklySeats(f.type, km) * 13))
        return perSeat(x)-perSeat(y) || x.id-y.id
      })[0]!
      const frequency = Math.max(1, Math.min(roundTripsPerWeek(launch.type, distanceKm(a.hq, to), a.operationsPolicy?.reserveBp ?? 0), Math.ceil(pairWeeklyDemand(state, a.hq, to) * 0.7 / (cabinSeats(launch.type, launch.cabin) * 2))))
      const quote = evaluate(mergePlanningCommands(draft,[{ type: 'open_route', from: a.hq, to, aircraftId: launch.id, frequency }]))
      return { from: a.hq, to, quote, preset: { aircraftId: launch.id, frequency } }
    }).filter((choice) => choice.quote.errors.length === 0)
    return { forecast, firstFlights }
  }, [state, seat, draft])
  // Rules 12: the best person looking for work, while there is a chair for them.
  const hire = useMemo(() => {
    const a = state.airlines[seat]!
    if ((state.rulesVersion ?? 1) < 12 || draft.length || a.history.length < 2 || !a.routes.length || (a.team?.length ?? 0) >= EXEC_SEATS) return null
    const now = planningForecast(state, seat).profit
    return candidatesFor(state).filter((c) => !hireBlocked(state, a, c.id)).map((c) => ({ ...c, gain: forecastExec(state, seat, c) - now, pay: execPay(state, a, c.skill) }))
      .filter((c) => c.gain * 2 > c.pay).sort((x, y) => y.gain - x.gain)[0] ?? null
  }, [state, seat, draft])
  const airline = state.airlines[seat]!
  // An idle aircraft is a question; answer it with the two best places to
  // send one. With changes already in the plan, the planner on Routes knows
  // more than this does.
  const nextMarkets = useMemo(() => {
    const a = state.airlines[seat]!
    if (draft.length || !a.routes.length || a.fleet.length > 60 || !a.fleet.some((f) => f.routeId === null && !f.reserve && !isGrounded(f, state.turn))) return []
    return expansionOptions(state, seat).options.filter((o) => o.profitDelta > 0 && o.cashAfter >= 0).slice(0, 2)
  }, [state, seat, draft])
  const worst = [...airline.routes].filter((r) => r.lastCapacity > 0).sort((a,b) => (a.lastRevenue-a.lastCost) - (b.lastRevenue-b.lastCost))[0]
  const due = airline.fleet.filter(a => airline.operationsPolicy && checkDueIn(airline, a, state.turn) === 0 && a.operations?.checkStart === undefined)
  const grounded = airline.fleet.filter((a) => isGrounded(a, state.turn)).length
  const idle = airline.fleet.filter((a) => a.routeId === null && !a.reserve && !isGrounded(a, state.turn)).length
  const campaign = state.airlines.find((a) => a.id !== seat && a.campaign)
  const items: { priority: number; title: string; detail: string; action: string; run: () => void }[] = []
  if (forecast.cashAfter < 0) items.push({ priority: 100, title: 'Protect the treasury', detail: `This plan ends the quarter at ${money(forecast.cashAfter)} cash. Review borrowing, leases and unproductive costs before advancing.`, action: 'Review finances', run: () => onTab('finance') })
  if (forecast.operations?.cancelledTrips) items.push({ priority: 92, title: forecast.operations.cancelledTrips === 1 ? 'One round trip needs cover' : `${forecast.operations.cancelledTrips} round trips need cover`, detail: 'Known checks or an undersupplied schedule leave gaps. Stagger checks, adjust frequencies or review reserve cover.', action: 'Review operations', run: () => onTab('fleet') })
  if (due.length) items.push({ priority: 89, title: `${plural(due.length, 'aircraft check')} due`, detail: 'Checks will be staggered automatically. Choose the start week yourself to manage cover and cost.', action: 'Schedule checks', run: () => onAircraft(due[0]!.id) })
  if (grounded) items.push({ priority: 90, title: `${grounded} aircraft unavailable`, detail: 'Review maintenance and standby cover before flying the schedule.', action: 'Open operations', run: () => onAircraft(airline.fleet.find((a) => isGrounded(a,state.turn))!.id) })
  if (worst && worst.lastRevenue < worst.lastCost) items.push({ priority: 80, title: `${worst.from}–${worst.to} needs attention`, detail: `Lost ${money(worst.lastCost-worst.lastRevenue)} before fixed company costs. Compare its schedule, fare and connecting revenue.`, action: 'Inspect route', run: () => onInspect(worst.id) })
  if (idle && !nextMarkets.length) items.push({ priority: 60, title: `${idle} idle aircraft`, detail: 'Crew and ownership costs continue. Assign useful work, keep a deliberate reserve, or sell surplus capacity.', action: 'Review fleet', run: () => onAircraft(airline.fleet.find((a) => a.routeId === null && !a.reserve && !isGrounded(a,state.turn))!.id) })
  if (idleSlotRent(airline) > 0) items.push({ priority:50, title:'Unused airport capacity', detail:`${money(idleSlotRent(airline))}/quarter in rent on unused slots. Keep strategic capacity or release surplus.`, action:'Review airports', run:() => onTab('airports') })
  if (airline.fuelHedge?.quartersLeft === 1) items.push({ priority:70,title:'Fuel hedge expires this quarter',detail:'Next quarter’s fuel bill will return to market prices.',action:'Review fuel protection',run:() => onTab('finance') })
  const raid = state.airlines.find((a) => a.id !== seat && !a.bankrupt && a.campaign?.kind === 'raid' && a.campaign.target === seat && state.turn < a.campaign.untilTurn)
  if (raid) items.push({ priority: 75, title: `${raid.name} is coming for ${raid.campaign!.pair!.replace('-', '–')}`, detail: `A raid on your market, announced ${raid.campaign!.fromTurn > state.turn ? 'for next quarter' : campaignLeft(raid.campaign!.untilTurn - state.turn)}. Compare fare, service and frequency on the pair before their first flight.`, action: 'Read rival plans', run: () => onTab('rivals') })
  if (campaign && campaign !== raid) items.push({ priority: 40, title: `${campaign.name} has a plan`, detail: `${campaignTitle(campaign.campaign!)} · ${campaignLeft(campaign.campaign!.untilTurn - state.turn)}.`, action: 'Read rival plans', run: () => onTab('rivals') })
  const partner = state.airlines.find((a) => { const q = a.controller === 'rival' && !a.bankrupt ? pactQuote(state, seat, a.id, 'codeshare') : null; return q?.ok && q.priceK === 0 })
  if (partner && !state.world.offers.some((o) => o.kind === 'pact' && o.rival === partner.id)) items.push({ priority: 55, title: `${partner.name} would codeshare`, detail: 'They like you well enough to sell each other’s flights, at no charge. Both networks gain travellers, and neither of you enters the other’s routes.', action: 'Call them', run: () => onTab('rivals') })
  // The picture is of wherever is new, and never the same twice.
  const nextPlace = (o: ExpansionOption) => (networkCities.includes(o.to) && !networkCities.includes(o.from) ? o.from : o.to)
  // Rules 6: announced events are the quarter's decision window.
  // Global news always matters; a city or region only if the network touches it.
  const touches = (city: string) => (news: { city: string | null; region: string | null }) => news.city === city || (news.region !== null && getCity(city).region === news.region)
  const networkCities = airline.routes.flatMap((r) => [r.from, r.to])
  for (const news of state.world.announced ?? []) {
    if ((news.city !== null || news.region !== null) && !networkCities.some((c) => touches(c)(news))) continue
    const def = getEventDef(news.id)
    const where = news.city ? ` at ${getCity(news.city).name}` : news.region ? ` in ${news.region.toUpperCase()}` : ''
    const fuel = (def.fuelModBp ?? 10000) > 10000
    const asked = state.world.offers.some((o) => (o.airline ?? 0) === seat && o.eventId === news.id)
    items.push({ priority: fuel ? 85 : 65, title: `${def.name}${where} lands next quarter`, detail: `${eventImpact(news.id)}. ${fuel ? fuelAdvice(airline.fuelHedge) : `The plan above already includes it. Move capacity or reprice${asked ? ', and answer the offer it put on your desk' : ''}.`}`,
      action: fuel ? (hedgeCovers(airline.fuelHedge) ? 'Review finances' : 'Review fuel protection') : 'Plan route changes', run: () => onTab(fuel ? 'finance' : 'routes') })
  }
  const [build] = airline.projects?.building ? [] : projectCommands(state, seat)
  if (build?.type === 'start_project') {
    const next = getProject(build.project).stages[projectStage(airline, build.project)]!
    items.push({ priority: 45, title: 'Your builders are free', detail: `The treasury can spare ${money(projectCost(state, build.project, projectStage(airline, build.project) + 1))} for the ${next.name.toLowerCase()}, open in ${next.quarters} quarters. It would earn its price back well before the career ends.`, action: 'Compare projects', run: () => onTab('projects') })
  }
  if (build?.type === 'found_base') items.push({ priority: 45, title: `Open a base in ${getCity(build.city).name}?`, detail: `One office is running ${airline.routes.length} routes. Another would cost ${money(baseCost(state, airline))}, take the routes around ${getCity(build.city).name}, and earn its price back well before the career ends.`, action: 'Compare sites', run: () => onTab('projects') })
  // Rules 13: a treasury with nothing to do, and a busy airport for sale.
  const spareCash = airline.cash - (airline.history.at(-1)?.costs ?? 0) * 2
  const share = (state.rulesVersion ?? 1) >= 13 && (airline.stakes?.length ?? 0) < AIRPORT_MAX_CITIES
    ? [...new Set(networkCities)].filter((c) => !lotsHeld(airline, c) && !buyLotBlocked(state, airline, c) && lotPrice(state, c) * AIRPORT_LOTS < spareCash).sort((a, b) => airportBooks(state, b).last - airportBooks(state, a).last)[0] : undefined
  if (share) items.push({ priority: 42, title: `Own part of ${getCity(share).name} airport?`, detail: `The treasury has more than it needs. A tenth costs ${money(lotPrice(state, share))} and pays about ${money(stakeIncome(state, share, 1))} a quarter, more as the airport grows.`, action: 'Compare airports', run: () => onTab('airports') })
  // Rules 19: more money than there is anything to buy with it. Once a year,
  // until the first gift, it goes near the top of a busy list.
  const town = [...new Set(networkCities)].sort((a, b) => airline.routes.filter((r) => r.from === b || r.to === b).length - airline.routes.filter((r) => r.from === a || r.to === a).length).find((c) => !(state.world.landmarks ?? []).some((l) => l.city === c))
  const gift = (state.rulesVersion ?? 1) >= 19 && town ? LANDMARKS.filter((l) => landmarkCost(state, l.id) * 3 < spareCash && !landmarkBlocked(state, airline, l.id, town)).at(-1) : undefined
  if (gift && town) items.push({ priority: state.turn % 4 === 2 && !landmarksOf(state, seat).length ? 57 : 41, title: `Give ${getCity(town).name} ${landmarkInText(gift.id)}?`, detail: `You have ${money(airline.cash)} and not much left to spend it on. For ${money(landmarkCost(state, gift.id))} the city would have something to remember you by, and ${gift.drawBp / 100}% more travellers.`, action: 'See the landmarks', run: () => onTab('projects') })
  // Rules 14: a parked aircraft and somebody who would pay for it.
  const parked = airline.fleet.filter((a) => a.routeId === null && !a.charter && !isGrounded(a, state.turn))
  const job = parked.length ? charterBoard(state, airline).filter((j) => parked.some((a) => !charterBlocked(state, airline, j.id, a.id))).sort((a, b) => b.payK - a.payK)[0] : undefined
  if (job) items.push({ priority: 62, title: `${job.kind.title}: ${getCity(job.from).name} to ${getCity(job.to).name}`, detail: `You have an aircraft parked that could fly this charter. It pays ${money(job.payK)} a quarter for ${plural(job.quarters, 'quarter')}, fuel included.`, action: 'Read the board', run: () => onTab('charters') })
  // Rules 15: a title one good quarter away.
  const chase = (state.rulesVersion ?? 1) >= 15 ? titleInReach(state, seat) : null
  if (chase) items.push({ priority: 44, title: `${titleName(chase.id)} is within reach`, detail: `${state.airlines[chase.holder!]!.name} holds it with ${titleMark(chase.id, chase.held)}. ${titleOurs(chase.id, chase.mine!)} It takes ${titleNeeds(chase.id, chase.held)}.`, action: 'Compare titles', run: () => onTab('rivals') })
  if (hire) items.push({ priority: 47, title: `${execPerson(state, hire.id).name} is looking for work`, detail: `${SKILL_NAMES[hire.skill - 1]} ${getExecRole(hire.role).title.toLowerCase()}, asking ${money(hire.pay)} a quarter. ${execEffect(hire.role, hire.skill)}, worth about ${money(hire.gain)} more than the pay.`, action: 'Meet the candidates', run: () => onTab('team') })
  if (!items.length) items.push({ priority: 0, title: 'Choose your next move', detail: 'Compare an expansion with improving the network you already have. Retain enough cash for a difficult quarter.', action: 'Plan route changes', run: () => onTab('routes') })
  return <section className="management-brief" data-testid="management-brief">
    <div className="brief-heading"><h2>Needs attention</h2><span>{draft.length ? 'With shared plan:' : 'Planned quarter:'} <strong className={tone(forecast.profit)}>{money(forecast.profit)} net profit</strong></span></div>
    {firstFlights.length > 0 ? <div className="brief-grid">{firstFlights.map((choice) => <article key={choice.to} className="first-market"><PosterBand cityId={choice.to} /><span className="eyebrow">Your first market</span><h3>{getCity(choice.to).name}</h3><p>{choice.from}–{choice.to} · {getCity(choice.to).tour >= getCity(choice.to).biz ? 'Leisure appeal' : 'Business demand'}</p><dl className="decision-metrics"><div><dt>Company profit / q</dt><dd>{money(choice.quote.profit)}</dd></div><div><dt>Ending cash</dt><dd>{money(choice.quote.cashAfter)}</dd></div><div><dt>Frequency</dt><dd>{plural(choice.preset.frequency, 'return trip')} / week</dd></div><div><dt>Boardings / q</dt><dd>{choice.quote.routes.reduce((n,r)=>n+r.lastPax,0).toLocaleString('en-US')}</dd></div></dl><p className="hint">{getCity(choice.to).tour >= getCity(choice.to).biz ? 'More leisure exposure: watch seasonal demand and price sensitivity.' : 'More business exposure: schedule frequency and service help compete.'}</p><button data-testid={`plan-first-${choice.to}`} onClick={() => onPlan(choice.from, choice.to, choice.preset)}>Plan this launch</button></article>)}</div>
      : <>{nextMarkets.length > 0 && <div className="next-markets" data-testid="next-markets"><h3>{idle === 1 ? 'An aircraft is waiting for work' : `${idle} aircraft are waiting for work`}</h3><div>{nextMarkets.map((o, i) => { const place = nextPlace(o) !== (i ? nextPlace(nextMarkets[0]!) : '') ? nextPlace(o) : nextPlace(o) === o.to ? o.from : o.to; return <article key={`${o.from}-${o.to}`}><PosterBand cityId={place} /><div><strong>{getCity(o.from).name} – {getCity(o.to).name}</strong><p>About <b className="pos">+{money(o.profitDelta)}</b> a quarter, {Math.round(o.loadFactorBp / 100)}% full</p><button data-testid={`next-${o.from}-${o.to}`} onClick={() => onPlan(o.from, o.to, o)}>Plan it <span aria-hidden="true">→</span></button></div></article> })}</div></div>}<div className="brief-list">{items.sort((a,b)=>b.priority-a.priority).slice(0,5).map((item) => <article key={item.title}><div><h3>{item.title}</h3><p>{item.detail}</p></div><button onClick={item.run}>{item.action} <span aria-hidden="true">→</span></button></article>)}</div></>}
    <p className="brief-assumptions">Forecasts assume today’s fuel price, demand and rival schedules.</p>
  </section>
}
