// A call to a rival's boss (rules 9): how they feel about you, what they would
// agree to today and at what price, and the airport slots they could spare.
import { useMemo, useState } from 'react'
import { getCity } from '../data/cities'
import { CARTEL_CHANCE_BP, CODESHARE_DEMAND_BP, FARES_YIELD_BP, PACTS, type PactKind } from '../data/pacts'
import { applyCommand, type Airline, type GameState } from '../engine'
import { takeoverQuote } from '../engine/takeover'
import { forecastPact } from '../engine/forecast'
import { activePact, cartelFine, contestedPairs, pactQuote, sharedCities, slotSale, standingOf } from '../engine/pacts'
import { netWorth, quarterOf, slotCities, slotsHeld, slotsUsed, totalDebt, yearOf } from '../engine/queries'
import { BossPortrait } from './BossPortrait'
import { bossLine, bossOf, callLine, type Topic } from './bosses'
import { ConfirmButton } from './ConfirmButton'
import { Dialog } from './Dialog'
import { planningForecast } from './forecast'
import { money, plural, signed, signedMoney, tone } from './format'
import { rivalColor } from './mapStyle'
import { dispatch, viewSeat } from './session'
import './diplomacy.css'

export function feeling(standing: number): { word: string; tone: string } {
  if (standing <= -25) return { word: 'Hostile', tone: 'neg' }
  if (standing < -8) return { word: 'Cold', tone: 'neg' }
  if (standing < 8) return { word: 'Polite', tone: 'dim' }
  if (standing < 25) return { word: 'Friendly', tone: 'pos' }
  return { word: 'Warm', tone: 'pos' }
}
const when = (state: GameState, turn: number): string => `Q${quarterOf({ ...state, turn })} ${yearOf({ ...state, turn })}`

export function Standing({ rival, seat }: { rival: Airline; seat: number }) {
  const value = standingOf(rival, seat), { word, tone: color } = feeling(value)
  return (
    <div className="standing" data-testid={`standing-${rival.id}`}>
      <span>Feels about you</span>
      <span className="standing-track" role="img" aria-label={`${word}, ${signed(value)} of 100`}><i style={{ left: `${(value + 100) / 2}%` }} /></span>
      <strong className={color}>{word} <small>{signed(value)}</small></strong>
    </div>
  )
}

const NAMES: Record<PactKind, string> = { truce: 'Truce', codeshare: 'Codeshare', fares: 'A quiet word on fares' }

function effectOf(state: GameState, me: Airline, rival: Airline, kind: PactKind): string {
  if (kind === 'truce') return 'Neither of you opens a route the other already flies, and any raid on you is called off.'
  if (kind === 'codeshare') {
    const shared = sharedCities(me, rival)
    return `You sell each other’s flights. ${CODESHARE_DEMAND_BP / 100}% more travellers for both on routes through ${shared.length ? `the ${plural(shared.length, 'city', 'cities')} you share` : 'cities you both serve'}, and a truce with it.`
  }
  const fine = cartelFine(state, me.id, rival.id), pairs = contestedPairs(me, rival).length
  return `Both of you stop undercutting${pairs ? ` on the ${pairs === 1 ? 'one route' : plural(pairs, 'route')} you share` : ''}: ${FARES_YIELD_BP / 100}% more revenue there. Illegal. A ${CARTEL_CHANCE_BP / 100}% chance each quarter of being caught${fine > 0 ? `, and a fine near ${money(fine)}` : ''}.`
}

// The agreements in force with one rival, for its card.
export function Agreements({ state, rival, seat }: { state: GameState; rival: Airline; seat: number }) {
  const running = PACTS.map((p) => activePact(state, seat, rival.id, p.id)).filter((p) => p !== null)
  if (!running.length) return null
  return <p className="agreements" data-testid={`agreements-${rival.id}`}>{running.map((p) => <span key={p.kind}>{NAMES[p.kind]} until {when(state, p.untilTurn)}</span>)}</p>
}

