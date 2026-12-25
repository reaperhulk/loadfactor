import { lazy, Suspense } from 'react'
import type { FlowFocus } from './PassengerFlows'
const PassengerFlows = lazy(() => import('./PassengerFlows').then(m=>({default:m.PassengerFlows})))
// The city dossier: everything you can know and do about one airport, in
// context — ratings, slots, active events, the richest pairs from here, your
// presence, and slot negotiations. Opens when a city is clicked on the map.

import { useMemo } from 'react'
import { SeasonLegend } from './legends'
import { CITIES, REGION_NAMES, distanceKm, getCity } from '../data/cities'
import { SEASON_TOUR_BP_PER_POINT, SLOTS_PER_GRANT } from '../data/constants'
import { getEventDef } from '../data/events'
import type { GameState } from '../engine'
import { baseFare, pairWeeklyDemand, seasonalBp } from '../engine/market'
import { cityPool, expansionSize, nextExpansion, slotFee, slotQueue, slotRent, slotsRemaining, terminalBlocker, terminalCost, terminalFunderSlots } from '../engine/slots'
import { airlinesOnPair, networkCities, slotsAllocated, slotsFree, slotsHeld, slotsUsed } from '../engine/queries'
import { cityMass, cityTier } from './mapStyle'
import { AirportCompany } from './AirportShares'
import { PosterBand } from './PosterBand'
import { ConfirmButton } from './ConfirmButton'
import { viewSeat, dispatch } from './session'
import { kmText, inQuarters, money, signed, tone } from './format'

function Rating({ label, value }: { label: string; value: number }) {
  return (
    <div className="rating">
      <span className="rating-label">{label}</span>
      <span className="rating-track">
        <span className="rating-fill" style={{ width: `${value * 10}%` }} />
      </span>
      <span className="rating-value">{value}</span>
    </div>
  )
}

interface CityPanelProps {
  onHighlight?: (focus:FlowFocus)=>void
  state: GameState
  cityId: string
  routeFrom: string | null
  onPlanRoute: (from: string) => void
  // Straight to the launch dialog for a specific pair (the market rows).
  onPlanPair?: (from: string, to: string) => void
  onClose: () => void
}

