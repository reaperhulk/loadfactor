// The management team (rules 12): three chairs at the table, and this year's
// people looking for one, each with what they would do to this very network.
import { careerQuarters } from '../engine/encore'
import { useMemo } from 'react'
import { EXEC_REVIEW_QUARTERS, EXEC_SEATS, EXEC_SEVERANCE_QUARTERS, EXEC_TERM_QUARTERS, getExecRole, SKILL_NAMES, type ExecRole, type ExecSkill } from '../data/executives'
import type { Executive, GameState } from '../engine'
import { candidatesFor, dismissalCost, execPay, hireBlocked } from '../engine/executives'
import { forecastExec, forecastWithout } from '../engine/forecast'
import { quarterOf, yearOf } from '../engine/queries'
import { BossPortrait } from './BossPortrait'
import { execPerson } from './bosses'
import { ConfirmButton } from './ConfirmButton'
import { execEffect } from './execText'
import { planningForecast } from './forecast'
import { money, plural } from './format'
import { dispatch, getPlayerColor, viewSeat } from './session'
import './team.css'

function Skill({ skill }: { skill: ExecSkill }) {
  return <span className="skill-line"><span className="project-pips" aria-hidden="true">{SKILL_NAMES.map((n, i) => <i key={n} className={i < skill ? 'on' : ''} />)}</span>{SKILL_NAMES[skill - 1]}</span>
}
function Worth({ role, gain, joining }: { role: ExecRole; gain: number | undefined; joining: boolean }) {
  if (gain === undefined) return null
  if (role === 'relations') return <p className="project-worth dim">Does not show in a forecast. Pays off in the deals you could not have signed{joining ? ', from next quarter' : ''}.</p>
  return gain > 0
    ? <p className="project-worth pos">Worth about {money(gain)} a quarter after pay</p>
    : <p className="project-worth neg">{joining ? 'Would cost' : 'Costs'} about {money(-gain)} a quarter more than they bring in today</p>
}

export function TeamPanel({ state, active }: { state: GameState; active: boolean }) {
  const seat = viewSeat(), airline = state.airlines[seat]!, team = airline.team ?? [], ring = getPlayerColor() ?? 'var(--accent, #d87457)'
  const market = candidatesFor(state).filter((c) => !state.airlines.some((a) => a.team?.some((e) => e.id === c.id)))
  const modern = (state.rulesVersion ?? 1) >= 12, flown = airline.history.length > 0 && airline.routes.length > 0
  const gains = useMemo(() => {
    if (!active || !flown || !modern) return null
    const now = planningForecast(state, seat).profit, me = state.airlines[seat]!
    return new Map<string, number>([
      ...candidatesFor(state).map((c) => [c.id, forecastExec(state, seat, c) - now] as const),
      ...(me.team ?? []).map((e) => [e.id, now - forecastWithout(state, seat, e.id)] as const),
    ])
  }, [state, seat, active, flown, modern])
  if (!modern) return <section data-testid="team"><div className="page-heading"><h2>Your team</h2></div><p className="hint">This career began under earlier rules, before airlines had a management team. New careers can hire one.</p></section>
  const left = careerQuarters(state) - state.turn, planning = state.phase === 'planning'
  const nextYear = 5 - quarterOf(state)
  return (
    <section className="team-page" data-testid="team">
      <div className="page-heading"><div><span className="eyebrow">{airline.name}</span><h2>Your team</h2></div><span className="dim">{team.length} of {EXEC_SEATS} seats filled</span></div>
      <p className="hint">Three people can sit at your table, one to a job. Their pay is agreed on the day they join and stays there while you grow. Every {EXEC_REVIEW_QUARTERS / 4} years they get better at it and ask again.</p>
      <div className="team-table">
        {Array.from({ length: EXEC_SEATS }, (_, i) => team[i] ? seatCard(team[i]) : <article key={`empty-${i}`} className="seat empty"><div className="empty-chair" aria-hidden="true" /><p className="dim">Empty chair</p></article>)}
      </div>
      <h3>Looking for work in {yearOf(state)}</h3>
      {market.length === 0
        ? <p>Everybody has found a job. New people are looking {nextYear === 1 ? 'next quarter' : `in ${nextYear} quarters`}.</p>
        : <div className="project-grid" data-testid="candidates">{market.map((c) => {
          const person = execPerson(state, c.id), blocked = hireBlocked(state, airline, c.id), pay = execPay(state, airline, c.skill)
          return <article key={c.id} className="project-card candidate" data-testid={`candidate-${c.role}`}>
            <header><BossPortrait look={person.look} ring="#8aa0ab" size={64} /><div><h3>{person.name}</h3><p>{getExecRole(c.role).title}</p><Skill skill={c.skill} /></div></header>
            <p>{execEffect(c.role, c.skill)}.</p>
            <Worth role={c.role} gain={gains?.get(c.id)} joining />
            <div className="project-action">
              <button data-testid={`hire-${c.role}`} disabled={blocked !== null || !planning} onClick={() => dispatch({ type: 'hire_exec', candidate: c.id })}>Hire for {money(pay)} a quarter</button>
              {blocked && <span className="dim">{blocked === 'insufficient cash' ? `You have ${money(airline.cash)}` : blocked[0]!.toUpperCase() + blocked.slice(1)}</span>}
            </div>
          </article>
        })}</div>}
      {market.length > 0 && <p className="hint">These people are looking until the end of the year. New ones arrive {nextYear === 1 ? 'next quarter' : `in ${nextYear} quarters`}.</p>}
    </section>
  )

  function seatCard(exec: Executive) {
    const person = execPerson(state, exec.id), served = state.turn - exec.sinceTurn, cost = dismissalCost(state, exec)
    const review = EXEC_REVIEW_QUARTERS - (served % EXEC_REVIEW_QUARTERS), term = EXEC_TERM_QUARTERS - served
    const next = Math.min(review, term)
    return <article key={exec.id} className="seat" data-testid={`seat-${exec.role}`}>
      <BossPortrait look={person.look} ring={ring} mood="warm" size={88} />
      <h4>{person.name}</h4>
      <p className="seat-title">{getExecRole(exec.role).title}</p>
      <Skill skill={exec.skill} />
      <p>{execEffect(exec.role, exec.skill)}.</p>
      <Worth role={exec.role} gain={gains?.get(exec.id)} joining={false} />
      {exec.bid && <p className="project-worth neg">{state.airlines[exec.bid.rival]!.name} has offered {money(exec.bid.payK)}. Answer at your desk.</p>}
      <p className="dim">{money(exec.payK)} a quarter. {served === 0 ? 'Starts with your next quarter.' : next >= left ? 'Here until the end.' : `${term <= review ? 'Retires' : 'Next review'} in ${plural(next, 'quarter')}.`}</p>
      <ConfirmButton className="secondary" data-testid={`dismiss-${exec.role}`} disabled={!planning || airline.cash < cost} label={served === 0 ? 'Call it off' : 'Let go'} confirmLabel={cost ? `Pay ${money(cost)} and part?` : 'Withdraw the offer?'} title={cost ? `${EXEC_SEVERANCE_QUARTERS} quarters’ pay` : undefined} onConfirm={() => dispatch({ type: 'dismiss_exec', exec: exec.id })} />
    </article>
  }
}
