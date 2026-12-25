// The orders page: every aircraft on order, somewhere along its maker's line.
import { getAircraftType } from '../data/aircraft'
import type { Airline, AircraftOrder } from '../engine'
import { canWithdrawOrder, orderRefund } from '../engine/orders'
import { AircraftArt } from './AircraftArt'
import { ConfirmButton } from './ConfirmButton'
import { inQuarters, money } from './format'
import { dispatch } from './session'
import './paint.css'

const STATIONS = ['Drawing office', 'Fuselage', 'Wings and engines', 'Paint shop'] as const
// The last quarter is always the paint shop; long lead times start on paper.
export const stationOf = (quartersLeft: number): 1 | 2 | 3 | 4 => Math.max(1, Math.min(4, 5 - quartersLeft)) as 1 | 2 | 3 | 4

export function ProductionLine({ airline }: { airline: Airline }) {
  // Aircraft ordered together travel the line together: one card for the batch.
  const batches = new Map<string, AircraftOrder[]>()
  for (const o of [...airline.orders].sort((a, b) => a.quartersLeft - b.quartersLeft || a.id - b.id)) {
    const key = [o.type, o.quartersLeft, o.leased, o.launch, o.slipped, orderRefund(o), o.replacesAircraftId].join()
    batches.set(key, [...(batches.get(key) ?? []), o])
  }
  return (
    <ul className="production-line" data-testid="production-line">
      {[...batches.values()].map((batch) => {
        const o = batch[batch.length - 1]!, many = batch.length > 1
        const refund = orderRefund(o), withdraw = canWithdrawOrder(o), station = stationOf(o.quartersLeft)
        return (
          <li key={o.id} data-testid={`order-${o.id}`}>
            <AircraftArt type={o.type} build={station} />
            <div>
              <h3>{many && `${batch.length} × `}{getAircraftType(o.type).name}{o.leased && <small className="dim"> leased</small>}{o.launch && <small className="dim"> launch customer</small>}</h3>
              <ol className="stations" aria-label={`At ${STATIONS[station - 1]}`}>{STATIONS.map((s, i) => <li key={s} className={i + 1 < station ? 'done' : i + 1 === station ? 'here' : ''}><span>{s}</span></li>)}</ol>
              <p>On order, delivers <strong>{inQuarters(o.quartersLeft)}</strong>{o.slipped ? <small className="neg"> · Running late</small> : o.launch && <small className="hint"> · One new type in three runs late</small>}{withdraw && <small className="hint"> · Full refund until you advance the quarter</small>}</p>
              <ConfirmButton
                data-testid={`cancel-order-${o.id}`}
                label={o.leased ? `cancel ${many ? 'one' : 'lease'}` : withdraw ? `cancel${many ? ' one' : ''} (${money(refund)} back · full refund)` : `cancel${many ? ' one' : ''} (${money(refund)} back)`}
                confirmLabel="sure?"
                onConfirm={() => dispatch({ type: withdraw ? 'withdraw_order' : 'cancel_order', orderId: o.id })}
              />
            </div>
          </li>
        )
      })}
    </ul>
  )
}
