// The last screen of a career: what happened, how it compares, and the
// company history that got it there.
import { getCity } from '../data/cities'
import { getLandmark } from '../data/landmarks'
import { landmarksOf } from '../engine/landmarks'
import { LandmarkArt } from './LandmarkArt'
import { lazy, Suspense, useMemo } from 'react'
import { ACHIEVEMENTS } from './achievements'
import { getAircraftType } from '../data/aircraft'
import { careerQuarters, flyOnBlocked } from '../engine/encore'
import { ENCORE_QUARTERS } from '../data/constants'
import { SCENARIOS, getScenario, objectiveOf } from '../data/scenarios'
import { HOUSE_RULES } from '../data/houseRules'
import { medalWon, nextMark } from '../data/medals'
import { MedalArt } from './MedalArt'
import type { GameState, Replay } from '../engine'
import { netWorth, objectiveQualified, objectiveScore, objectiveScoreAt } from '../engine/queries'
import { rulesOf } from '../engine/version'
import { trophiesOf } from './awards'
import { BossPortrait, BossQuote } from './BossPortrait'
import { bossOf, endingWord } from './bosses'
import { Dialog } from './Dialog'
import { EraScene } from './EraScene'
import { copyText, count, money, objectiveValue, plural } from './format'
import { rivalColor } from './mapStyle'
import { randomSeed } from './seeds'
import { dispatch, getChallengeTarget, getLivery, getPlayerColor, getReplay, getSession, reset, startGame, viewSeat } from './session'
import { RaceChart } from './Sparkline'
import { article, shipName } from './shipNames'
import { careerStory, epitaph } from './story'
import './ending.css'
import './landmarks.css'

const RouteMap = lazy(() => import('./RouteMap').then((m) => ({ default: m.RouteMap })))

