import { DOZEN_TAILS } from '../data/houseRules'
import { tailsHeld } from '../engine/houseRules'
import { AircraftArt } from './AircraftArt'
// The aircraft showroom, split out of panels.tsx: full specs plus honest
// per-route economics estimates for each type on sale.

import { useState } from 'react'
import { catalogFor, getAircraftType, typesOnSale } from '../data/aircraft'
import { distanceKm } from '../data/cities'
import { LEASE_BP_PER_QUARTER, ORDERS_PER_QUARTER_V6 } from '../data/constants'
import { ordersPlacedThisQuarter } from '../engine/orders'
import type { GameState } from '../engine'
import { estimateAircraftQuarterCost, estimateWeeklySeats, fareFor } from '../engine/market'
import { yearOf } from '../engine/queries'
import { viewSeat, dispatch } from './session'
import { kmText, money, pct } from './format'

// The showroom: full specs, and — pick one of your routes — an honest
// estimate of what each type would cost and carry there per quarter.
export function Shop({ state }: { state: GameState }) {
  const player = state.airlines[viewSeat()]!
  const year = yearOf(state)
  const [routeId, setRouteId] = useState<number | ''>('')
  const route = player.routes.find((r) => r.id === routeId)
  const km = route ? distanceKm(route.from, route.to) : null
  // Rules 6: the delivery lines take a few new-build orders a quarter.
  const capped = (state.rulesVersion ?? 1) >= 6
  const placed = ordersPlacedThisQuarter(player)
  const lineFull = capped && placed >= ORDERS_PER_QUARTER_V6
  const noRoom = state.house === 'dozen' && tailsHeld(player) >= DOZEN_TAILS ? 'your house rule: twelve aircraft at most' : null
  const noLease = state.house === 'cash' ? 'your house rule: no leases' : noRoom
  const lineNote = `the manufacturers and lessors take ${ORDERS_PER_QUARTER_V6} new airframes a quarter — more next quarter`
  return (
    <div>
      {capped && (
        <p className={lineFull ? 'neg' : 'dim'} data-testid="order-line">
          New-build orders this quarter: {placed} of {ORDERS_PER_QUARTER_V6}{lineFull ? ' — the lines are full until next quarter (used aircraft are still for sale)' : ''}
        </p>
      )}
      {(noRoom ?? noLease) && <p className="dim" data-testid="shop-house">{(noRoom ?? noLease)![0]!.toUpperCase() + (noRoom ?? noLease)!.slice(1)}.{noRoom && ' A replacement for an aircraft you have is still welcome.'}</p>}
      <label>
        Estimate economics on:{' '}
        <select
          data-testid="shop-route"
          value={routeId}
          onChange={(e) => setRouteId(e.target.value === '' ? '' : Number(e.target.value))}
        >
          <option value="">— pick a route —</option>
          {player.routes.map((r) => (
            <option key={r.id} value={r.id}>
              {r.from}–{r.to}
            </option>
          ))}
        </select>
      </label>
      <div className="table-scroll">
        <table data-testid="shop-table" className="shop-table">
          <thead>
            <tr>
              <th>Type</th>
              <th>Seats</th>
              <th>Range</th>
              <th>Speed</th>
              <th>Fuel $/km</th>
              <th>Maint/q</th>
              <th>Delivery</th>
              <th>Price</th>
              {km !== null && <th>Est. cost/q here</th>}
              {km !== null && <th>Seats/wk here</th>}
              {km !== null && <th title="quarterly cost divided by quarterly seats — lower is better">$/seat here</th>}
              {km !== null && <th title="load factor where this airframe breaks even at your route's fare">B/E load</th>}
              <th><span className="visually-hidden">Action</span></th>
            </tr>
          </thead>
          <tbody>
            {(() => {
              // Compute the comparison rows once so the best value per
              // column can be highlighted — comparison at a glance.
              const rows = [...typesOnSale(year, state.rulesVersion)].sort((a, b) => b.availableFrom - a.availableFrom).map((t) => {
                const cost = km !== null ? estimateAircraftQuarterCost(state, t.id, km) : null
                const seats = km !== null ? estimateWeeklySeats(t.id, km) : null
                const outOfRange = km !== null && cost === -1
                // $ per seat per quarter and the breakeven load factor at
                // this route's current fare (both honest engine estimates).
                const seatsPerQuarter = seats !== null && seats > 0 ? seats * 13 : 0
                const perSeat =
                  !outOfRange && cost !== null && seatsPerQuarter > 0
                    ? Math.round((cost * 1000) / seatsPerQuarter)
                    : null
                const fare = route && km !== null ? fareFor(km, route.fareLevel) : null
                const breakevenBp =
                  !outOfRange && cost !== null && fare !== null && seatsPerQuarter > 0
                    ? Math.floor((cost * 1000 * 10000) / (seatsPerQuarter * fare))
                    : null
                return { t, cost, seats, outOfRange, perSeat, breakevenBp }
              })
              const bestPerSeat = Math.min(...rows.map((r) => r.perSeat ?? Infinity))
              const bestBreakeven = Math.min(...rows.map((r) => r.breakevenBp ?? Infinity))
              return rows.map(({ t, cost, seats, outOfRange, perSeat, breakevenBp }) => (
                <tr key={t.id} className={outOfRange ? 'dim' : ''}>
                  <td><div><strong>{t.name}</strong>{year - t.availableFrom < 2 && t.availableFrom > 1957 && <small className="sale-note pos">New: passengers pay attention</small>}{t.availableTo === year && <small className="sale-note">Last year on sale</small>}</div><AircraftArt type={t.id} /></td>
                  <td data-label="Seats">{t.seats}</td>
                  <td data-label="Range">{kmText(t.rangeKm)}</td>
                  <td data-label="Speed">{t.speedKmh} km/h</td>
                  <td data-label="Fuel / km">${t.fuelPerKm}<small className="dim fuel-seat">${((t.fuelPerKm * 100) / t.seats).toFixed(1)} a seat, 100 km</small></td>
                  <td data-label="Maintenance / q">{money(t.maintBase)}</td>
                  <td data-label="Delivery">{t.deliveryQuarters}q</td>
                  <td data-label="Price">{money(t.price)}</td>
                  {km !== null && <td data-label="Est. cost / q">{outOfRange ? 'out of range' : money(cost!)}</td>}
                  {km !== null && <td data-label="Seats / wk">{outOfRange ? '—' : seats}</td>}
                  {km !== null && (
                    <td data-label="Cost / seat" className={perSeat !== null && perSeat === bestPerSeat ? 'pos' : ''}>
                      {perSeat === null ? '—' : `$${perSeat}`}
                    </td>
                  )}
                  {km !== null && (
                    <td data-label="Break-even load"
                      className={
                        breakevenBp === null
                          ? ''
                          : breakevenBp === bestBreakeven
                            ? 'pos'
                            : breakevenBp > 10000
                              ? 'neg'
                              : ''
                      }
                      title={breakevenBp !== null && breakevenBp > 10000 ? 'cannot break even at this fare' : undefined}
                    >
                      {breakevenBp === null ? '—' : `${Math.round(breakevenBp / 100)}%`}
                    </td>
                  )}
                  <td>
                    <button
                      disabled={player.cash < t.price || lineFull || noRoom !== null}
                      title={noRoom ?? (lineFull ? lineNote : player.cash < t.price ? `need ${money(t.price)} cash — you have ${money(player.cash)}` : undefined)}
                      data-testid={`order-${t.id}`}
                      onClick={() => dispatch({ type: 'order_aircraft', aircraftType: t.id })}
                    >
                      order
                    </button>{' '}
                    <button
                      data-testid={`lease-${t.id}`}
                      disabled={lineFull || noLease !== null}
                      title={noLease ?? (lineFull ? lineNote : 'no capital outlay; quarterly payments, no resale value')}
                      onClick={() => dispatch({ type: 'lease_aircraft', aircraftType: t.id })}
                    >
                      lease {money(Math.floor((t.price * LEASE_BP_PER_QUARTER) / 10000))}/q
                    </button>
                  </td>
                </tr>
              ))
            })()}
          </tbody>
        </table>
      </div>
      {(() => {
        // The horizon: airframes entering the market in the next few years —
        // fleet planning is an era decision, not an impulse buy.
        const coming = catalogFor(state.rulesVersion).filter((t) => t.availableFrom > year && t.availableFrom <= year + 4).sort(
          (a, b) => a.availableFrom - b.availableFrom,
        )
        if (coming.length === 0) return null
        return (
          <p className="dim" data-testid="shop-horizon">
            On the horizon:{' '}
            {coming.map((t) => `${t.name} (${t.availableFrom} · ${t.seats} seats · ${kmText(t.rangeKm)})`).join(' · ')}
          </p>
        )
      })()}
      {state.world.usedMarket.length > 0 && (
        <>
          <h3>Used market (this quarter)</h3>
          <div className="table-scroll">
            <table className="used-market-table" data-testid="used-market">
              <thead>
                <tr>
                  <th scope="col">Aircraft</th>
                  <th scope="col">Age</th>
                  <th scope="col">Price</th>
                  <th scope="col">Versus new</th>
                  <th><span className="visually-hidden">Buy</span></th>
                </tr>
              </thead>
              <tbody>
                {state.world.usedMarket.map((o) => {
                  const t = getAircraftType(o.type)
                  const discountBp = 10000 - Math.floor((o.price * 10000) / t.price)
                  return (
                    <tr key={o.id}>
                      <td><strong>{t.name}</strong><AircraftArt type={t.id} /></td>
                      <td>{(o.ageQuarters / 4).toFixed(1)} years</td>
                      <td>{money(o.price)}</td>
                      {/* A discount is a fact, not a gain: an older airframe
                          costs more to keep flying. Neutral, and explained. */}
                      <td className="dim" title="Used airframes cost less up front but more in maintenance as they age">
                        {pct(discountBp)} below the {money(t.price)} new price
                      </td>
                      <td>
                        <button
                          disabled={player.cash < o.price || noRoom !== null}
                          title={noRoom ?? undefined}
                          data-testid={`buy-used-${o.id}`}
                          onClick={() => dispatch({ type: 'buy_used', offerId: o.id })}
                        >
                          buy — flies next quarter
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  )
}
