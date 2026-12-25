// Landmarks (rules 19): gifts to a city, on the projects page. Each card says
// plainly whether the gift would ever repay its price.
import { useMemo, useState } from 'react'
import { getCity } from '../data/cities'
import { LANDMARKS } from '../data/landmarks'
import type { GameState } from '../engine'
import { careerQuarters } from '../engine/encore'
import { forecastLandmark } from '../engine/forecast'
import { landmarkBlocked, landmarkCost, landmarksOf } from '../engine/landmarks'
import { quarterOf, yearOf } from '../engine/queries'
import { ConfirmButton } from './ConfirmButton'
import { planningForecast } from './forecast'
import { inQuarters, money, plural } from './format'
import { LandmarkArt } from './LandmarkArt'
import { dispatch, viewSeat } from './session'
import './landmarks.css'

export function Landmarks({ state, active }: { state: GameState; active: boolean }) {
  const seat = viewSeat(), airline = state.airlines[seat]!, all = state.world.landmarks
  const [picked, setPicked] = useState<string | null>(null)
  // Cities flown to that have no landmark yet, the best earners first.
  const cities = useMemo(() => {
    const earned = new Map<string, number>()
    for (const r of airline.routes) for (const c of [r.from, r.to]) earned.set(c, (earned.get(c) ?? 0) + r.lastRevenue)
    for (const l of all ?? []) earned.delete(l.city)
    return [...earned].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(([c]) => c)
  }, [airline.routes, all])
  const city = picked && cities.includes(picked) ? picked : cities[0]
  const near = airline.cash * 2 >= landmarkCost(state, 'garden') || (all?.length ?? 0) > 0
  const flown = airline.history.length > 0
  const gains = useMemo(() => {
    if (!active || !near || !city || !flown) return null
    const base = planningForecast(state, seat).profit
    return new Map(LANDMARKS.filter((l) => !(state.world.landmarks ?? []).some((g) => g.id === l.id)).map((l) => [l.id, forecastLandmark(state, seat, l.id, city) - base]))
  }, [active, near, city, flown, state, seat])
  const mine = landmarksOf(state, seat)
  if ((state.rulesVersion ?? 1) < 19) return null
  const left = careerQuarters(state) - state.turn, underway = mine.find((l) => l.opensTurn > state.turn)
  const date = (turn: number) => `${yearOf({ ...state, turn })} Q${quarterOf({ ...state, turn })}`
  return (
    <section className="landmarks" data-testid="landmarks">
      <header>
        <div><h3>Landmarks</h3><p>{near
          ? 'Give a city something it will keep. There is one of each in the world, and one to a city. People travel to see it for the rest of the career, whoever they fly with. The money is gone for good, so it comes off your net worth.'
          : `Once the treasury can spare ${money(landmarkCost(state, 'garden'))} or more, you can give a city something it will keep, from a botanical garden to the tallest tower in the world.`}</p></div>
        {near && city && !underway && mine.length < LANDMARKS.length && <label>For <select data-testid="landmark-city" value={city} onChange={(e) => setPicked(e.target.value)}>{cities.map((c) => <option key={c} value={c}>{getCity(c).name}</option>)}</select></label>}
      </header>
      {near && <div className="project-grid">
        {LANDMARKS.map((def) => {
          const gift = all?.find((l) => l.id === def.id), open = gift && gift.opensTurn <= state.turn
          const cost = landmarkCost(state, def.id), gain = gains?.get(def.id) ?? 0, payback = gain > 0 ? Math.ceil(cost / gain) : Infinity
          const blocked = gift || !city ? null : landmarkBlocked(state, airline, def.id, city)
          return (
            <article key={def.id} className={`project-card landmark-card${open ? ' gifted' : gift ? ' building' : ''}`} data-testid={`landmark-${def.id}`}>
              <LandmarkArt id={def.id} built={!gift ? 0 : open ? 1 : Math.max(0.12, 1 - (gift.opensTurn - state.turn) / (def.quarters + 1))} />
              <div>
                <header><h3>{def.name}</h3>{gift && <strong>{getCity(gift.city).name}</strong>}</header>
                <p className="dim">{def.text}</p>
                {gift ? <p>{open ? `Open since ${date(gift.opensTurn)}` : `Opens ${inQuarters(gift.opensTurn - state.turn)}, in ${date(gift.opensTurn)}`}{gift.giver === seat ? '. Your gift' : `. A gift from ${state.airlines[gift.giver]!.name}`}. {def.drawBp / 100}% more travellers there.</p> : <>
                  <p>{def.drawBp / 100}% more travellers on every route to {city ? getCity(city).name : 'its city'}</p>
                  {gains && <p className="project-worth dim">{payback <= left - def.quarters ? `Worth about ${money(gain)} a quarter today, repaid in ${plural(payback, 'quarter')}` : 'Will not repay you. That is what makes it a gift.'}</p>}
                  <div className="project-action">
                    <ConfirmButton data-testid={`give-${def.id}`} data-cue="stamp" label={`Give for ${money(cost)}`} confirmLabel={city ? `Give it to ${getCity(city).name}?` : 'Give it?'} disabled={!city || blocked !== null || state.phase !== 'planning'} onConfirm={() => city && dispatch({ type: 'give_landmark', landmark: def.id, city })} />
                    <span className="dim">{!city ? 'Open a route first' : blocked === 'insufficient cash' ? `You have ${money(airline.cash)}` : blocked === 'another landmark is under construction' ? 'One at a time' : blocked ? blocked[0]!.toUpperCase() + blocked.slice(1) : `${plural(def.quarters, 'quarter')} to build`}</span>
                  </div>
                </>}
              </div>
            </article>
          )
        })}
      </div>}
    </section>
  )
}