export function CareerEnding({ state, earned, onWatchReplay }: { state: GameState; earned: string[]; onWatchReplay: (r: Replay) => void }) {
  const seat = viewSeat(), me = state.airlines[seat]!, scenario = getScenario(state.scenario)
  const obj = objectiveOf(state.scenario, state.rulesVersion)
  const score = (a: (typeof state.airlines)[number]): number => objectiveScore(a, obj.kind)
  const qualifies = (a: (typeof state.airlines)[number]): boolean => !a.bankrupt && objectiveQualified(state, a)
  const ranked = [...state.airlines].sort((a, b) =>
    Number(qualifies(b)) - Number(qualifies(a)) || (obj.higherIsBetter ? score(b) - score(a) : score(a) - score(b)))
  const won = state.winnerSeat === undefined ? state.phase === 'won' : state.winnerSeat === seat
  // Years flown past the era: the verdict was given then, and stands.
  const encore = state.encore, eraEnd = scenario.quarters - 1
  const broke = me.bankrupt || me.insolventQuarters > 0
  const archive = getSession()?.reportArchive
  const story = useMemo(() => careerStory(state, archive ?? [], seat), [state, archive, seat])
  const legacy = epitaph(state, seat)
  const gifts = landmarksOf(state, seat).filter((l) => l.opensTurn <= state.turn)
  const veteran = me.fleet.filter((a) => !a.leased).reduce<(typeof me.fleet)[number] | null>((old, a) => (old && old.ageQuarters >= a.ageQuarters ? old : a), null)
  const best = ranked.find((a) => a.id !== seat && !a.bankrupt)
  const word = best && best.controller === 'rival' ? endingWord(state, best, won) : null
  const date = (turn: number) => `${scenario.startYear + Math.floor(turn / 4)} Q${(turn % 4) + 1}`
  const total = (f: (h: (typeof me.history)[number]) => number) => me.history.reduce((n, h) => n + f(h), 0)
  const place = ranked.findIndex((a) => a.id === seat) + 1
  const stands = encore ? (encore.result === 'won' ? `${scenario.name} was won in ${date(eraEnd)}, and that stands.` : `${scenario.name} was scored in ${date(eraEnd)}, and that is history now.`) : ''
  const headline = encore && !broke ? `${me.name} is still flying` : won ? `${me.name} wins ${scenario.name}` : broke ? `${me.name} runs out of money` : best ? `${best.name} wins ${scenario.name}` : `${me.name} falls short`
  const gap = best ? Math.abs(score(me) - score(best)) : 0
  const verdict = broke ? `The last quarter was ${date(state.turn - 1)}. Two quarters in the red closed the books.${stands ? ` ${stands}` : ''}`
    : encore ? `${stands} ${['Five', 'Ten', 'Fifteen', 'Twenty', 'Twenty-five', 'Thirty', 'Thirty-five'][encore.quarters / ENCORE_QUARTERS - 1]} years later you are ${place === 1 ? 'first' : `number ${place}`} of ${ranked.length} on ${obj.label}, with ${objectiveValue(score(me), obj.unit)}.`
    : won && ranked[0]?.id !== seat ? `Past the ${objectiveValue(obj.target, obj.unit)} on ${obj.label} it took. ${ranked[0]!.name} did better still, but nobody asked you to finish first.`
    : won ? (best ? `First on ${obj.label}, ${objectiveValue(gap, obj.unit)} clear of ${best.name}.` : `Nobody else was left standing.`)
    : ranked[0]?.id === seat ? `First on ${obj.label}, but short of the ${objectiveValue(obj.target, obj.unit)} the era asked for.`
    : `${objectiveValue(gap, obj.unit)} short on ${obj.label}.`
  const medal = won && !encore ? medalWon(state.scenario, obj.target, score(me), state.rivalry) : null, higher = won && !encore && state.rivalry !== 'gentle' ? nextMark(state.scenario, obj.target, score(me)) : null
  const span = Math.max(...state.airlines.map((a) => a.history.length), 0)
  const top = Math.max(1, ...ranked.map(score))
  const duel = getChallengeTarget()
  const next = won ? SCENARIOS[SCENARIOS.findIndex((s) => s.id === state.scenario) + 1] : undefined
  const unlocked = !encore && next && SCENARIOS.some((s) => s.id === state.scenario) ? next : undefined
  const again = () => { const color = getPlayerColor() ?? undefined, livery = getLivery() ? { ...getLivery()!, given: {} } : undefined; reset(); startGame(state.scenario, randomSeed(), { name: me.name, hq: me.hq, color, livery, rivals: state.rivalry, house: state.house }) }
  return (
    <Dialog label="Career results" className="gameover-overlay" testId="gameover-overlay" onClose={() => {}}>
      {won && !encore && (
        <div className="confetti" aria-hidden="true" data-testid="confetti">
          {/* Deterministic scatter: the index drives position, drift and delay. */}
          {Array.from({ length: 28 }, (_, i) => (
            <span key={i} style={{ left: `${(i * 37) % 100}%`, background: ['#ffd166', '#4fae62', '#4fa3ff', '#d0636e', '#9d7bd8'][i % 5], animationDelay: `${(i % 7) * 0.35}s`, animationDuration: `${2.6 + (i % 5) * 0.5}s` }} />
          ))}
        </div>
      )}
      <div className="gameover-card ending">
        <EraScene year={scenario.startYear + (encore ? Math.floor((state.turn - 1) / 4) : 0)} />
        <header className="ending-head">
          <span className="eyebrow">{scenario.name}, {date(0)} to {date(Math.max(0, state.turn - 1))}</span>
          <h2 data-testid="ending-headline" className={won ? 'pos' : ''}>{headline}</h2>
          <p>{verdict}</p>
          {medal && <p className="ending-medal" data-testid="ending-medal"><MedalArt medal={medal} size={52} /><span><strong>{medal[0]!.toUpperCase() + medal.slice(1)} medal{state.rivalry === 'fierce' ? ', against fierce rivals' : ''}</strong>{state.rivalry === 'gentle' ? 'Gentle rivals. Silver and gold wait on the standard setting.' : higher ? `${higher.medal[0]!.toUpperCase() + higher.medal.slice(1)} was ${objectiveValue(higher.at - score(me), obj.unit)} away.` : 'There is nothing higher to win here.'}</span></p>}
          {state.house && !encore && <p className="ending-house" data-testid="ending-house">{won ? `Won ${HOUSE_RULES[state.house].won}.` : `House rule: ${HOUSE_RULES[state.house].name}. You kept your word.`}</p>}
          {duel && (() => {
            const mine = objectiveScore(me, duel.kind ?? 'netWorth')
            const value = (n: number) => objectiveValue(n, duel.kind ? obj.unit : 'money')
            const beat = mine > duel.worth
            return <p className={beat ? 'pos' : 'neg'} data-testid="duel-verdict">{beat
              ? `Duel won: ${value(mine)} beats ${duel.by ?? 'the challenger'}'s ${value(duel.worth)}`
              : `Duel lost: ${duel.by ?? 'the challenger'}'s ${value(duel.worth)} stood against your ${value(mine)}`}</p>
          })()}
          {unlocked && <p className="pos" data-testid="era-unlocked">{unlocked.name} is now open to you.</p>}
        </header>
        {best && word && !encore && <BossQuote testId="ending-word" name={bossOf(state, best).name} airline={best.name} look={bossOf(state, best).look} ring={rivalColor(best.id)} mood={word.mood} text={word.text} />}
        <section className="ending-legacy" data-testid="ending-legacy"><small>Remembered as</small><strong>{legacy.title}</strong><span>{legacy.because}</span>{veteran && veteran.ageQuarters >= 8 && <span data-testid="ending-veteran">The old lady of the fleet: <em>{shipName(getLivery(), veteran.id) ?? `number ${veteran.id}`}</em>, {article(getAircraftType(veteran.type).name)} {getAircraftType(veteran.type).name} of {Math.floor(veteran.ageQuarters / 4)} years</span>}</section>
        <section>
          <h3>{encore ? 'Where everybody stands' : 'Final standings'}</h3>
          <p className="dim" data-testid="objective-name">
            Scored on {obj.label}, target {objectiveValue(obj.target, obj.unit)}{rulesOf(state) >= 2 && obj.kind === 'loadFactor' ? '. Qualification requires 1.5M total boardings and three active routes.' : ''}
          </p>
          <ol className="ending-standings" data-testid="final-standings">
            {ranked.map((a) => (
              <li key={a.id} className={a.id === seat ? 'me' : ''}>
                {a.controller === 'rival' ? <BossPortrait look={bossOf(state, a).look} ring={rivalColor(a.id)} mood={a.bankrupt || won ? 'cross' : 'smug'} size={38} /> : <i className="ending-me" aria-hidden="true">{a.name[0]}</i>}
                <div>
                  <span><b>{a.name}</b>{a.bankrupt ? <em className="dim">bankrupt</em> : <strong>{objectiveValue(score(a), obj.unit)}</strong>}</span>
                  <span className="ending-bar" aria-hidden="true"><i style={{ width: `${a.bankrupt ? 0 : Math.max(1, Math.round((Math.max(0, score(a)) * 100) / top))}%`, background: a.id === seat ? undefined : rivalColor(a.id) }} /></span>
                  {!a.bankrupt && !qualifies(a) && <small className="neg">qualification not met</small>}
                  {!a.bankrupt && obj.kind !== 'netWorth' && <small className="dim">{money(netWorth(a))} net worth</small>}
                </div>
              </li>
            ))}
          </ol>
        </section>
        {span > 3 && <section className="ending-race"><h3>How the race was run</h3>
          <RaceChart height={190} label={`${obj.label} by airline over the career`} format={(v) => objectiveValue(v, obj.unit)} xLabel={date}
            series={state.airlines.map((a, i) => ({ label: a.id === seat ? `${a.name} (you)` : a.name, className: i === seat ? 'race-me' : `race-rival-${i}`,
              points: [...Array<number>(span - a.history.length).fill(0), ...a.history.map((_, q) => objectiveScoreAt(a, obj.kind, q + 1))] }))} />
        </section>}
        {gifts.length > 0 && <section data-testid="ending-gifts"><h3>What you left behind</h3><ul className="ending-gifts">{gifts.map((l) => <li key={l.id}><LandmarkArt id={l.id} built={1} /><div><strong>{getCity(l.city).name}</strong><span>{getLandmark(l.id).name}, {date(l.opensTurn)}</span></div></li>)}</ul></section>}
        {story.length > 1 && <section><h3>The company history</h3>
          <ol className="ending-story" data-testid="ending-story">{story.map((c) => <li key={`${c.turn}-${c.title}`} className={c.tone}><time>{date(c.turn)}</time><div><strong>{c.title}</strong><span>{c.detail}</span></div></li>)}</ol>
        </section>}
        {me.routes.length > 0 && <section><h3>Your route map</h3><Suspense fallback={<p className="dim">Printing the route map…</p>}><RouteMap state={state} seat={seat} /></Suspense></section>}
        <dl className="ending-figures" data-testid="career-summary">
          <div><dt>In business</dt><dd>{state.turn >= 4 ? plural(Math.floor(state.turn / 4), 'year') : plural(state.turn, 'quarter')}</dd></div>
          <div><dt>Passengers flown</dt><dd>{count(total((h) => h.pax))}</dd></div>
          <div><dt>Lifetime profit</dt><dd>{money(total((h) => h.profit))}</dd></div>
          <div><dt>Peak net worth</dt><dd>{money(me.history.reduce((n, h) => Math.max(n, h.netWorth), 0))}</dd></div>
          <div><dt>Annual awards</dt><dd>{trophiesOf(state, seat).length}</dd></div>
          <div><dt>Final network</dt><dd>{plural(me.routes.length, 'route')}</dd></div>
          <div><dt>Final fleet</dt><dd>{me.fleet.length} aircraft</dd></div>
        </dl>
        {earned.length > 0 && <section data-testid="career-achievements"><h3>Earned on the way</h3><p className="achievement-row">{ACHIEVEMENTS.filter((a) => earned.includes(a.id)).map((a) => <span key={a.id} className="event-chip" title={a.desc}>{a.icon} {a.name}</span>)}</p></section>}
        <div className="ending-actions">
          <button data-testid="new-game" className="primary-action" onClick={() => reset()}>Back to the start</button>
          {getSession()?.mode === 'solo' && !duel && flyOnBlocked(state) === null && <button data-testid="fly-on" title={`Keep this airline until ${date(careerQuarters(state) + ENCORE_QUARTERS - 1)}. The final score stands.`} onClick={() => dispatch({ type: 'fly_on' })}>Keep flying, {ENCORE_QUARTERS / 4} more years</button>}
          {getSession()?.mode === 'solo' && !duel && <button data-testid="fly-again" onClick={again}>Fly this era again</button>}
          <button data-testid="watch-replay" onClick={() => { const replay = getReplay(); if (replay) onWatchReplay(replay) }}>Watch replay</button>
          <button data-testid="copy-result" onClick={() => copyText(`${headline}. ${verdict} Remembered as ${legacy.title.toLowerCase()}: ${legacy.because.toLowerCase()}. Load Factor, seed ${state.seed}.`, 'Result')}>Copy result</button>
        </div>
      </div>
    </Dialog>
  )
}
