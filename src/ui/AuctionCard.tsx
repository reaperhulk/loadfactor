// The saleroom. One lot, one sealed envelope each: what it does, what it is
// worth to this network, who else is in the room, and the bid. The quarter
// after, every envelope is on the table.
import { useMemo, useState } from 'react'
import { getLot, type LotId } from '../data/auctions'
import type { GameEvent, GameState } from '../engine'
import { bidBlocked, lotQuarters } from '../engine/auctions'
import { forecastLot } from '../engine/forecast'
import { getCity } from '../data/cities'
import { BossPortrait } from './BossPortrait'
import { bossLine, bossOf } from './bosses'
import { planningForecast } from './forecast'
import { money, plural } from './format'
import { rivalColor } from './mapStyle'
import { dispatch, getPlayerColor, getSession, viewSeat } from './session'
import { LotArt } from './LotArt'
import './dilemma.css'
import './auction.css'

export function lotEffect(state: GameState, seat: number, id: LotId, payK = 0): string {
  const lot = getLot(id), pct = `${lot.bp / 100}%`
  switch (lot.effect) {
    case 'income': return `Pays ${money(payK)} every quarter`
    case 'home': return `Tickets to and from ${getCity(state.airlines[seat]!.hq).name} sell for ${pct} more`
    case 'everywhere': return `${pct} more travellers on every route`
    case 'fuel': return `Fuel costs ${pct} less`
    case 'fares': return `Every ticket sells for ${pct} more`
  }
}

type Sold = Extract<GameEvent, { type: 'lot_sold' }>
function Result({ state, sold, seat }: { state: GameState; sold: Sold; seat: number }) {
  const lot = getLot(sold.lot), mine = sold.bids.find((b) => b.airline === seat), won = sold.winner === seat
  const top = sold.bids[0]!, next = sold.bids[1], winner = state.airlines[top.airline]!
  // The rival with something to say: whoever beat you, or whoever you beat.
  const talker = won ? (next ? state.airlines[next.airline]! : null) : winner.controller === 'rival' ? winner : null
  const word = talker?.controller === 'rival' && mine ? bossLine(state, talker, won ? 'auction_lost' : 'auction_won') : null
  const held = won ? state.airlines[seat]!.lots?.find((l) => l.lot === sold.lot) : undefined
  return (
    <section className="dilemma auction" data-testid="auction-result" aria-labelledby="auction-result-title">
      <div className="auction-top">
        <LotArt id={lot.id} />
        <div>
          <small>The envelopes are open</small>
          <h2 id="auction-result-title">{won ? `${lot.name} is yours` : `${lot.name} goes to ${winner.name}`}</h2>
          <p>{won ? (next ? `You paid ${money(top.amountK)}, ${money(top.amountK - next.amountK)} more than you needed to.` : `You paid ${money(top.amountK)}. Nobody else had written anything.`)
            : mine ? `You were ${money(top.amountK - mine.amountK)} short.` : 'You did not bid.'}{held ? ` ${lotEffect(state, seat, lot.id, held.payK)}, for ${plural(held.untilTurn - state.turn, 'quarter')}.` : ''}</p>
        </div>
      </div>
      <ol className="auction-bids">{sold.bids.map((b, i) => (
        <li key={b.airline} className={b.airline === seat ? 'me' : ''} style={{ animationDelay: `${(sold.bids.length - 1 - i) * 0.35}s` }}>
          <span>{b.airline === seat ? 'You' : state.airlines[b.airline]!.name}</span>
          <i style={{ width: `${Math.max(4, Math.round((b.amountK / top.amountK) * 100))}%`, background: b.airline === seat ? getPlayerColor() ?? 'var(--accent)' : rivalColor(b.airline) }} />
          <strong>{money(b.amountK)}</strong>
        </li>
      ))}</ol>
      {word && talker && <div className="auction-word"><BossPortrait look={bossOf(state, talker).look} ring={rivalColor(talker.id)} mood={word.mood} size={44} /><p>“{word.text}”<small>{bossOf(state, talker).name}, {talker.name}</small></p></div>}
    </section>
  )
}

