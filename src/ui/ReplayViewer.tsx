import { landmarkInText } from '../data/landmarks'
import { rulesOf } from '../engine/version'
// Watch a finished (or in-progress) game re-run itself — determinism as a
// feature. The full career is refolded through the engine once, snapshotting
// at every quarter boundary; the viewer then just scrubs snapshots.

import { useEffect, useMemo, useState } from 'react'
import './replay.css'
import { ENCORE_QUARTERS } from '../data/constants'
import { getCity } from '../data/cities'
import { getProject } from '../data/projects'
import { getTitle } from '../data/titles'
import { getScenario } from '../data/scenarios'
import { applyCommandBatchFor, newGame, type GameEvent, type GameState, type Replay } from '../engine'
import { objectiveScore, objectiveScoreAt, quarterOf, yearOf } from '../engine/queries'
import { Icon } from './Icon'
import { MapView } from './MapView'
import { RaceChart } from './Sparkline'
import { EVENT_ICONS, EVENT_NAMES } from './toasts'
import { objectiveValue, plural } from './format'

const EMPTY = new Set<never>()

interface ReplayFrame {
  state: GameState
  headlines: string[] // the quarter's big beats, for the narration strip
}

// The story beats worth narrating while decades scrub past: world events,
// bankruptcies, consolidation, the player's city wins, and the ending.
function headlinesFor(state: GameState, events: GameEvent[]): string[] {
  const out: string[] = []
  const name = (i: number): string => state.airlines[i]?.name ?? `airline ${i}`
  for (const e of events) {
    switch (e.type) {
      case 'world_event_started':
        out.push(`${EVENT_ICONS[e.eventId] ?? '🌍'} ${EVENT_NAMES[e.eventId] ?? e.eventId}${e.city ? ` — ${e.city}` : ''}`)
        break
      case 'airline_bankrupt':
        out.push(`🕯️ ${name(e.airline)} went bankrupt`)
        break
      case 'rival_acquired':
        out.push(`💼 ${name(e.airline)} acquired ${name(e.target)}`)
        break
      case 'slots_granted':
        if (e.airline === 0) out.push(`🤝 ${getCity(e.city).name} grants slots`)
        break
      case 'title_won':
        if (e.airline === 0 || e.from === 0) out.push(`🎗️ ${name(e.airline)} ${e.from === undefined ? 'wins' : 'takes'} ${getTitle(e.title).name}${e.from === undefined ? '' : ` from ${name(e.from)}`}`)
        break
      case 'landmark_opened':
        out.push(`🏛️ ${getCity(e.city).name} opens ${landmarkInText(e.landmark)}, a gift from ${name(e.airline)}`)
        break
      case 'project_opened':
        if (e.airline === 0) out.push(`🏗️ The ${getProject(e.project).stages[e.stage - 1]!.name.toLowerCase()} opens`)
        break
      case 'base_opened':
        if (e.airline === 0) out.push(`🏠 A second head office opens in ${getCity(e.city).name}`)
        break
      case 'flew_on':
        out.push(`🛫 ${name(e.airline)} keeps flying after the final score`)
        break
      case 'encore_ended':
        out.push(`🛬 ${name(e.airline)} puts ${ENCORE_QUARTERS / 4} more years in the book`)
        break
      case 'game_over':
        out.push(e.result === 'won' ? `🏆 ${e.reason}` : `🕯️ ${e.reason}`)
        break
      default:
        break
    }
  }
  return out.slice(0, 4)
}

// The career refolded a quarter at a time, so that a long one can start
// playing at once while the rest is still being worked out.
function* foldQuarters(replay: Replay): Generator<ReplayFrame> {
  // The player customization is part of the replay. Without it a custom-HQ
  // career would replay against the wrong world and silently diverge.
  let state = newGame(replay.scenario, replay.seed, replay.player, replay.humanSeats, rulesOf(replay))
  yield { state, headlines: [] }
  const entries = entriesOf(replay)
  let start = 0
  for (let i = 0; i < entries.length; i++) {
    if (entries[i]!.command.type !== 'end_quarter') continue
    const res = applyCommandBatchFor(state, entries.slice(start, i + 1))
    state = res.state
    yield { state, headlines: headlinesFor(state, res.events) }
    start = i + 1
  }
  if (start < entries.length) yield { state: applyCommandBatchFor(state, entries.slice(start)).state, headlines: [] }
}

const entriesOf = (replay: Replay) => replay.entries ?? replay.commands.map((command) => ({ seat: 0, command }))

function lastFrame(replay: Replay): number {
  const entries = entriesOf(replay), ended = entries.filter((e) => e.command.type === 'end_quarter').length
  return ended + (entries.length > 0 && entries.at(-1)!.command.type !== 'end_quarter' ? 1 : 0)
}

const SLICE_MS = 20 // of folding per turn of the event loop, so the picture keeps moving
const NEWS_SHOWN = 5

function useFrames(replay: Replay): ReplayFrame[] {
  const [frames, setFrames] = useState<ReplayFrame[]>(() => [foldQuarters(replay).next().value as ReplayFrame])
  useEffect(() => {
    const fold = foldQuarters(replay), done: ReplayFrame[] = []
    let timer = 0
    const work = () => {
      const from = performance.now()
      let next = fold.next()
      for (; !next.done; next = fold.next()) { done.push(next.value); if (performance.now() - from > SLICE_MS) break }
      setFrames([...done])
      if (!next.done) timer = window.setTimeout(work)
    }
    timer = window.setTimeout(work)
    return () => window.clearTimeout(timer)
  }, [replay])
  return frames
}