// The largest thing you can ask of a rival: to stop being one.
function MergerOffer({ state, rival, seat }: { state: GameState; rival: Airline; seat: number }) {
  const me = state.airlines[seat]!, quote = takeoverQuote(state, seat, rival.id)
  const gain = useMemo(() => {
    if (!quote.ok) return null
    const after = applyCommand(state, { type: 'acquire_rival', target: rival.id }).state
    return planningForecast(after, seat).profit - planningForecast(state, seat).profit
  }, [state, seat, rival.id, quote.ok])
  if (!quote.kind) return null
  const shared = contestedPairs(me, rival).length, fresh = rival.routes.length - shared, debt = totalDebt(rival)
  // What the price holds beyond the books: the player's worth drops by it today.
  const goodwill = quote.priceK - netWorth(rival)
  return (
    <ul className="deal-list"><li className="merger" data-testid="deal-merger">
      <div>
        <h3>{quote.kind === 'rescue' ? 'Rescue the airline' : 'Buy the whole airline'}</h3>
        <p>{plural(rival.fleet.length, 'aircraft', 'aircraft')}, {plural(fresh, 'new route')}{shared ? ` (and the ${plural(shared, 'route')} you both fly become yours alone)` : ''}, every airport slot, {rival.cash >= 0 ? `a treasury of ${money(rival.cash)}` : `an overdraft of ${money(-rival.cash)}`}{debt > 0 ? ` and debts of ${money(debt)}` : ''}.</p>
        {quote.kind === 'merger' && <p className="dim">The price is what it is worth, three years of its profits and its owner’s premium. The other airlines will trust you less.</p>}
        {quote.ok && goodwill > 0 && <p className="dim">{money(goodwill)} of it buys the name and the profits to come, and leaves your net worth today.</p>}
        {gain !== null && <p className="deal-worth">About <strong className={tone(gain)}>{signedMoney(gain)}</strong> a quarter for you today.</p>}
      </div>
      {quote.ok
        ? <ConfirmButton data-testid="buy-airline" data-cue="stamp" className="primary-action" label={`Buy for ${money(quote.priceK)}`} confirmLabel={`Buy ${rival.name}?`} onConfirm={() => dispatch({ type: 'acquire_rival', target: rival.id })} />
        : <span className="deal-no dim">{quote.reason!.startsWith('standing') ? `Not yet: they must like you more (${signed(quote.needs)})` : quote.reason!.startsWith('insufficient cash') ? `They want ${money(quote.priceK)}` : `No: ${quote.reason}`}</span>}
    </li></ul>
  )
}

