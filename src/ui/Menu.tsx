// The start screen: pick up a saved career, or found an airline.
import { NewsCard } from './NewsCard'
import { MEDALS, marksOf } from '../data/medals'
import { MedalArt } from './MedalArt'
import { useEffect, useReducer, useRef, useState } from 'react'
import { CITIES } from '../data/cities'
import { SCENARIOS, SHORT_SCENARIOS, getScenario, objectiveOf } from '../data/scenarios'
import type { Replay } from '../engine'
import { HOUSE_RULE_IDS, HOUSE_RULES, houseRuleFits, isHouseRule, type HouseRuleId } from '../data/houseRules'
import { isRivalry, RIVALRY, type Rivalry } from '../data/rivalry'
import { RULES_VERSION, rulesOf } from '../engine/version'
import { ACHIEVEMENTS, loadAchievements } from './achievements'
import { AircraftArt } from './AircraftArt'
import { BuildStamp, SaveWarning } from './Chrome'
import { PassportBook } from './PassportBook'
import { DailyCard } from './DailyCard'
import { dailySeed } from './daily'
import { ConfirmButton } from './ConfirmButton'
import { EraScene } from './EraScene'
import { copyText, objectiveValue } from './format'
import { Icon } from './Icon'
import { randomSeed } from './seeds'
import {
  clearAllData, clearSaveAt, exportSave, importSave, listMpGames, listSaves, loadFame,
  loadFierce, loadHouseWins, loadMedals, nextFreeSlot,
  resumeMpGame, resumeSave, startGame, startLinkGame, type AnySave,
} from './session'
import { LIVERY_COLORS } from './livery'

// How each rival plays, in a word a new player understands.
const RIVAL_STYLE: Record<string, string> = {
  balanced: 'all-rounder', price_war: 'discounter', premium: 'luxury', fortress: 'home fortress',
}

function MedalMarks({ scenario, unit }: { scenario: string; unit: 'money' | 'count' | 'rate' }) {
  const marks = marksOf(scenario, objectiveOf(scenario, RULES_VERSION).target)
  return <p className="medal-marks"><em>{getScenario(scenario).short ? 'Reach' : 'Finish first with'}</em>{MEDALS.map((m) => <span key={m}><i className={`mark-${m}`} />{objectiveValue(marks[m], unit)}</span>)}</p>
}

function quartersFlown(save: AnySave): number {
  const commands = save.version === 1 ? save.commands : save.entries.map((e) => e.command)
  return commands.filter((c) => c.type === 'end_quarter').length
}

// Where a saved career stands: "1971 Q2", or the scenario's full run.
function saveDate(save: AnySave): string {
  const turn = quartersFlown(save)
  return `${getScenario(save.scenario).startYear + Math.floor(turn / 4)} Q${(turn % 4) + 1}`
}

function saveName(save: AnySave): string {
  return save.player?.name ?? getScenario(save.scenario).player.name
}

