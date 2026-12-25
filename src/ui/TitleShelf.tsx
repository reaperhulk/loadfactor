import { getScenario } from '../data/scenarios'
import { getTitle, type TitleId } from '../data/titles'
import type { GameState } from '../engine'
import { titleIncome, titlesHeld } from '../engine/titles'
import { money, plural } from './format'
import { rivalColor } from './mapStyle'
import { titleMark, titleNeeds, titleOurs, titleRoute, titleStandings, TITLE_WORTH } from './titleText'
import './titles.css'

// One pennant per title, flown in the holder's colour.
const SIGNS: Record<TitleId, string> = {
  reach: 'M8 27Q24 8 40 27M8 27m-3 0a3 3 0 1 0 6 0a3 3 0 1 0-6 0M40 27m-3 0a3 3 0 1 0 6 0a3 3 0 1 0-6 0M21 14l7 3-6 4',
  cities: 'M24 20L10 12M24 20L38 12M24 20L12 31M24 20L37 30M24 20m-4 0a4 4 0 1 0 8 0a4 4 0 1 0-8 0M10 12m-2 0a2 2 0 1 0 4 0a2 2 0 1 0-4 0M38 12m-2 0a2 2 0 1 0 4 0a2 2 0 1 0-4 0M12 31m-2 0a2 2 0 1 0 4 0a2 2 0 1 0-4 0M37 30m-2 0a2 2 0 1 0 4 0a2 2 0 1 0-4 0',
  crowd: 'M24 15m-4 0a4 4 0 1 0 8 0a4 4 0 1 0-8 0M17 31q0-9 7-9t7 9M12 18m-3 0a3 3 0 1 0 6 0a3 3 0 1 0-6 0M7 30q0-6 5-6M36 18m-3 0a3 3 0 1 0 6 0a3 3 0 1 0-6 0M41 30q0-6-5-6',
  bridge: 'M6 28H42M14 12V32M34 12V32M6 24Q12 22 14 12Q24 30 34 12Q36 22 42 24M24 22V28',
  young: 'M9 27Q20 26 26 12Q30 10 30 14L28 22L38 24L40 20M9 27Q20 31 36 27M38 9v6M35 12h6M14 12v4M12 14h4',
}
export function TitleSign({ id, color, size = 48 }: { id: TitleId; color: string | null; size?: number }) {
  return (
    <svg className={`title-sign${color ? '' : ' unheld'}`} width={size} height={size * 1.1} viewBox="0 0 48 53" aria-hidden="true" focusable="false">
      <path d="M2 1H46V44L24 52L2 44Z" style={color ? { fill: color } : undefined} />
      <path className="title-mark" d={SIGNS[id]} />
    </svg>
  )
}

export function TitleShelf({ state, seat }: { state: GameState; seat: number }) {
  if ((state.rulesVersion ?? 1) < 15) return null
  if (!state.titles) return <section className="title-shelf" data-testid="titles"><h3>Titles</h3><p className="dim">Longest route, most cities, busiest route: five titles that one airline can hold at a time. The first are given out when the opening year ends.</p></section>
  const start = getScenario(state.scenario).startYear, me = state.airlines[seat]!
  const mine = titlesHeld(state, seat).length, earned = titleIncome(state, me, me.routes.reduce((n, r) => n + r.lastRevenue, 0))
  const who = (id: number) => (id === seat ? 'you' : state.airlines[id]!.name)
  return (
    <section className="title-shelf" data-testid="titles">
      <h3>Titles</h3>
      <p className="dim">One holder at a time. Each lets an airline charge {TITLE_WORTH} more for every ticket. {mine ? <>You hold <strong className="pos">{plural(mine, 'title')}</strong>, worth about {money(earned)} a quarter.</> : 'You hold none yet.'}</p>
      <ul>{titleStandings(state, seat).map((t) => {
        const def = getTitle(t.id), yours = t.holder === seat, route = t.holder === null ? null : titleRoute(state, t.id, t.holder)
        return (
          <li key={t.id} className={yours ? 'yours' : ''} data-testid={`title-${t.id}`}>
            <TitleSign id={t.id} color={t.holder === null ? null : yours ? 'var(--livery, var(--accent))' : rivalColor(t.holder)} />
            <div>
              <h4>{def.name}</h4>
              <small>{def.blurb}</small>
              {t.holder === null ? <p>Nobody qualifies yet.</p> : <>
                <p><strong>{yours ? 'Yours' : state.airlines[t.holder]!.name}</strong> since {start + Math.floor(t.since / 4)} Q{(t.since % 4) + 1}: {titleMark(t.id, t.held)}{route ? `, ${route}` : ''}</p>
                <p className="dim">{yours
                  ? t.chaser ? `Next is ${who(t.chaser.airline)} with ${titleMark(t.id, t.chaser.score)}.` : 'Nobody else comes close.'
                  : `${t.mine === null ? (t.id === 'young' ? 'You need four aircraft to enter.' : 'You are not in the running.') : titleOurs(t.id, t.mine)} It takes ${titleNeeds(t.id, t.held)}.`}</p>
              </>}
            </div>
          </li>
        )
      })}</ul>
    </section>
  )
}