export function DiplomacyCall({ state, rivalId, onClose }: { state: GameState; rivalId: number; onClose: () => void }) {
  const seat = viewSeat(), me = state.airlines[seat]!, rival = state.airlines[rivalId]!, boss = bossOf(state, rival)
  const [reply, setReply] = useState<Topic | null>(null)
  const worth = useMemo(() => {
    const base = planningForecast(state, seat).profit
    return new Map((['codeshare', 'fares'] as const).map((kind) => [kind, activePact(state, seat, rivalId, kind) || !pactQuote(state, seat, rivalId, kind).needs ? 0 : forecastPact(state, seat, rivalId, kind) - base]))
  }, [state, seat, rivalId])
  const word = reply ? bossLine(state, rival, reply) : callLine(state, rival, seat)
  const sales = slotCities(rival).map((city) => ({ city, ...slotSale(state, seat, rivalId, city) })).filter((s) => s.slots > 0)
    .sort((a, b) => getCity(b.city).biz + getCity(b.city).tour - getCity(a.city).biz - getCity(a.city).tour || (a.city < b.city ? -1 : 1))
  const act = (command: Parameters<typeof dispatch>[0], topic: Topic) => {
    if (!dispatch(command).some((e) => e.type === 'command_rejected')) setReply(topic)
  }
  return (
    <Dialog label={`Call ${boss.name}`} className="gameover-overlay" testId="diplomacy" onClose={onClose}>
      <div className="gameover-card report-card review-layout diplomacy" onClick={(e) => e.stopPropagation()}>
        <div className="dialog-heading"><h2>{boss.name}</h2><button aria-label="Close call" onClick={onClose}>×</button></div>
        <div className="dialog-scroll">
          <div className="call-head" style={{ '--ring': rivalColor(rival.id) } as React.CSSProperties}>
            <BossPortrait look={boss.look} ring={rivalColor(rival.id)} mood={word.mood} size={104} />
            <div><blockquote data-testid="call-word" aria-live="polite">“{word.text}”</blockquote><small>{rival.name} · {boss.style}</small></div>
          </div>
          <Standing rival={rival} seat={seat} />
          <p className="standing-why dim">{(() => {
            const shared = contestedPairs(me, rival).length
            return activePact(state, seat, rivalId) ? 'Improves every quarter an agreement runs.' : shared ? `Suffers while you compete on ${plural(shared, 'route')}. Leaving one mends it.` : 'Improves slowly while you keep out of each other’s way.'
          })()}</p>
          <ul className="deal-list">
            {PACTS.map(({ id }) => {
              const live = activePact(state, seat, rivalId, id), quote = pactQuote(state, seat, rivalId, id), gain = id === 'truce' ? 0 : worth.get(id)!
              return (
                <li key={id} className={live ? 'live' : ''} data-testid={`deal-${id}`}>
                  <div>
                    <h3>{NAMES[id]}{live && <span className="pos"> · until {when(state, live.untilTurn)}</span>}</h3>
                    <p>{effectOf(state, me, rival, id)}</p>
                    {!live && gain !== 0 && <p className="deal-worth">About <strong className={tone(gain)}>{signedMoney(gain)}</strong> a quarter for you today. They gain too.</p>}
                  </div>
                  {live
                    ? <ConfirmButton data-testid={`end-${id}`} label="Break it" confirmLabel="Break your word?" onConfirm={() => act({ type: 'end_pact', rival: rivalId, pact: id }, 'betrayed')} />
                    : quote.ok
                      ? <button className="primary-action" data-cue="stamp" data-testid={`propose-${id}`} onClick={() => act({ type: 'propose_pact', rival: rivalId, pact: id }, 'agreed')}>{quote.priceK ? `Agree for ${money(quote.priceK)}` : 'Agree'}</button>
                      : <span className="deal-no dim">{quote.reason === 'insufficient cash' ? `They want ${money(quote.priceK)}` : quote.reason!.startsWith('standing') ? `Not yet: they want to like you more (${signed(quote.needs)})` : quote.reason!.includes('already') ? 'Covered by your codeshare' : `No: ${quote.reason}`}</span>}
                </li>
              )
            })}
          </ul>
          {(state.rulesVersion ?? 1) >= 11 && <MergerOffer state={state} rival={rival} seat={seat} />}
          <details className="slot-sales" data-testid="slot-sales">
            <summary>Spare airport slots <span className="dim">{sales.length ? plural(sales.length, 'airport') : 'none today'}</span></summary>
            {sales.length > 0 && <><p className="hint">Dearer than the airport authority, but there is no waiting list.</p><ul>{sales.map((s) => {
              const held = slotsHeld(me, s.city)
              return <li key={s.city}><span><strong>{getCity(s.city).name}</strong> <small className="dim">{held ? `you use ${slotsUsed(me, s.city)} of ${held}` : 'new to you'}</small></span>{s.ok || s.reason === 'insufficient cash'
                ? <button data-cue="stamp" data-testid={`buy-slots-${s.city}`} disabled={!s.ok} onClick={() => act({ type: 'buy_slots', rival: rivalId, city: s.city }, 'sold')}>{plural(s.slots, 'slot')} for {money(s.priceK)}</button>
                : <span className="dim">Not to you, not now</span>}</li>
            })}</ul></>}
          </details>
        </div>
        <div className="dialog-actions"><button data-dialog-initial-focus onClick={onClose}>Hang up</button></div>
      </div>
    </Dialog>
  )
}