export function ScenarioSelect({ onWatchReplay }: { onWatchReplay: (replay: Replay) => void }) {
  const [seed, setSeed] = useState('')
  const [players, setPlayers] = useState(1) // hot-seat seats at this device

  const [airlineName, setAirlineName] = useState('')
  const [color, setColor] = useState<string>(LIVERY_COLORS[0])
  const [hq, setHq] = useState('') // '' = the scenario's authored HQ
  const [rivals, setRivals] = useState<Rivalry | ''>('') // '' = as each era was written
  const [house, setHouse] = useState<HouseRuleId | ''>('')
  const [, bumpSaves] = useReducer((n: number) => n + 1, 0)
  const [importText, setImportText] = useState('')
  const saves = listSaves()
  const savedRows = saves.map((s, slot) => ({ save: s, slot })).filter((r) => r.save !== null)
  const { overwrites } = nextFreeSlot()
  // The career to offer first: the most recently played one still in the air.
  const latest = savedRows.filter((r) => !r.save!.finished).sort((a, b) => (b.save!.savedAt ?? 0) - (a.save!.savedAt ?? 0))[0]
  // Opening a career flies it again from the first quarter. A long one takes a
  // slow phone a few seconds, so say so and let the words reach the screen.
  const [opening, setOpening] = useState(false)
  const resume = (slot: number, save: AnySave) => {
    if (quartersFlown(save) < 24) { resumeSave(slot); return }
    setOpening(true)
    setTimeout(() => { if (!resumeSave(slot)) setOpening(false) }, 60)
  }
  const fame = loadFame(), medals = loadMedals(), fierce = loadFierce(), houseWins = loadHouseWins()
  const seedOrRandom = () => seed.trim() || randomSeed()
  const custom = () => ({
    name: airlineName.trim() !== '' ? airlineName.trim() : undefined,
    hq: hq !== '' ? hq : undefined,
    color: color !== LIVERY_COLORS[0] ? color : undefined,
    rivals: rivals !== '' ? rivals : undefined,
    house: house !== '' ? house : undefined,
  })
  // A challenge link carries (scenario, seed) in the URL — determinism makes
  // the same seed the same world for everyone who opens it. `target`/`by`
  // upgrade it to a duel: the challenger's net worth is the number to beat.
  const challenge = (() => {
    const params = new URLSearchParams(window.location.search)
    const scenario = params.get('scenario')
    const chSeed = params.get('seed')
    if (!scenario || !chSeed) return null
    const rawTarget = Number.parseInt(params.get('target') ?? '', 10)
    const by = params.get('by')?.trim() || undefined
    const rulesVersion = Number(params.get('rules') ?? 1)
    try {
      return {
        scenario: getScenario(scenario),
        seed: chSeed,
        rulesVersion: rulesOf({ rulesVersion }),
        rivals: isRivalry(params.get('rivals')) ? params.get('rivals') as Rivalry : undefined,
        house: isHouseRule(params.get('house')) ? params.get('house') as HouseRuleId : undefined,
        duel: Number.isFinite(rawTarget) && (rawTarget > 0 || params.has('metric')) ? { worth: rawTarget, by, ...(params.get('metric') === getScenario(scenario).objective.kind ? { kind: getScenario(scenario).objective.kind } : {}) } : null,
      }
    } catch {
      return null
    }
  })()
  // On a phone the campaign is a rail: open it at the era to play next.
  const campaignRail = useRef<HTMLElement>(null)
  useEffect(() => {
    const rail = campaignRail.current, won = new Set([...loadFame().filter((f) => f.won).map((f) => f.scenario), ...Object.keys(medals)])
    const next = SCENARIOS.findIndex((s) => !won.has(s.id)), card = rail?.children[next] as HTMLElement | undefined
    if (rail && card && next > 0) rail.scrollLeft = card.offsetLeft - (rail.children[0] as HTMLElement).offsetLeft
    // Only where it opens; winning an era comes back through a fresh menu.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return (
    <main className="menu">
      <SaveWarning />
      <h1>Load Factor</h1>
      <p className="tagline">
        Routes. Jets. Margins. Fill the seats. <BuildStamp />
      </p>
      {latest && (
        <section className="resume-career" data-testid="resume-career">
          <div>
            <span className="eyebrow">Ready for boarding</span>
            <h2>{saveName(latest.save!)}</h2>
            <p>{getScenario(latest.save!.scenario).name} · {saveDate(latest.save!)}</p>
          </div>
          <button className="primary-action" data-testid="hero-continue" disabled={opening} onClick={() => resume(latest.slot, latest.save!)}>{opening ? 'Opening the books…' : <>Continue flying <span aria-hidden="true">→</span></>}</button>
        </section>
      )}
      <NewsCard returning={savedRows.length > 0 || fame.length > 0} />
      {/* Two years into an airline of their own, nobody is new here. */}
      {!(latest && quartersFlown(latest.save!) >= 8) && <section className="first-career" aria-labelledby="first-career-heading">
        <div><span className="eyebrow">New here? Start with The Jet Age</span>
          <h2 id="first-career-heading">Build your first airline</h2>
          <p>Choose a route, fill its seats, and keep the airline profitable. Plan at your own pace; time moves only when you fly a quarter.</p>
          <p className="dim">Your Desk compares two first routes and guides your opening three quarters. Airline details below are optional.</p>
        </div>
        {overwrites !== null ? <ConfirmButton data-testid="start-first-career" label="Start flying" confirmLabel="All slots full — replace oldest save?" onConfirm={() => startGame('jet_age', seedOrRandom(), custom(), undefined, players)} />
          : <button className={latest ? undefined : 'primary-action'} data-testid="start-first-career" onClick={() => startGame('jet_age', seedOrRandom(), custom(), undefined, players)}>Start flying <span aria-hidden="true">→</span></button>}
      </section>}
      {listMpGames().length > 0 && (
        <div className="scenario-card continue-card" data-testid="mp-games">
          <h2>Link duels</h2>
          {listMpGames().map((g) => (
            <p key={g.gameId}>
              seed “{g.seed}” · seat {g.mySeat + 1} · {g.awaiting ? 'waiting for their turn' : 'your move'}{' '}
              <button data-testid={`mp-resume-${g.gameId}`} onClick={() => resumeMpGame(g.gameId)}>
                Open
              </button>
            </p>
          ))}
        </div>
      )}
      {challenge && (
        <div className="scenario-card continue-card" data-testid="challenge-card">
          <h2>⚔ Challenge accepted?</h2>
          <p className="dim">
            {challenge.scenario.name} · seed “{challenge.seed}” — same seed, same world{challenge.rivals ? `, ${challenge.rivals} rivals` : ''}.{' '}
            {challenge.duel ? (
              <span data-testid="duel-target">
                Beat {challenge.duel.by ? <strong>{challenge.duel.by}</strong> : 'their'}{' '}
                <strong className="pos">{objectiveValue(challenge.duel.worth, challenge.duel.kind ? challenge.scenario.objective.unit : 'money')}</strong> before the deadline.
              </span>
            ) : (
              'Build the strongest airline on this seed.'
            )}
          </p>
          <button
            data-testid="start-challenge"
            onClick={() => {
              window.history.replaceState(null, '', window.location.pathname)
              startGame(challenge.scenario.id, challenge.seed, { ...custom(), rivals: challenge.rivals, house: challenge.house }, challenge.duel ?? undefined, 1, challenge.rulesVersion)
            }}
          >
            ▶ Fly the challenge
          </button>
        </div>
      )}
      {savedRows.length > 0 && (
        <div className="scenario-card continue-card saved-games">
          <h2>Saved games</h2>
          {savedRows.map(({ save, slot }, i) => (
            <p key={slot} className="save-row" data-testid={`save-slot-${slot}`}>
              <span>
                {save!.finished && (
                  <span title="this career is finished — a replayable record">🏁 </span>
                )}
                <strong>{saveName(save!)}</strong>{' '}
                <span className="dim">
                  {(() => {
                    try {
                      return getScenario(save!.scenario).name
                    } catch {
                      return save!.scenario
                    }
                  })()}{' '}
                  · {saveDate(save!)} · seed “{save!.seed}” ·{' '}
                  {quartersFlown(save!)} quarters{save!.version === 2 ? ' · hot-seat' : ''}
                </span>
              </span>{' '}
              <button data-testid={i === 0 ? 'continue-save' : `continue-save-${slot}`} disabled={opening} onClick={() => resume(slot, save!)}>
                {opening ? 'Opening…' : 'Continue'}
              </button>{' '}
              {(
                <button
                  data-testid={i === 0 ? 'watch-save-replay' : `watch-save-replay-${slot}`}
                  onClick={() => { try { rulesOf(save!); onWatchReplay(save!.version === 1 ? save! : { ...save!, commands: [] }) } catch (error) { alert(String(error)) } }}
                >
                  Watch replay
                </button>
              )}{' '}
              <button
                data-testid={`export-save-${slot}`}
                title="copy this career as JSON — paste it into Import on any browser"
                onClick={() => {
                  const json = exportSave(slot)
                  if (json) copyText(json, 'Career JSON')
                }}
              >
                Export
              </button>{' '}
              <ConfirmButton
                data-testid={`delete-save-${slot}`}
                label="Delete"
                confirmLabel="Really delete?"
                onConfirm={() => {
                  clearSaveAt(slot)
                  bumpSaves()
                }}
              />
            </p>
          ))}
          <details>
            <summary className="dim">Import a career</summary>
            <textarea
              data-testid="import-save-text"
              placeholder="paste exported save JSON here"
              rows={3}
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
            />{' '}
            <button
              data-testid="import-save"
              disabled={importText.trim() === ''}
              onClick={() => {
                const { slot, overwrites: taken } = nextFreeSlot()
                if (taken !== null) {
                  setImportText('— all slots full — delete one first —')
                  return
                }
                if (importSave(importText.trim(), slot)) {
                  setImportText('')
                  bumpSaves()
                } else {
                  setImportText('— that JSON did not replay cleanly —')
                }
              }}
            >
              import into a slot
            </button>
          </details>
        </div>
      )}
      <div className="airline-setup" data-testid="airline-setup">
        <div className="paint-preview" aria-hidden="true" style={{ '--livery': color } as React.CSSProperties}>
          <AircraftArt type="dc8_62" />
        </div>
        <h2>Your airline <span className="dim">· optional</span></h2>
        <div className="airline-fields">
          <label>
            Name
            <input value={airlineName} placeholder="scenario default" maxLength={40} onChange={(e) => setAirlineName(e.target.value)} data-testid="airline-name" />
          </label>
          <label>
            Home airport
            <select value={hq} onChange={(e) => setHq(e.target.value)} data-testid="airline-hq">
              <option value="">scenario default</option>
              {[...CITIES]
                .sort((a, b) => a.name.localeCompare(b.name))
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.id})
                  </option>
                ))}
            </select>
          </label>
          <label title="the same seed always makes the same world: share it to race a friend">
            World seed
            <input value={seed} placeholder="surprise me" onChange={(e) => setSeed(e.target.value)} data-testid="seed-input" />
          </label>
          <label>
            Rivals
            <select data-testid="rivals-select" value={rivals} onChange={(e) => setRivals(e.target.value as Rivalry | '')}>
              <option value="">Standard</option>
              {(['gentle', 'fierce'] as const).map((r) => <option key={r} value={r}>{RIVALRY[r].name}</option>)}
            </select>
          </label>
          <label>
            House rule
            <select data-testid="house-select" value={house} disabled={players > 1} onChange={(e) => setHouse(e.target.value as HouseRuleId | '')}>
              <option value="">None</option>
              {HOUSE_RULE_IDS.map((id) => <option key={id} value={id}>{HOUSE_RULES[id].name}</option>)}
            </select>
          </label>
          <label title="more than one: hot-seat — each quarter, every player plans in turn at this device">
            Players on this device
            <select data-testid="players-select" value={players} onChange={(e) => setPlayers(Number(e.target.value))}>
              {[1, 2, 3, 4].map((n) => (
                <option key={n} value={n}>{n}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="livery-row">
          <span className="livery-label">Livery:</span>{' '}
          {LIVERY_COLORS.map((c) => (
            <button
              key={c}
              className={`livery-swatch${color === c ? ' active' : ''}`}
              style={{ background: c }}
              aria-label={`livery color ${c}`}
              aria-pressed={color === c}
              data-testid={`livery-${c.slice(1)}`}
              onClick={() => setColor(c)}
            />
          ))}
        </div>
        {rivals !== '' && <p role="status" data-testid="rivals-note">{RIVALRY[rivals].blurb} The daily flight is always standard.</p>}
        {house !== '' && players === 1 && <p role="status" data-testid="house-note">{HOUSE_RULES[house].blurb} One promise, kept for a whole career in any of the six eras below. Win with it and the era wears its badge.</p>}
        <p className="dim">
          A custom HQ starts you with slots there plus footholds at the strongest nearby cities.
        </p>
      </div>
      <div className="menu-heading"><h2>The campaign</h2><p className="dim">Six eras, each won on a different measure. Win one to open the next.</p></div>
      <section className="era-scenarios" aria-label="Full careers" ref={campaignRail}>
      {SCENARIOS.map((s, si) => {
        // The unlock chain: each era opens when the previous one is WON —
        // but it's an invitation, not a wall (start anyway, twice).
        const wonIds = new Set([...fame.filter((f) => f.won).map((f) => f.scenario), ...Object.keys(medals)])
        const scores = fame.filter((f) => f.scenario === s.id && f.score !== undefined).map((f) => f.score!)
        const best = scores.length > 0 ? Math.max(...scores) : undefined
        const prev = si > 0 ? SCENARIOS[si - 1]! : null
        const locked = prev !== null && !wonIds.has(prev.id)
        return (
        <div
          key={s.id}
          className={`scenario-card scenario-era scenario-era-${s.startYear}${locked ? ' scenario-locked' : ''}`}
          data-testid={`scenario-${s.id}`}
        >
          <EraScene year={s.startYear} />
          <h2>
            {s.name}
            {medals[s.id] && <MedalArt medal={medals[s.id]!} size={30} title={`${medals[s.id]} medal won`} />}
            {fierce.includes(s.id) && <span className="fierce-mark" data-testid={`fierce-${s.id}`}>fierce</span>}
            {houseWins[s.id]?.map((id) => <span key={id} className="fierce-mark house-mark" data-testid={`house-${s.id}-${id}`} title={`Won ${HOUSE_RULES[id].won}`}>{HOUSE_RULES[id].name}</span>)}
            {locked && (
              <span className="dim" data-testid={`locked-${s.id}`} title={`unlocks when you win ${prev!.name}`}>
                {' '}
                🔒
              </span>
            )}
          </h2>
          <p>{s.description}</p>
          <p className="dim scenario-facts">
            {s.startYear}–{s.startYear + Math.floor(s.quarters / 4)} · {s.quarters} quarters · target{' '}
            {objectiveValue(objectiveOf(s.id, RULES_VERSION).target, s.objective.unit)} {s.objective.label} · vs{' '}
            {s.rivals.map((r) => `${r.name} (${RIVAL_STYLE[r.personality ?? 'balanced']})`).join(', ')}
          </p>
          <p className="scenario-chips">
            <span className="event-chip scenario-rule">{s.rules.blurb}</span>
            <span className="event-chip">✈ {s.player.name} — {s.player.hq}</span>
            <span className="event-chip">⚔ {s.rivals.length} rival{s.rivals.length > 1 ? 's' : ''}</span>
            {(s.eventWeightMult?.['oil_shock'] ?? 1) > 1 && <span className="event-chip">🛢️ volatile fuel</span>}
            {(s.eventWeightMult?.['boom'] ?? 1) > 1 && <span className="event-chip">📈 boom era</span>}
            {(s.eventWeightMult?.['conflict'] ?? 1) > 1 && <span className="event-chip">⚠️ unstable regions</span>}
          </p>
          <MedalMarks scenario={s.id} unit={s.objective.unit} />
          {best !== undefined && <p className="scenario-best">Your best: {objectiveValue(best, s.objective.unit)}</p>}
          {house !== '' && players === 1 && <p className="dim" data-testid={`house-chip-${s.id}`}>{houseRuleFits(house, s) ? `House rule: ${HOUSE_RULES[house].name}` : `${HOUSE_RULES[house].name} cannot be done here, so no house rule`}</p>}
          <div className="scenario-actions">
          {overwrites !== null || locked ? (
            <ConfirmButton
              data-testid={`start-${s.id}`}
              label={locked ? '🔒 Start' : 'Start'}
              confirmLabel={
                locked
                  ? `${prev!.name} not yet won — start anyway?`
                  : 'all slots full — overwrite your oldest save?'
              }
              onConfirm={() =>
                startGame(s.id, seedOrRandom(), custom(), undefined, players)
              }
            />
          ) : (
            <>
              <button
                data-testid={`start-${s.id}`}
                onClick={() =>
                  startGame(s.id, seedOrRandom(), custom(), undefined, players)
                }
              >
                <Icon name="play" /> Start
              </button>{' '}
              <button
                data-testid={`duel-${s.id}`}
                title="start a two-player game by link: you open the first quarter, then send the turn link to your opponent — no server, the link is the game"
                onClick={() => startLinkGame(s.id, seedOrRandom())}
              >
                <Icon name="duel" /> Duel
              </button>
            </>
          )}
          </div>
        </div>
        )
      })}
      </section>
      <DailyCard full={overwrites !== null} onFly={(scenario, day) => startGame(scenario, dailySeed(day), { ...custom(), rivals: undefined, house: undefined })} />
      <section className="short-scenarios"><h2>Short-haul sessions</h2><p className="dim">Focused challenges in 16–24 quarters. Every mandate uses the full simulation.</p>
        <div className="short-rail">
        {SHORT_SCENARIOS.map((s) => <article className="scenario-card" key={s.id} data-testid={`scenario-${s.id}`}>
          <EraScene year={s.startYear} />
          <h3>{s.name}{medals[s.id] && <MedalArt medal={medals[s.id]!} size={26} title={`${medals[s.id]} medal won`} />}</h3><p>{s.description}</p><p>{objectiveOf(s.id, RULES_VERSION).blurb}</p><MedalMarks scenario={s.id} unit={s.objective.unit} />
          <ConfirmButton label={`Start · ${s.quarters} quarters`} confirmLabel={overwrites ? 'Replace oldest save and start?' : 'Take the mandate?'} onConfirm={() => startGame(s.id, seedOrRandom(), custom(), undefined, players)} />
        </article>)}
        </div>
      </section>
      {(() => {
        if (fame.length === 0) return null
        return (
          <div className="scenario-card" data-testid="hall-of-fame">
            <h2>Past careers</h2>
            <ul className="fame-list">
              {fame.slice(0, 5).map((f, i) => (
                <li key={i}>
                  {f.won ? '🏆' : '🕯'} {f.name} — {objectiveValue(f.score ?? f.netWorth, f.score === undefined ? 'money' : getScenario(f.scenario).objective.unit)} ·{' '}
                  {(() => {
                    try {
                      return getScenario(f.scenario).name
                    } catch {
                      return f.scenario
                    }
                  })()}{' '}
                  · “{f.seed}” · {f.years}y
                </li>
              ))}
            </ul>
          </div>
        )
      })()}
      {(() => {
        const unlocked = loadAchievements()
        const have = ACHIEVEMENTS.filter((a) => unlocked[a.id]).length
        if (!have) return null
        return (
          <details className="scenario-card achievement-gallery" data-testid="achievements">
            <summary><h2>Achievements</h2><span className="dim">{have} of {ACHIEVEMENTS.length}</span></summary>
            <ul>{[...ACHIEVEMENTS].sort((a, b) => Number(!!unlocked[b.id]) - Number(!!unlocked[a.id])).map((a) => (
              <li key={a.id} className={unlocked[a.id] ? 'won' : 'locked'}>
                <i aria-hidden="true">{a.icon}</i><div><strong>{a.name}</strong><span>{a.desc}</span></div>
              </li>
            ))}</ul>
          </details>
        )
      })()}
      <PassportBook />
      {(savedRows.length > 0 || fame.length > 0) && (
        <p className="dim menu-housekeeping">
          <ConfirmButton
            data-testid="clear-all-data"
            label="clear all data"
            confirmLabel="delete every save and the hall of fame?"
            onConfirm={() => {
              clearAllData()
              bumpSaves()
            }}
          />
        </p>
      )}
    </main>
  )
}

