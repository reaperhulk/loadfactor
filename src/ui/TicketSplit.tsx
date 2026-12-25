// The average ticket, and who gets what out of it.
import type { Airline, QuarterStats } from '../engine'

const SHARES = [
  { name: 'Aircraft', color: '#4fa3ff', keys: ['ownership', 'maintenance'] },
  { name: 'Crew and cabin', color: '#58c98a', keys: ['flightPay', 'salaries', 'service'] },
  { name: 'Fuel', color: '#d0636e', keys: ['fuel'] },
  { name: 'Airports', color: '#d8a052', keys: ['fees', 'slots'] },
  { name: 'Head office', color: '#a3b4d6', keys: ['admin', 'overhead', 'marketing', 'interest'] },
] as const

export function ticketShares(q: Pick<QuarterStats, 'pax' | 'revenue' | 'costs' | 'breakdown'>) {
  const each = (k: number) => Math.round((k * 1000) / q.pax)
  return {
    fare: each(q.revenue), keep: each(q.revenue) - each(q.costs),
    parts: SHARES.map((s) => ({ ...s, each: each(s.keys.reduce((n, k) => n + q.breakdown[k], 0)) })).filter((s) => s.each > 0),
  }
}

export function TicketSplit({ airline, quarter }: { airline: Airline; quarter: QuarterStats }) {
  if (quarter.pax <= 0) return null
  const { fare, keep, parts } = ticketShares(quarter), scale = Math.max(fare, parts.reduce((n, p) => n + p.each, 0), 1)
  return (
    <section className="ticket" data-testid="ticket-split" aria-label="Where the average ticket goes">
      <div className="ticket-face"><small>{airline.name}</small><strong>${fare}</strong><span>the average passenger, last quarter</span></div>
      <div className="ticket-body">
        <div className="ticket-bar" aria-hidden="true">{parts.map((p) => <i key={p.name} style={{ width: `${(p.each * 100) / scale}%`, background: p.color }} />)}{keep > 0 && <i className="ticket-keep" style={{ width: `${(keep * 100) / scale}%` }} />}</div>
        <ul>{parts.map((p) => <li key={p.name}><i style={{ background: p.color }} />{p.name} <strong>${p.each}</strong></li>)}
          <li className={keep >= 0 ? 'pos' : 'neg'}><i className="ticket-keep" />{keep >= 0 ? 'You keep' : 'You pay in'} <strong>${Math.abs(keep)}</strong></li></ul>
      </div>
    </section>
  )
}
