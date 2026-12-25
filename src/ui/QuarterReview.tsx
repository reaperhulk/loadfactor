import type { GameState } from '../engine'
import { useMemo } from 'react'
import { OperationsSummary } from './OperationsSummary'
import { forecastQuarter } from '../engine/forecast'
import { forecastRange } from './forecastRange'
import { isGrounded, quarterOf, yearOf } from '../engine/queries'
import { usePlanningDraftCount } from './planningDrafts'
import { getLot, lotInText } from '../data/auctions'
import { execPerson } from './bosses'
import { Dialog } from './Dialog'
import { money, tone } from './format'
import { viewSeat } from './session'

export function QuarterReview({ state, forecast, onClose, onConfirm, onFlyOn }: {
  state: GameState; forecast: ReturnType<typeof forecastQuarter>; onClose: () => void; onConfirm: () => void; onFlyOn?: (() => void) | undefined
}) {
  const adverse = useMemo(() => state.airlines[viewSeat()]!.operationsPolicy ? forecastQuarter(state, viewSeat(), [], { operations: 'adverse' }) : undefined, [state])
  const drafts = usePlanningDraftCount()
  const airline = state.airlines[viewSeat()]!
  const idle = airline.fleet.filter((a) => a.routeId === null && !a.reserve && !isGrounded(a, state.turn)).length
  const grounded = airline.routes.length === 0
  const losing = forecast.routes.filter((r) => r.lastRevenue < r.lastCost).length
  // What closes with the quarter and has had no answer yet.
  const wanted = airline.team?.find((e) => e.bid), lot = state.auction && getLot(state.auction.lot)
  const range = useMemo(() => forecastRange(state, viewSeat(), forecast), [state, forecast])
  return <Dialog label="Review quarter" className="gameover-overlay" testId="quarter-review" onClose={onClose}>
    <div className="report-card quarter-review review-layout">
      <div className="dialog-heading"><div><span className="eyebrow">{yearOf(state)} Q{quarterOf(state)} · planning</span><h2>Review your next quarter</h2></div><button onClick={onClose} aria-label="Close quarter review">×</button></div>
      <div className="dialog-scroll">
      {drafts > 0 && <p role="status" className="draft-warning">{drafts} unapplied changes are excluded from this forecast and will not fly. Return to planning to apply or discard them.</p>}
      <p className="review-profit"><small>Planned company net profit</small><strong className={tone(forecast.profit)}>{money(forecast.profit)}</strong>{range.low !== range.high && <span className="review-range" data-testid="review-range">Likely {money(range.low)} to {money(range.high)}</span>}</p>
      {range.drivers.length > 0 && <section className="review-drivers" data-testid="review-drivers"><h3>What could move it</h3>
        <ul>{range.drivers.map((d) => <li key={d.label}><span>{d.label}</span><span className="driver-swing">{d.low < 0 && <span className="neg">{money(d.low)}</span>}{d.low < 0 && d.high > 0 && ' / '}{d.high > 0 && <span className="pos">+{money(d.high)}</span>}</span></li>)}</ul>
      </section>}
      <dl className="cash-bridge" data-testid="review-cash-bridge">
        <div><dt>Cash now</dt><dd>{money(airline.cash)}</dd></div>
        <div><dt>Net profit after all company costs</dt><dd>{money(forecast.profit)}</dd></div>
        <div><dt>Loan principal paid</dt><dd>{money(-forecast.debtPayment)}</dd></div>
        <div className="bridge-total"><dt>Planned ending cash</dt><dd className={forecast.cashAfter < 0 ? 'neg' : ''}>{money(forecast.cashAfter)}</dd></div>
      </dl>
      {grounded && <section className="review-attention" data-testid="review-grounded"><h3>Nothing is flying yet</h3><p>You have {airline.fleet.length ? 'aircraft on the ramp and no routes' : 'no aircraft and no routes'}, so this quarter only costs money. Open a route first.</p></section>}
      {!grounded && (idle > 0 || losing > 0 || forecast.cashAfter < 0 || wanted || lot) && <section className="review-attention"><h3>Before you fly</h3>
        {forecast.cashAfter < 0 && <p className="neg">This plan ends with negative cash. Review borrowing and costs.</p>}
        {wanted && <p data-testid="review-wanted"><strong>{execPerson(state, wanted.id).name}</strong> leaves for {state.airlines[wanted.bid!.rival]!.name} when this quarter ends, unless you answer at your desk.</p>}
        {lot && <p data-testid="review-auction">{airline.sealedBidK ? <>Your bid of <strong>{money(airline.sealedBidK)}</strong> for {lotInText(lot.id)} is paid only if it wins. It is not in the numbers above.</> : <><strong>{lot.name}</strong> is sold when this quarter ends, and you have not bid.</>}</p>}
        {idle > 0 && <p><strong>{idle}</strong> unassigned aircraft still incur crew and ownership costs.</p>}
        {losing > 0 && <p><strong>{losing}</strong> route{losing === 1 ? '' : 's'} forecast a loss before fixed company costs.</p>}
      </section>}
      {!grounded && forecast.operations && <OperationsSummary summary={forecast.operations} routes={airline.routes} forecast />}
      {!grounded && adverse?.operations && <p className="review-attention" data-testid="operations-adverse">Stress case · one additional three-day repair: {adverse.operations.cancelledTrips} cancelled round trips; {money(adverse.profit)} company profit. This is an illustration, not a prediction of the next repair.</p>}
      <details><summary>What this forecast leaves out</summary><p className="hint">The point forecast holds fuel, demand and rival schedules where they are today. The range adds one step of the fuel and demand walks, events that end before this quarter flies, and what rivals on your pairs or announced campaigns could take. Deliveries, new events and disruptions are outside it.</p></details>
      </div>
      <div className="dialog-actions"><button className={grounded ? 'primary-action' : undefined} onClick={onClose}>{grounded ? 'Back to choose a route' : 'Back to planning'}</button>{onFlyOn && !grounded && drafts === 0 && forecast.cashAfter >= 0 && <button data-testid="fly-on" title="Repeats this plan each quarter and stops early for any news, offer, delivery or loss" onClick={onFlyOn}>Fly to year’s end</button>}<button className={grounded ? undefined : 'end-quarter'} data-testid="confirm-quarter" onClick={onConfirm}>Fly this quarter <span aria-hidden="true">→</span></button></div>
    </div>
  </Dialog>
}
