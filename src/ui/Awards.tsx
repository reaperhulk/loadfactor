import type { GameState } from '../engine'
import { getScenario } from '../data/scenarios'
import { AWARD_NAMES, awardYears, yearAwards, type AwardId } from './awards'
import { BossPortrait } from './BossPortrait'
import { bossOf } from './bosses'
import { rivalColor } from './mapStyle'
import './awards.css'

// One silhouette per prize, so a cabinet reads as a collection.
const CUPS: Record<AwardId, string> = {
  profit: 'M14 6h20v12q0 10-10 11Q14 28 14 18zM14 9H7q0 11 8 12M34 9h7q0 11-8 12M24 29v7M15 41h18v-5H15z',
  pax: 'M24 6l5.2 10.6 11.8 1.6-8.6 8.200 2.100 11.600L24 32.400 13.500 38l2.100-11.600L7 18.200l11.800-1.600z',
  load: 'M10 8h28l-4 20H14zM12 18h24M24 28v8M14 41h20v-5H14z',
  growth: 'M8 38V28h7v10zM20 38V20h7v18zM32 38V11h7v27zM7 18L20 8l7 4L40 3',
  punctual: 'M24 9a15 15 0 1 0 .1 0zM24 15v9l6 4M19 4h10',
}
export function Trophy({ id, won, size = 40 }: { id: AwardId; won: boolean; size?: number }) {
  return <svg className={`trophy${won ? ' won' : ''}`} width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" focusable="false"><path d={CUPS[id]} /></svg>
}

// The ceremony, once a year, inside the fourth-quarter report.
export function YearAwards({ state, seat }: { state: GameState; seat: number }) {
  const lastTurn = state.airlines[seat]!.history.at(-1)?.turn ?? -1
  if (lastTurn % 4 !== 3) return null
  const awards = yearAwards(state, lastTurn - 3)
  if (!awards.length) return null
  const mine = awards.filter((a) => a.airline === seat).length
  const year = getScenario(state.scenario).startYear + Math.floor(lastTurn / 4)
  return (
    <section className="year-awards" data-testid="year-awards">
      <h3>The {year} airline awards</h3>
      <p>{mine === 0 ? 'Nothing for your shelf this year.' : mine === awards.length ? 'A clean sweep. The photographers want you to hold them all.' : mine === 1 ? 'One of them is yours.' : `${mine} of them are yours.`}</p>
      <ul>{awards.map((a) => {
        const winner = state.airlines[a.airline]!, won = a.airline === seat
        return <li key={a.id} className={won ? 'won' : ''}><Trophy id={a.id} won={won} /><div><small>{a.name}</small><strong>{won ? `${winner.name} (you)` : winner.name}</strong><span>{a.detail}</span></div>
          {winner.controller === 'rival' && <BossPortrait look={bossOf(state, winner).look} ring={rivalColor(winner.id)} mood="smug" size={34} />}</li>
      })}</ul>
    </section>
  )
}

// Every year's winners, newest first.
export function AwardsHistory({ state, seat }: { state: GameState; seat: number }) {
  const years = awardYears(state), start = getScenario(state.scenario).startYear
  if (!years.length) return null
  const mine = years.flatMap((y) => y.awards).filter((a) => a.airline === seat)
  const ids = Object.keys(AWARD_NAMES) as AwardId[]
  return (
    <section className="awards-history" data-testid="awards-history">
      <h3>Annual awards</h3>
      <ul className="trophy-shelf">{ids.map((id) => { const n = mine.filter((a) => a.id === id).length; return <li key={id} className={n ? 'won' : ''}><Trophy id={id} won={n > 0} size={34} /><b>{n}</b><small>{AWARD_NAMES[id]}</small></li> })}</ul>
      <details><summary>Winners by year</summary><div className="table-scroll"><table><thead><tr className="dim"><th>Year</th>{ids.map((id) => <th key={id}>{AWARD_NAMES[id]}</th>)}</tr></thead>
        <tbody>{[...years].reverse().map((y) => <tr key={y.turn}><td>{start + y.turn / 4}</td>{ids.map((id) => { const a = y.awards.find((x) => x.id === id); return <td key={id} className={a?.airline === seat ? 'pos' : ''} title={a?.detail}>{a ? (a.airline === seat ? 'You' : state.airlines[a.airline]!.name) : '—'}</td> })}</tr>)}</tbody></table></div></details>
    </section>
  )
}
