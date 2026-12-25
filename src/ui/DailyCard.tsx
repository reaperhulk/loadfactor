import { useState } from 'react'
import { objectiveOf } from '../data/scenarios'
import { RULES_VERSION } from '../engine/version'
import { ConfirmButton } from './ConfirmButton'
import { dailyMedal, dailyScenario, dailyShareText, dailyStreak, dayOf, lastWeek, loadDaily } from './daily'
import { copyText, objectiveValue, plural } from './format'
import { MedalArt } from './MedalArt'

const label = (day: string, options: Intl.DateTimeFormatOptions) => new Date(day).toLocaleString('en-US', { ...options, timeZone: 'UTC' })

export function DailyCard({ full, onFly }: { full: boolean; onFly: (scenario: string, day: string) => void }) {
  const [today] = useState(() => dayOf(Date.now())), s = dailyScenario(today), log = loadDaily(), mine = log[today]
  const streak = dailyStreak(log, today), name = mine ? 'Fly it again' : 'Fly today’s seed'
  const fly = () => onFly(s.id, today)
  return (
    <section className="daily-card" data-testid="daily-card">
      <div className="daily-dial" aria-hidden="true"><strong>{Number(today.slice(8))}</strong><span>{label(today, { month: 'long' })}</span></div>
      <div className="daily-brief">
        <h2>Daily challenge: {s.name}</h2>
        <p>{objectiveOf(s.id, RULES_VERSION).blurb}</p>
        <p className="dim">{mine
          ? <>Your best today: <strong data-testid="daily-best">{objectiveValue(mine.score, s.objective.unit)}</strong>{mine.won ? '' : ', not a win yet'}.</>
          : <>{s.quarters} quarters on the same seed as everyone else. A new one opens at midnight UTC.</>}</p>
      </div>
      <ol className="daily-week" aria-label="Your last seven days">
        {lastWeek(today).map((day) => {
          const r = log[day], medal = dailyMedal(day, r), text = `${label(day, { weekday: 'long' })}: ${!r ? 'not flown' : medal ? `${medal} medal` : 'flown, not won'}`
          return <li key={day} className={`${r ? 'flown' : ''}${day === today ? ' today' : ''}`} title={text}>
            <span aria-hidden="true">{label(day, { weekday: 'narrow' })}</span>
            {medal ? <MedalArt medal={medal} size={26} title={text} /> : <i role="img" aria-label={text}>{r ? '✈' : ''}</i>}
          </li>
        })}
        {streak > 1 && <li className="daily-streak">{plural(streak, 'day')} in a row</li>}
      </ol>
      <div className="daily-actions">
        {full ? <ConfirmButton data-testid="start-daily" label={name} confirmLabel="All slots full. Replace the oldest save?" onConfirm={fly} />
          : <button data-testid="start-daily" onClick={fly}>{name}</button>}
        {mine && <button data-testid="copy-daily" onClick={() => copyText(dailyShareText(today, mine, streak), 'Daily result')}>Copy result</button>}
      </div>
    </section>
  )
}
