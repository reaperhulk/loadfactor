// Somebody from the airline is at the desk with a question. The card shows
// who asks, what each answer would do, and afterwards what became of it.
import { getDilemma, type DilemmaAnswer, type DilemmaEffects } from '../data/dilemmas'
import type { GameState } from '../engine'
import { answerBlocked, answerCost } from '../engine/dilemmas'
import { BossPortrait } from './BossPortrait'
import { execPerson } from './bosses'
import { dilemmaWords } from './dilemmaText'
import { money, signedPct } from './format'
import { dispatch, viewSeat } from './session'
import './dilemma.css'

interface Chip { text: string; good: boolean }
function chips(effects: DilemmaEffects, costK: number): Chip[] {
  const out: Chip[] = []
  if (costK !== 0) out.push({ text: costK > 0 ? `Costs ${money(costK)}` : `Pays ${money(-costK)}`, good: costK < 0 })
  for (const [key, name] of [['everyone', 'All passengers'], ['business', 'Business'], ['leisure', 'Leisure'], ['budget', 'Budget'], ['trust', 'Reputation']] as const) {
    const n = effects[key]
    if (n) out.push({ text: `${name} ${signedPct(n, 1)}`, good: n > 0 })
  }
  if (effects.rivals) out.push({ text: effects.rivals > 0 ? 'Every rival thinks better of you' : 'Every rival thinks worse of you', good: effects.rivals > 0 })
  return out
}
const Chips = ({ list }: { list: Chip[] }) => <ul className="dilemma-chips">{list.map((c) => <li key={c.text} className={c.good ? 'good' : 'bad'}>{c.text}</li>)}</ul>

function Likely({ answer, costK }: { answer: DilemmaAnswer; costK: number }) {
  if (!answer.gamble) return <Chips list={chips(answer, costK)} />
  const { chanceBp, good, bad } = answer.gamble
  return (
    <>
      {costK !== 0 && <Chips list={chips({}, costK)} />}
      <p className="dilemma-odds">{chanceBp / 100}% chance</p><Chips list={chips(good, 0)} />
      <p className="dilemma-odds">Otherwise</p><Chips list={chips(bad, 0)} />
    </>
  )
}

export function DilemmaCard({ state }: { state: GameState }) {
  const airline = state.airlines[viewSeat()]!, open = airline.dilemma, dilemma = open && getDilemma(open.id)
  if (!open || !dilemma || state.phase !== 'planning') return null
  const say = (text: string) => dilemmaWords(text, open.city, airline.hq)
  const person = execPerson(state, `floor|${open.id}|${open.sinceTurn}`)
  const given = open.chosen === undefined ? null : dilemma.answers[open.chosen]!
  const last = state.turn > open.sinceTurn
  return (
    <section className="dilemma" data-testid="dilemma" aria-labelledby="dilemma-title">
      <div className="dilemma-head">
        <BossPortrait look={person.look} ring="#ebc588" mood={given ? (open.good ? 'warm' : 'cross') : 'calm'} size={64} />
        <div><small>{say(dilemma.from)}</small><h2 id="dilemma-title">{say(dilemma.title)}</h2></div>
      </div>
      <p>{say(dilemma.text)}</p>
      {given ? (
        <div className="dilemma-after" role="status" data-testid="dilemma-after">
          <strong>{given.label}</strong>
          <p>{say(open.good === false ? given.gamble!.badAfter : given.after)}</p>
          <Chips list={chips(given.gamble ? (open.good ? given.gamble.good : given.gamble.bad) : given, 0)} />
        </div>
      ) : (
        <>
          <div className="dilemma-answers">{dilemma.answers.map((answer, i) => {
            const costK = answerCost(airline, answer), blocked = answerBlocked(airline, i)
            return (
              <article key={answer.label}>
                <Likely answer={answer} costK={costK} />
                <button data-cue="stamp" data-testid={`dilemma-${i}`} disabled={blocked !== null} title={blocked ?? undefined} onClick={() => dispatch({ type: 'answer_dilemma', option: i })}>{answer.label}</button>
              </article>
            )
          })}</div>
          <p className="hint">Opinions fade over a year or two. {last ? 'If you say nothing this quarter, it goes away.' : 'You may also say nothing.'}</p>
        </>
      )}
    </section>
  )
}