export function ReplayViewer({ replay, onExit }: { replay: Replay; onExit: () => void }) {
  const frames = useFrames(replay)
  const [wanted, setIndex] = useState(0)
  const [playing, setPlaying] = useState(true)
  const [fast, setFast] = useState(false)
  const last = useMemo(() => lastFrame(replay), [replay])
  const index = Math.min(wanted, frames.length - 1)

  useEffect(() => {
    if (!playing) return
    const timer = setInterval(
      () => {
        if (document.hidden) return
        setIndex((i) => {
          if (i >= last) {
            setPlaying(false)
            return i
          }
          return i + 1
        })
      },
      fast ? 150 : 600,
    )
    return () => clearInterval(timer)
  }, [playing, fast, last])

  const state = frames[index]!.state
  const objective = getScenario(state.scenario).objective
  const score = (a: GameState['airlines'][number]) => objectiveScore(a, objective.kind)
  const date = (i: number) => `${getScenario(state.scenario).startYear + Math.floor(i / 4)} Q${(i % 4) + 1}`
  // The latest beats up to here, newest first. One quarter's news on its own
  // is gone before it can be read.
  const news: { turn: number; text: string }[] = []
  for (let i = index; i > 0 && news.length < NEWS_SHOWN; i--) for (const text of frames[i]!.headlines) if (news.length < NEWS_SHOWN) news.push({ turn: i - 1, text })
  return (
    <main className={`game replay era-${Math.min(2000, Math.max(1960, Math.floor(yearOf(state) / 10) * 10))}`} data-testid="replay-viewer">
      <header>
        <h1>Load Factor</h1>
        <span className="replay-badge">REPLAY</span>
        <span data-testid="replay-identity">
          {state.airlines[0]!.name} · {(() => {
            try {
              return getScenario(replay.scenario).name
            } catch {
              return replay.scenario
            }
          })()}
        </span>
        <span data-testid="replay-date">
          {yearOf(state)} Q{quarterOf(state)}
        </span>
        <span className="dim replay-seed">seed “{replay.seed}”</span>
        <button className="end-quarter" onClick={onExit} data-testid="replay-exit">
          Exit replay
        </button>
      </header>
      <MapView
        state={state}
        selected={null}
        routeFrom={null}
        onCityClick={() => {}}
        newRouteIds={EMPTY}
        newSlotCities={EMPTY}
        announceQuarter={false}
      />
      <div className="replay-controls">
        <button onClick={() => setIndex(0)} title="restart" aria-label="restart replay">
          <Icon name="reset" />
        </button>
        <button onClick={() => setIndex((i) => Math.max(0, i - 1))} className="replay-back" title="back one quarter" aria-label="back one quarter">
          <Icon name="chevron" />
        </button>
        <button onClick={() => setPlaying((p) => !p)} data-testid="replay-playpause" aria-label={playing ? 'pause replay' : 'play replay'}>
          <Icon name={playing ? 'pause' : 'play'} />
        </button>
        <button
          onClick={() => setIndex((i) => Math.min(last, i + 1))}
          title="forward one quarter"
          aria-label="forward one quarter"
          data-testid="replay-step"
        >
          <Icon name="chevron" />
        </button>
        <button
          className={fast ? 'active' : ''}
          onClick={() => setFast((f) => !f)}
          title="playback speed"
          aria-label="toggle playback speed"
          data-testid="replay-speed"
        >
          {fast ? '4×' : '1×'}
        </button>
        <input
          type="range"
          aria-label="replay position"
          min={0}
          max={last}
          value={index}
          onChange={(e) => {
            setPlaying(false)
            setIndex(Number(e.target.value))
          }}
        />
        <span className="dim replay-count">
          {index} of {last}
        </span>
      </div>
      <div className="replay-below">
        {/* The race so far, up to the scrub position. */}
        {index >= 2 && (
          <section className="replay-chart" data-testid="replay-chart" aria-label={`The race on ${objective.label}`}>
            <h2>{objective.label[0]!.toUpperCase() + objective.label.slice(1)}</h2>
            <RaceChart
              label={`${objective.label} by airline`}
              format={(v) => objectiveValue(v, objective.unit)}
              series={state.airlines.map((a, i) => {
                const own = a.history.map((_, q) => objectiveScoreAt(a, objective.kind, q + 1))
                return {
                  label: a.name,
                  points: [...Array<number>(Math.max(0, state.turn - own.length)).fill(0), ...own],
                  className: i === 0 ? 'race-me' : `race-rival-${i}`,
                }
              })}
              xLabel={date}
              height={180}
            />
          </section>
        )}
        {/* The story beats, so decades of oil shocks and takeovers don't
            scrub past as silently appearing arcs. */}
        {news.length > 0 && (
          <section className="replay-news" aria-label="What happened">
            <h2>What happened</h2>
            <ol data-testid="replay-headlines">{news.map((n, i) => <li key={`${n.turn}-${i}`}><time>{date(n.turn)}</time>{n.text}</li>)}</ol>
          </section>
        )}
        <section className="replay-field" aria-label="Where everybody stands">
          <h2>The field</h2>
          <ol>
            {[...state.airlines].sort((a, b) => Number(a.bankrupt) - Number(b.bankrupt) || (objective.higherIsBetter ? score(b) - score(a) : score(a) - score(b))).map((a) => (
              <li key={a.id} className={a.id === 0 ? 'me' : ''}>
                <span>{a.name}</span>
                {a.bankrupt ? <em>bankrupt</em> : <><small>{plural(a.routes.length, 'route')}</small><strong>{objectiveValue(score(a), objective.unit)}</strong></>}
              </li>
            ))}
          </ol>
        </section>
      </div>
    </main>
  )
}