export function CityPanel({ state, cityId, routeFrom, onPlanRoute, onPlanPair, onClose, onHighlight }: CityPanelProps) {
  const city = getCity(cityId)
  const player = state.airlines[viewSeat()]!

  const held = slotsHeld(player, cityId)
  const used = slotsUsed(player, cityId)
  const allocated = slotsAllocated(state, cityId)
  const rivalsHeld = allocated - held
  const pool = cityPool(state, cityId)
  const remaining = slotsRemaining(state, cityId)
  const queue = slotQueue(state, cityId)
  const myPlace = queue.findIndex((q) => q.airline === viewSeat())
  const queued = myPlace >= 0
  const expansion = nextExpansion(state, cityId)
  const fee = slotFee(cityId)
  // Rival intent is public: a carrier announces the authority it will queue at
  // a quarter ahead. Knowing someone is about to take a place in a line you
  // want is the whole reason to take yours first — or to go elsewhere.
  const rivalNegotiators = state.airlines.filter((a) => a.id !== viewSeat() && !a.bankrupt && a.slotInterest === cityId)

  const activeEvents = state.world.events.filter((e) => {
    const def = getEventDef(e.id)
    if (def.demandModBp === undefined) return false
    return e.city === cityId || (e.region !== null && e.region === city.region)
  })

  // The richest pairs from this city right now (165 demand evaluations —
  // memoized so panel re-renders don't rescan the world). Market $ = weekly
  // demand × base fare: compare markets by money, not just bodies.
  const network = networkCities(player)
  const pairs = useMemo(
    () =>
      CITIES.filter((c) => c.id !== cityId)
        .map((c) => {
          const km = distanceKm(cityId, c.id)
          const demand = pairWeeklyDemand(state, cityId, c.id)
          return {
            to: c.id,
            km,
            demand,
            marketK: Math.floor((demand * baseFare(km)) / 1000), // $k/wk
            competitors: airlinesOnPair(state, cityId, c.id, viewSeat()),
            mine: airlinesOnPair(state, cityId, c.id) - airlinesOnPair(state, cityId, c.id, viewSeat()) > 0,
            openable:
              (network.has(cityId) || network.has(c.id)) &&
              slotsFree(player, cityId) > 0 &&
              slotsFree(player, c.id) > 0,
          }
        })
        .sort((a, b) => b.marketK - a.marketK)
        .slice(0, 8),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state, cityId],
  )

  const myRoutes = player.routes.filter((r) => r.from === cityId || r.to === cityId)

  return (
    <aside className="city-panel" onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onClose() } }} data-testid="city-panel" aria-label={`${city.name} details`}>
      <header className="city-panel-head">
        <div>
          <h2>
            {city.name} <span className="dim">{city.id}</span>
          </h2>
          <span className="dim">
            {REGION_NAMES[city.region]} · {['', 'major hub', 'regional', 'small field'][cityTier(city)]} ·{' '}
            <span title="Market size: how much travel this city generates, from its population, wealth and tourism ratings (higher draws more passengers)">
              market size {cityMass(city)}
            </span>
            {networkCities(player).has(cityId) && <span className="pos"> · in your network</span>}
          </span>
        </div>
        <button onClick={onClose} aria-label="close city panel" data-testid="city-panel-close">
          ✕
        </button>
      </header>
      <PosterBand cityId={cityId} line />

      <Rating label="population" value={city.pop} />
      <Rating label="business" value={city.biz} />
      <Rating label="tourism" value={city.tour} />
      {city.tour >= 4 && (
        <p className="dim" data-testid="city-season">
          Season: tourism demand peaks Q{city.lat >= 0 ? 3 : 1} (+
          {((city.tour * SEASON_TOUR_BP_PER_POINT) / 100).toFixed(1)}%), dips Q{city.lat >= 0 ? 1 : 3}
          {seasonalBp(city.id, state.turn) !== 10000 && (
            <strong className={seasonalBp(city.id, state.turn) > 10000 ? 'pos' : 'neg'}>
              {' '}
              — {seasonalBp(city.id, state.turn) > 10000 ? 'in season now' : 'off season now'}
            </strong>
          )}
        </p>
      )}

      {activeEvents.length > 0 && (
        <div className="city-events">
          {activeEvents.map((e) => {
            const def = getEventDef(e.id)
            const pct = ((def.demandModBp ?? 10000) - 10000) / 100
            return (
              <span key={e.id} className={tone(pct)}>
                {def.name}: demand {signed(pct)}% ({e.quartersLeft}q left)
              </span>
            )
          })}
        </div>
      )}

      <div className="city-slots" data-testid="city-slots">
        <strong>Slots</strong> — pool {pool} ({remaining} free) · rivals hold {rivalsHeld} · you hold {held}{' '}
        (using {used})
        {rivalsHeld > 0 && (
          <span className="dim" data-testid="slot-holders">
            {' '}
            (
            {state.airlines
              .filter((a) => a.id !== viewSeat())
              .map((a) => ({ name: a.name, n: slotsHeld(a, cityId) }))
              .filter((h) => h.n > 0)
              .map((h) => `${h.name} ${h.n}`)
              .join(' · ')}
            )
          </span>
        )}
      </div>

      {/* The airport's building programme. Published years ahead, because
          planning around it is the point: a place in the line at a full
          airport is a bet on a date you can read right here. */}
      <div className="dim" data-testid="city-expansion">
        <strong>Next build</strong> — {expansion.name} opens {inQuarters(expansion.quartersAway)} (+
        {expansion.slots} slots)
      </div>

      {cityId !== player.hq && held - used > 0 && (
        <div className="neg" data-testid="slot-rent-warning">
          ⚠ {held - used} unused slot{held - used > 1 ? 's' : ''} — {money((held - used) * slotRent(cityId))}/q of
          rent buying nothing{' '}
          {/* Handing capacity back is not undoable: the slots go to the pool,
              anyone in the queue can take them, and getting them again means
              the fee and the wait. Two steps, like closing a route. */}
          <ConfirmButton
            label="hand back"
            confirmLabel="give them up?"
            data-testid="panel-release"
            title="the slots return to the pool — winning them back costs the fee and the wait"
            onConfirm={() => dispatch({ type: 'release_slots', city: cityId, count: held - used })}
          />
        </div>
      )}

      {held > 0 && (
        <button
          className={routeFrom === cityId ? 'plan-route armed' : 'plan-route'}
          data-testid="plan-route"
          disabled={slotsFree(player, cityId) < 1}
          onClick={() => onPlanRoute(cityId)}
          title={slotsFree(player, cityId) < 1 ? 'no free slots here' : 'then click a destination on the map'}
        >
          {routeFrom === cityId ? 'Click a destination…' : '✈ Open route from here'}
        </button>
      )}

      {rivalNegotiators.length > 0 && (
        <div className="neg" data-testid="rival-negotiating-note">
          ⚠ {rivalNegotiators.map((a) => a.name).join(' · ')}{' '}
          {rivalNegotiators.length > 1 ? 'have' : 'has'} announced a campaign for slots here — joining the list
          next quarter{remaining > 0 ? `, against the ${remaining} still free` : ', behind whoever is already in it'}.
        </div>
      )}

      <div className="city-negotiate" data-testid="city-slot-queue">
        {queue.length > 0 && (
          <ol className="slot-queue">
            {queue.map((q, i) => {
              const name = q.airline === viewSeat() ? 'You' : state.airlines[q.airline]!.name
              // Capacity is promised in queue order: everyone ahead takes
              // their grant first, so this says whether the line reaches this
              // place at today's pool, or waits for the builders.
              const served = remaining >= (i + 1) * SLOTS_PER_GRANT
              return (
                <li key={`${q.airline}-${q.city}`} className={q.airline === viewSeat() ? 'me' : ''}>
                  {name} <span className="dim">queued t{q.queuedTurn}</span>{' '}
                  {served ? (
                    <span className="pos">capacity waiting</span>
                  ) : (
                    <span className="neg">needs the expansion {inQuarters(expansion.quartersAway)}</span>
                  )}
                </li>
              )
            })}
          </ol>
        )}
        {queued ? (
          <>
            <span className="dim" data-testid="queued-note">
              You are #{myPlace + 1} in line — served when capacity reaches you.
            </span>{' '}
            <button
              data-testid="panel-cancel-request"
              onClick={() => dispatch({ type: 'cancel_slot_request', city: cityId })}
            >
              leave the list ({money(fee)} back)
            </button>
          </>
        ) : (
          <>
            <button
              data-testid="panel-request-slots"
              disabled={player.cash < fee}
              onClick={() => dispatch({ type: 'request_slots', city: cityId })}
            >
              Request {SLOTS_PER_GRANT} slots — {money(fee)}
            </button>{' '}
            <span className="dim">
              then {money(slotRent(cityId))}/q each to hold · the earliest place in line is served first
            </span>
          </>
        )}
      </div>

      {(state.rulesVersion ?? 1) >= 6 && (() => {
        // Rules 6: when the list is a timetable, money can move the builders.
        const cost = terminalCost(state, cityId)
        const blocker = terminalBlocker(state, viewSeat(), cityId)
        return (
          <div className="city-negotiate" data-testid="city-fund-terminal">
            <ConfirmButton
              data-testid="panel-fund-terminal"
              disabled={blocker !== null}
              title={blocker ?? `pay the authority to open its next programme next quarter: +${expansionSize(cityId)} slots, ${terminalFunderSlots(state, cityId)} of them yours`}
              label={`🏗 Fund the next programme — ${money(cost)}`}
              confirmLabel={`Pay ${money(cost)}?`}
              onConfirm={() => dispatch({ type: 'fund_terminal', city: cityId })}
            />{' '}
            <span className="dim">
              {blocker ?? (remaining > 0
                ? `${remaining} slots are still free here: joining the list is far cheaper than building`
                : `opens +${expansionSize(cityId)} slots next quarter instead of ${inQuarters(expansion.quartersAway)}; you take ${terminalFunderSlots(state, cityId)}${terminalFunderSlots(state, cityId) < expansionSize(cityId) ? ', the rest serve the list' : ''}`)}
            </span>
          </div>
        )
      })()}

      {(state.rulesVersion ?? 1) >= 13 && <h3>Airport shares</h3>}
      <AirportCompany state={state} city={cityId} />

      <h3>Top markets from here</h3>
      <table className="city-pairs">
        <thead>
          <tr className="dim">
            <th>pair</th>
            <th>km</th>
            <th>pax/wk</th>
            <th title="weekly demand × base fare">market</th>
            <th>status</th>
          </tr>
        </thead>
        <tbody>
          {pairs.map((p) => (
            <tr key={p.to}>
              <td>
                {cityId}–{p.to}
              </td>
              <td>{kmText(p.km)}</td>
              <td>{p.demand}</td>
              <td>{money(p.marketK)}</td>
              <td className="dim">
                {p.mine
                  ? '✓ yours'
                  : p.competitors > 0
                    ? `⚔ ${p.competitors} rival${p.competitors > 1 ? 's' : ''}`
                    : p.openable
                      ? 'open now'
                      : 'need slots'}
              </td>
              <td>
                {onPlanPair && p.openable && !p.mine && (
                  <button data-testid={`city-plan-${p.to}`} onClick={() => onPlanPair(cityId, p.to)}>
                    plan ✈
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {myRoutes.length > 0 && (
        <>
          <h3>Your routes here</h3>
          <table>
            <tbody>
              {myRoutes.map((r) => (
                <tr key={r.id}>
                  <td>
                    {r.from}–{r.to}
                  </td>
                  <td>{(r.lastLoadFactorBp / 100).toFixed(0)}% full</td>
                  <td className={tone(r.lastRevenue - r.lastCost)}>
                    {money(r.lastRevenue - r.lastCost)}/q
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
      <SeasonLegend />
      <Suspense fallback={null}><PassengerFlows state={state} city={cityId} onHighlight={onHighlight} /></Suspense>
    </aside>
  )
}
