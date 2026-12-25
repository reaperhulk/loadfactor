// A rival wants somebody from the team (rules 17). Who asks, what they pay,
// and what that person is worth here, with the two ways to answer.
import { useMemo } from 'react'
import { getExecRole } from '../data/executives'
import type { GameState } from '../engine'
import { releaseFee } from '../engine/executives'
import { forecastWithout } from '../engine/forecast'
import { BossPortrait } from './BossPortrait'
import { bossLine, bossOf, execPerson } from './bosses'
import { execEffect } from './execText'
import { planningForecast } from './forecast'
import { money } from './format'
import { rivalColor } from './mapStyle'
import { dispatch, viewSeat } from './session'
import './dilemma.css'

export function JobOffer({ state }: { state: GameState }) {
  const seat = viewSeat(), exec = state.airlines[seat]!.team?.find((e) => e.bid)
  const brings = useMemo(() => !exec || exec.role === 'relations' ? null : planningForecast(state, seat).profit + exec.payK - forecastWithout(state, seat, exec.id), [state, seat, exec])
  if (!exec?.bid || state.phase !== 'planning') return null
  const { bid } = exec, rival = state.airlines[bid.rival]!, boss = bossOf(state, rival), person = execPerson(state, exec.id)
  const word = bossLine(state, rival, 'poach', person.name.split(' ')[0]), job = getExecRole(exec.role).title.toLowerCase()
  const answer = (choice: 'match' | 'release') => dispatch({ type: 'answer_bid', exec: exec.id, answer: choice })
  return (
    <section className="dilemma job-offer" data-testid="job-offer" aria-labelledby="job-offer-title">
      <div className="dilemma-head">
        <BossPortrait look={boss.look} ring={rivalColor(rival.id)} mood={word.mood} size={64} />
        <div><small>{boss.name}, {rival.name}</small><h2 id="job-offer-title">They want your {job}</h2></div>
        <BossPortrait look={person.look} ring="#ebc588" size={64} />
      </div>
      <p>“{word.text}”</p>
      <p>{person.name} earns {money(exec.payK)} a quarter with you and has been offered {money(bid.payK)}. {execEffect(exec.role, exec.skill)}{brings !== null && brings > 0 ? `, worth about ${money(brings)} a quarter on today’s plan` : ''}.</p>
      <div className="dilemma-answers">
        <article>
          <ul className="dilemma-chips"><li className="good">{person.name.split(' ')[0]} stays</li><li className="bad">{money(bid.payK - exec.payK)} more a quarter</li></ul>
          <button data-cue="stamp" data-testid="bid-match" onClick={() => answer('match')}>Match {money(bid.payK)}</button>
        </article>
        <article>
          <ul className="dilemma-chips"><li className="good">{rival.name} pays you {money(releaseFee(exec))}</li><li className="good">And thinks better of you</li><li className="bad">{rival.name} gets a good {job}</li></ul>
          <button data-cue="stamp" data-testid="bid-release" onClick={() => answer('release')}>Shake hands and let go</button>
        </article>
      </div>
      <p className="hint">Say nothing and {person.name.split(' ')[0]} leaves at the end of the quarter, for no fee. Airlines you have an agreement with do not do this.</p>
    </section>
  )
}
