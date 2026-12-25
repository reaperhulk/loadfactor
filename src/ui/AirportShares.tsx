// Airport shares (rules 13): what you own on the Airports page, the airports
// whose trade is growing fastest, and the same card inside a city's panel.
import { useState } from 'react'
import { AIRPORT_LOTS, AIRPORT_MAX_CITIES } from '../data/airports'
import { getCity } from '../data/cities'
import type { GameState } from '../engine'
import { airportBooks, airportIncome, buyLotBlocked, lotPrice, lotResale, lotsHeld, lotsSold, runsAirport, stakeIncome } from '../engine/airports'
import { stakeValue } from '../engine/queries'
import { ConfirmButton } from './ConfirmButton'
import { money } from './format'
import { PosterBand } from './PosterBand'
import { dispatch, viewSeat } from './session'
import './airports.css'

const tenths = (lots: number) => `${lots * 10}%`

export function AirportCompany({ state, city }: { state: GameState; city: string }) {
  if ((state.rulesVersion ?? 1) < 13) return null
  const airline = state.airlines[viewSeat()]!, books = airportBooks(state, city), lots = lotsHeld(airline, city), sold = lotsSold(state, city)
  const stake = airline.stakes?.find((s) => s.city === city), price = lotPrice(state, city), blocked = buyLotBlocked(state, airline, city)
  const trend = books.average > 0 ? Math.round(((books.last - books.average) * 100) / books.average) : 0
  const planning = state.phase === 'planning'
  return (
    <div className="airport-company" data-testid={`company-${city}`}>
      <div className="share-pie" role="img" aria-label={`You own ${tenths(lots)}, others ${tenths(sold - lots)}, ${tenths(AIRPORT_LOTS - sold)} for sale`}>
        {Array.from({ length: 10 }, (_, i) => <i key={i} className={i < lots ? 'mine' : i < sold ? 'theirs' : i < AIRPORT_LOTS ? 'open' : ''} />)}
      </div>
      <p>The airport took <strong>{money(books.last)}</strong> last quarter{trend !== 0 && <>, <span className={trend > 0 ? 'pos' : 'neg'}>{Math.abs(trend)}% {trend > 0 ? 'above' : 'below'} its average</span></>}.</p>
      {stake && <p>You own <strong>{tenths(lots)}</strong>. It pays {money(stakeIncome(state, city, lots))} this quarter and would sell for {money(stake.valueK)}, against {money(stake.paidK)} paid.{runsAirport(airline, city) && ' Your slot requests here are served first.'}</p>}
      <div className="project-action">
        {sold < AIRPORT_LOTS && <button data-testid={`buy-airport-${city}`} disabled={blocked !== null || !planning} onClick={() => dispatch({ type: 'buy_airport', city })}>Buy {tenths(1)} for {money(price)}</button>}
        {lots > 0 && <ConfirmButton className="secondary" data-testid={`sell-airport-${city}`} disabled={!planning} label={`Sell ${tenths(1)}`} confirmLabel={`Take ${money(lotResale(state, city))}?`} onConfirm={() => dispatch({ type: 'sell_airport', city })} />}
        <span className="dim">{blocked ? blocked === 'insufficient cash' ? `You have ${money(airline.cash)}` : blocked[0]!.toUpperCase() + blocked.slice(1) : `Pays about ${money(stakeIncome(state, city, 1))} a quarter`}</span>
      </div>
    </div>
  )
}

export function AirportShares({ state }: { state: GameState }) {
  const [all, setAll] = useState(false)
  if ((state.rulesVersion ?? 1) < 13) return null
  const airline = state.airlines[viewSeat()]!, stakes = airline.stakes ?? [], full = stakes.length >= AIRPORT_MAX_CITIES
  const growth = (c: string) => { const b = airportBooks(state, c); return b.last / Math.max(1, b.average) }
  const others = [...new Set(airline.routes.flatMap((r) => [r.from, r.to]))].filter((c) => !lotsHeld(airline, c) && lotsSold(state, c) < AIRPORT_LOTS)
    .sort((a, b) => growth(b) - growth(a) || airportBooks(state, b).last - airportBooks(state, a).last || a.localeCompare(b))
  const card = (city: string) => <article key={city} className="project-card" data-testid={`shares-${city}`}><PosterBand cityId={city} /><h3>{getCity(city).name}</h3><AirportCompany state={state} city={city} /></article>
  return (
    <section className="airport-shares" data-testid="airport-shares">
      <h3>Airport shares</h3>
      <p className="hint">Cities sell up to half of their airport, a tenth at a time, to airlines that fly there. A share pays its part of what every airline and passenger spends there, and its price follows the traffic. You can own part of {AIRPORT_MAX_CITIES} airports. Own half of one and your slot requests there go first.</p>
      {stakes.length > 0 && <>
        <p data-testid="shares-total">Your shares are worth <strong>{money(stakeValue(airline))}</strong> and pay <strong className="pos">{money(airportIncome(state, airline))}</strong> this quarter.</p>
        <div className="project-grid">{stakes.map((s) => card(s.city))}</div>
      </>}
      {!full && (others.length === 0
        ? !stakes.length && <p>Open a route first. Airports only sell to airlines that fly there.</p>
        : <>
          <h4>{stakes.length ? 'Room for more' : 'Busiest against their usual trade'}</h4>
          <div className="project-grid">{(all ? others : others.slice(0, 3)).map(card)}</div>
          {others.length > 3 && <button className="secondary shares-more" aria-expanded={all} onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${others.length} airports you fly to`}</button>}
        </>)}
    </section>
  )
}