function Saleroom({ state, seat }: { state: GameState; seat: number }) {
  const open = state.auction!, lot = getLot(open.lot), me = state.airlines[seat]!, quarters = lotQuarters(state)
  const each = useMemo(() => forecastLot(state, seat) - planningForecast(state, seat).profit, [state, seat])
  const worth = Math.max(0, each * quarters), most = Math.min(me.cash, Math.max(open.reserveK * 3, Math.ceil(worth * 1.25)))
  // Steps a person would write on a cheque: about a hundred along the slider.
  const step = [10, 25, 50, 100, 250, 500, 1000, 2500, 5000].find((s) => (most - open.reserveK) / s <= 100) ?? 10000
  const least = Math.ceil(open.reserveK / step) * step
  const [draft, setDraft] = useState(() => Math.max(least, Math.min(most, Math.round((worth * 0.6) / step) * step)))
  const sealed = me.sealedBidK, amount = sealed ?? draft, blocked = bidBlocked(state, me, amount), left = worth - amount
  const rivals = state.airlines.filter((a) => a.controller === 'rival' && !a.bankrupt)
  return (
    <section className="dilemma auction" data-testid="auction" aria-labelledby="auction-title">
      <div className="auction-top">
        <LotArt id={lot.id} />
        <div><small>Under the hammer this quarter</small><h2 id="auction-title">{lot.name}</h2><p>{lot.blurb}</p></div>
      </div>
      <ul className="dilemma-chips"><li className="good">{lotEffect(state, seat, lot.id, open.payK)}</li><li className="good">For {plural(quarters, 'quarter')}, from the next one</li></ul>
      <p>On today’s network that is worth about <strong className={worth > 0 ? 'pos' : ''} data-testid="auction-worth">{money(worth)}</strong> to you in all. One sealed bid each. The highest wins and pays what it wrote.{lot.effect === 'everywhere' && worth < open.reserveK * 2 ? ' It is worth more to an airline with empty seats to fill.' : ''}</p>
      <ul className="auction-room" aria-label="Also in the room">{rivals.map((r) => {
        const keen = lot.likes === (r.personality ?? 'balanced'), broke = r.cash * 3 < open.reserveK * 10
        return <li key={r.id}><BossPortrait look={bossOf(state, r).look} ring={rivalColor(r.id)} mood={broke ? 'cross' : keen ? 'smug' : 'calm'} size={40} /><span>{r.name}<small>{broke ? 'Short of cash' : keen ? 'Wants this one' : 'In the room'}</small></span></li>
      })}{state.airlines.filter((a) => a.controller === 'player' && a.id !== seat && !a.bankrupt).map((a) => <li key={a.id}><span>{a.name}<small>Will not say</small></span></li>)}</ul>
      {sealed === undefined ? (
        most < least ? <p className="hint">Bidding starts at {money(open.reserveK)}, which is more than you have.</p> : <div className="auction-bid">
          <label htmlFor="auction-amount">Your bid <strong>{money(draft)}</strong></label>
          <input id="auction-amount" data-testid="auction-amount" type="range" min={least} max={Math.max(least, Math.floor(most / step) * step)} step={step} value={draft} aria-valuetext={money(draft)} onChange={(e) => setDraft(Number(e.target.value))} />
          <p className="hint">{left >= 0 ? `If it wins, you keep about ${money(left)} of what it is worth.` : `If it wins, you pay about ${money(-left)} more than it is worth to you.`} Bidding starts at {money(open.reserveK)}.</p>
          <button className="primary-action" data-cue="stamp" data-testid="auction-seal" disabled={blocked !== null} title={blocked ?? undefined} onClick={() => dispatch({ type: 'place_bid', amountK: draft })}>Seal the envelope</button>
        </div>
      ) : (
        <div className="auction-sealed" role="status" data-testid="auction-sealed">
          <span className="envelope" aria-hidden="true" />
          <p><strong>{money(sealed)}, sealed.</strong> The envelopes open when the quarter ends. The money leaves only if you win.{blocked ? ' You can no longer cover it, so it will not count.' : ''}</p>
          <button className="link-btn" data-testid="auction-withdraw" onClick={() => dispatch({ type: 'place_bid', amountK: 0 })}>Take it back</button>
        </div>
      )}
    </section>
  )
}

export function AuctionCard({ state }: { state: GameState }) {
  if (state.phase !== 'planning') return null
  const seat = viewSeat(), last = getSession()?.reportArchive.at(-1)
  const sold = last?.turn === state.turn - 1 ? last.events.find((e): e is Sold => e.type === 'lot_sold' && e.winner !== null) : undefined
  return <>
    {sold && <Result state={state} sold={sold} seat={seat} />}
    {state.auction && <Saleroom key={`${state.turn}-${seat}`} state={state} seat={seat} />}
  </>
}
