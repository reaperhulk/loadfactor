// Company projects (rules 8): the home field on top, then one card per
// programme with what the next stage would do to this very network.
import { careerQuarters } from '../engine/encore'
import { useMemo } from 'react'
import { PROJECTS, type ProjectDef } from '../data/projects'
import { getCity } from '../data/cities'
import type { GameState } from '../engine'
import { forecastProject } from '../engine/forecast'
import { projectBlocked, projectCost, projectStage } from '../engine/projects'
import { quarterOf, yearOf } from '../engine/queries'
import { Bases } from './Bases'
import { Landmarks } from './Landmarks'
import { CampusScene } from './CampusScene'
import { planningForecast } from './forecast'
import { inQuarters, money, plural } from './format'
import { dispatch, getPlayerColor, viewSeat } from './session'
import './projects.css'

const tenths = (bp: number) => `${bp % 100 === 0 ? bp / 100 : (bp / 100).toFixed(1)}%`
function effect(def: ProjectDef, value: number, home: string): string {
  switch (def.effect) {
    case 'maintenance': return `Maintenance costs ${tenths(value)} less`
    case 'salaries': return `Crew salaries cost ${tenths(value)} less`
    case 'homeDemand': return `${tenths(value)} more travellers on every route from ${home}`
    case 'demand': return `${tenths(value)} more travellers on every route you fly`
    case 'revenue': return `${tenths(value)} more from every ticket sold`
    case 'cargo': return `$${value} of freight for every seat you fly, full or empty`
  }
}
const dateAt = (state: GameState, turn: number) => `${yearOf({ ...state, turn })} Q${quarterOf({ ...state, turn })}`

export function ProjectsPanel({ state, active }: { state: GameState; active: boolean }) {
  const seat = viewSeat(), airline = state.airlines[seat]!, building = airline.projects?.building
  const home = getCity(airline.hq).name
  const left = careerQuarters(state) - state.turn
  const flown = airline.history.length > 0 && airline.routes.length > 0
  const gains = useMemo(() => {
    if (!active || !flown) return null
    const base = planningForecast(state, seat).profit
    return new Map(PROJECTS.map((def) => [def.id, forecastProject(state, seat, def.id) - base]))
  }, [state, seat, active, flown])
  if ((state.rulesVersion ?? 1) < 8) return <section className="projects-page" data-testid="projects"><div className="page-heading"><h2>Projects</h2></div><p className="hint">This career began under earlier rules, before company projects existed. New careers can build them.</p></section>
  const done = Object.values(airline.projects?.built ?? {}).reduce((sum, n) => sum + n, 0)
  return (
    <section className="projects-page" data-testid="projects">
      <div className="page-heading"><div><span className="eyebrow">{airline.name}, {home}</span><h2>Projects</h2></div><span className="dim">{done ? `${plural(done, 'stage')} open of ${PROJECTS.length * 3}` : 'Nothing built yet'}</span></div>
      <CampusScene projects={airline.projects} livery={getPlayerColor() ?? 'var(--accent, #d87457)'} quarter={quarterOf(state)} year={yearOf(state)} />
      <p className="projects-status" role="status" data-testid="project-status">{building
        ? <><strong>{PROJECTS.find((p) => p.id === building.id)!.stages[building.stage - 1]!.name}</strong> is under construction and opens {inQuarters(building.opensTurn - state.turn)}, in {dateAt(state, building.opensTurn)}.</>
        : 'Your builders are free. They take one project at a time, and what they finish works for the rest of the career.'}</p>
      <div className="project-grid">
        {PROJECTS.map((def) => {
          const stage = projectStage(airline, def.id), next = def.stages[stage], busy = building?.id === def.id
          const blocked = next ? projectBlocked(state, airline, def.id) : null
          const cost = next ? projectCost(state, def.id, stage + 1) : 0
          const gain = gains?.get(def.id) ?? 0
          const payback = gain > 0 ? Math.ceil(cost / gain) : null
          const late = next !== undefined && payback !== null && payback > left - next.quarters
          return (
            <article key={def.id} className={`project-card${busy ? ' building' : ''}${next ? '' : ' complete'}`} data-testid={`project-${def.id}`}>
              <header><h3>{def.name}</h3><span className="project-pips" role="img" aria-label={`${stage} of ${def.stages.length} stages open`}>{def.stages.map((s, i) => <i key={s.name} className={i < stage ? 'on' : i === stage && busy ? 'busy' : ''} />)}</span></header>
              {stage > 0 && <p className="project-now"><strong>{def.stages[stage - 1]!.name}</strong><span>{effect(def, def.stages[stage - 1]!.value, home)}</span></p>}
              {next ? <>
                <p className="project-next"><strong>{busy ? 'Building' : 'Next'}: {next.name}</strong><span>{effect(def, next.value, home)}</span></p>
                {!busy && yearOf(state) >= def.availableFrom && gains && <p className={`project-worth ${late ? 'neg' : 'dim'}`}>{payback === null ? 'Would not pay on today’s network' : <>Worth about {money(gain)} a quarter today{late ? `, but it needs ${plural(payback, 'quarter')} to pay back and ${left} remain` : `, paid back in ${plural(payback, 'quarter')}`}</>}</p>}
                {!busy && <div className="project-action">
                  <button data-testid={`build-${def.id}`} disabled={blocked !== null || state.phase !== 'planning'} onClick={() => dispatch({ type: 'start_project', project: def.id })}>Build for {money(cost)}</button>
                  <span className="dim">{blocked && !building ? (blocked === 'insufficient cash' ? `You have ${money(airline.cash)}` : blocked[0]!.toUpperCase() + blocked.slice(1)) : `${plural(next.quarters, 'quarter')} to build`}</span>
                </div>}
                {busy && <p className="project-worth dim">Opens {dateAt(state, building.opensTurn)}</p>}
              </> : <p className="project-worth pos">Complete</p>}
            </article>
          )
        })}
      </div>
      <Bases state={state} active={active} />
      <Landmarks state={state} active={active} />
    </section>
  )
}
