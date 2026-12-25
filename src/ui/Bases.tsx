// Second bases (rules 10): where a network too big for one head office could
// open another, as posters of the cities that qualify.
import { useMemo } from 'react'
import { getCity } from '../data/cities'
import { BASE_COST_K, BASE_DEMAND_BP, BASE_MIN_KM, BASE_MIN_ROUTES, BASE_QUARTERS } from '../data/constants'
import { getScenario } from '../data/scenarios'
import type { GameState } from '../engine'
import { baseBlocked, baseCandidates, baseCost, officeLoads, officesAt } from '../engine/bases'
import { forecastBase } from '../engine/forecast'
import { planningForecast } from './forecast'
import { inQuarters, money, plural } from './format'
import { PosterBand } from './PosterBand'
import { dispatch, viewSeat } from './session'

export function Bases({ state, active }: { state: GameState; active: boolean }) {
  const seat = viewSeat(), airline = state.airlines[seat]!, bases = airline.bases ?? []
  const left = getScenario(state.scenario).quarters - state.turn
  const sites = useMemo(() => {
    if (!active || !airline.history.length) return []
    const now = planningForecast(state, seat).profit
    return baseCandidates(state, airline).slice(0, 3).map((s) => ({ ...s, gain: forecastBase(state, seat, s.city) - now }))
  }, [state, seat, airline, active])
  if ((state.rulesVersion ?? 1) < 10) return null
  const offices = officesAt(airline, state.turn), loads = officeLoads(airline, offices), cost = baseCost(state, airline)
  const full = bases.length >= BASE_COST_K.length, opening = bases.some((b) => b.opensTurn > state.turn)
  return (
    <section className="bases" data-testid="bases">
      <h3>{full ? 'Your bases' : bases.length ? 'A third home?' : 'A second home'}</h3>
      <p className="hint">Management costs grow with the square of the routes one office runs. Another base takes the routes that touch it, and {BASE_DEMAND_BP / 100}% more people there fly with you.</p>
      <ul className="office-list">
        {offices.map((city, i) => <li key={city}><strong>{getCity(city).name}</strong> {i === 0 ? 'head office' : 'base'}, {plural(loads[i]!, 'route')}</li>)}
        {bases.filter((b) => b.opensTurn > state.turn).map((b) => <li key={b.city}><strong>{getCity(b.city).name}</strong> opens {inQuarters(b.opensTurn - state.turn)}</li>)}
      </ul>
      {!full && !opening && (sites.length === 0
        ? <p>No city qualifies yet. A base needs {BASE_MIN_ROUTES} of your routes, at least {BASE_MIN_KM.toLocaleString('en-US')} km from your other offices, and {BASE_QUARTERS + 1} quarters left to play.</p>
        : <div className="project-grid">{sites.map(({ city, loads: split, gain }) => {
          const blocked = baseBlocked(state, airline, city), payback = gain > 0 ? Math.ceil(cost / gain) : null
          const late = payback === null || payback > left - BASE_QUARTERS
          return <article key={city} className="project-card" data-testid={`base-${city}`}>
            <PosterBand cityId={city} />
            <h3>{getCity(city).name}</h3>
            <p>Would run {plural(split[split.length - 1]!, 'route')} and leave {split[0]} to {getCity(airline.hq).name}.</p>
            <p className={`project-worth ${late ? 'neg' : 'dim'}`}>{payback === null ? 'Would not pay on today’s network' : <>Worth about {money(gain)} a quarter today, {late ? `too little to pay back in the ${plural(left, 'quarter')} left` : `paid back in ${plural(payback, 'quarter')}`}</>}</p>
            <div className="project-action">
              <button data-testid={`found-${city}`} disabled={blocked !== null || state.phase !== 'planning'} onClick={() => dispatch({ type: 'found_base', city })}>Open for {money(cost)}</button>
              <span className="dim">{blocked ? `You have ${money(airline.cash)}` : `${plural(BASE_QUARTERS, 'quarter')} to open`}</span>
            </div>
          </article>
        })}</div>)}
    </section>
  )
}
