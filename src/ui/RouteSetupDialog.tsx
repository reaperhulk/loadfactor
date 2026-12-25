import type { ExpansionOption } from '../engine/expansion'
import { Dialog } from './Dialog'
import { TitleSign } from './TitleShelf'
import { titleName, titlesFromRoute } from './titleText'
import { PosterBand } from './PosterBand'
// Opening a route is a scheduling decision: pick the launch aircraft and the
// weekly round-trip frequency it will fly (bounded by its speed and the
// distance), plus fare and service posture. Confirm dispatches open_route.

import { useMemo, useState } from 'react'
import { getAircraftType } from '../data/aircraft'
import { distanceKm, getCity } from '../data/cities'
import type { GameState } from '../engine'
import { estimateAircraftQuarterCost, estimateWeeklySeats, fareFor, pairWeeklyDemand } from '../engine/market'
import { cabinSeats, isGrounded, networkCities, roundTripsPerWeek } from '../engine/queries'
import { forecastQuarter } from '../engine/forecast'
import { viewSeat } from './session'
import { stagePlanningCommands, usePlanningCommands, mergePlanningCommands } from './planningDrafts'
import { applyPlanningDraft } from './planActions'
import { money, signedMoney, tone } from './format'

interface RouteSetupDialogProps {
  state: GameState
  from: string
  to: string
  onClose: () => void
  preset?: Pick<ExpansionOption, 'aircraftId' | 'frequency'>
}

export function RouteSetupDialog({ state, from, to, onClose, preset }: RouteSetupDialogProps) {
  const player = state.airlines[viewSeat()]!
  const km = distanceKm(from, to)
  // The picture is of wherever is new to the network.
  const destination = networkCities(player).has(to) && !networkCities(player).has(from) ? from : to
  const candidates = player.fleet
    .filter((ac) => ac.routeId === null && !ac.reserve && !isGrounded(ac, state.turn) && getAircraftType(ac.type).rangeKm >= km)
    .sort((a, b) => {
      // Best default first: cheapest quarterly cost per seat on THIS route.
      const perSeat = (ac: typeof a) => {
        const cost = estimateAircraftQuarterCost(state, ac.type, km)
        const seats = estimateWeeklySeats(ac.type, km) * 13
        return seats > 0 ? Math.floor((cost * 1000) / seats) : Number.MAX_SAFE_INTEGER
      }
      return perSeat(a) - perSeat(b) || a.id - b.id
    })
  const [aircraftId, setAircraftId] = useState<number | null>(preset?.aircraftId ?? candidates[0]?.id ?? null)
  const chosen = candidates.find((ac) => ac.id === aircraftId) ?? null
  const maxFreq = chosen ? roundTripsPerWeek(chosen.type, km, player.operationsPolicy?.reserveBp) : 0
  const demand = pairWeeklyDemand(state, from, to)
  const suggestedFrequency = (ac: (typeof candidates)[number]) => Math.max(1, Math.min(roundTripsPerWeek(ac.type, km, player.operationsPolicy?.reserveBp), Math.ceil(demand * 0.7 / (cabinSeats(ac.type, ac.cabin) * 2))))
  const [frequency, setFrequency] = useState(preset?.frequency ?? (chosen ? suggestedFrequency(chosen) : 1))
  const [fareLevel, setFareLevel] = useState(0)
  const [serviceLevel, setServiceLevel] = useState(2)

  const clampedFreq = Math.max(1, Math.min(frequency, maxFreq))
  const seats = chosen ? cabinSeats(chosen.type, chosen.cabin) * clampedFreq * 2 : 0
  const seat = viewSeat()
  const draft = usePlanningCommands()
  const baseline = useMemo(() => forecastQuarter(state, seat), [state, seat])
  const preview = useMemo(() => aircraftId === null ? null : forecastQuarter(state, seat, mergePlanningCommands(draft, [{
    type: 'open_route', from, to, aircraftId, frequency: clampedFreq, fareLevel, serviceLevel,
  }])), [state, seat, draft, from, to, aircraftId, clampedFreq, fareLevel, serviceLevel])
  const launch = preview?.routes.find((route) => [route.from,route.to].sort().join('-') === [from,to].sort().join('-'))

  const gain = (preview?.profit ?? 0) - baseline.profit
  const filled = launch && launch.lastCapacity > 0 ? Math.round(launch.lastPax * 100 / launch.lastCapacity) : 0

  return (
    <Dialog label={`Plan ${from} to ${to}`} className="gameover-overlay" testId="route-setup" onClose={onClose}>
      <div className="gameover-card report-card review-layout route-launch-review" onClick={(e) => e.stopPropagation()}>
        <div className="dialog-heading"><h2>Open {from}–{to}</h2><button aria-label="Close route planning" onClick={onClose}>×</button></div>
        <div className="dialog-scroll">
        <PosterBand cityId={destination} className="launch-band" line><strong>{getCity(destination).name}</strong></PosterBand>
        <p className="dim">
          {km.toLocaleString('en-US')} km · demand {demand.toLocaleString('en-US')}/wk · base fare ${fareFor(km, fareLevel)}
        </p>
        {candidates.length === 0 ? (
          <>
            <p>No idle aircraft has the range for this route.</p>

          </>
        ) : (
          <>
            <label className="setup-field">
              <span>Aircraft</span>
              <select
                data-testid="route-setup-aircraft"
                data-dialog-initial-focus
                value={aircraftId ?? ''}
                onChange={(e) => {
                  const id = Number(e.target.value)
                  setAircraftId(id)
                  const ac = candidates.find((c) => c.id === id)
                  if (ac) setFrequency(suggestedFrequency(ac))
                }}
              >
                {candidates.map((ac) => {
                  const t = getAircraftType(ac.type)
                  return (
                    <option key={ac.id} value={ac.id}>
                      {t.name} · {t.seats} seats
                    </option>
                  )
                })}
              </select>
              {/* The ceiling lives under the select, not inside the option:
                  a phone-width select cut "max 21 rt/wk" to "max 21 r". */}
              {chosen && <small className="dim" data-testid="route-setup-max">Up to {maxFreq} round trips a week on this route</small>}
            </label>
            <div className="freq-row">
              <label htmlFor="freq-slider">
                Frequency <strong data-testid="route-setup-freq">{clampedFreq} rt/wk</strong>{' '}
                <span className="dim">({seats.toLocaleString('en-US')} seats/wk)</span>
              </label>
              <input
                id="freq-slider"
                type="range"
                min={1}
                max={Math.max(1, maxFreq)}
                value={clampedFreq}
                onChange={(e) => setFrequency(Number(e.target.value))}
              />
            </div>
            <div className="dossier-controls">
              <label>
                Fare:{' '}
                <select value={fareLevel} onChange={(e) => setFareLevel(Number(e.target.value))}>
                  {[-2, -1, 0, 1, 2].map((l) => (
                    <option key={l} value={l}>
                      ${fareFor(km, l)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Service:{' '}
                <select value={serviceLevel} onChange={(e) => setServiceLevel(Number(e.target.value))}>
                  <option value={1}>basic</option>
                  <option value={2}>standard</option>
                  <option value={3}>premium</option>
                </select>
              </label>
            </div>
            {preview && launch && (
              <div className="forecast-card" data-testid="route-setup-estimate" aria-live="polite">
                <p className="launch-verdict"><strong className={tone(gain)}>{signedMoney(gain)}</strong> a quarter for the airline</p>
                <div className="launch-seats" role="img" aria-label={`${filled}% of seats filled`}>{Array.from({ length: 24 }, (_, i) => <i key={i} className={i < Math.round(filled * 24 / 100) ? 'taken' : ''} />)}<span>{filled}% full{filled >= 99 && demand > seats ? ', and turning people away' : ''}</span></div>
                {titlesFromRoute(state, seat, from, to, launch.lastPax).map((t) => <p key={t.id} className="launch-title" data-testid={`launch-title-${t.id}`}><TitleSign id={t.id} color="var(--livery, var(--accent))" size={26} /><span>Would win you <strong>{titleName(t.id)}</strong>{t.from !== null && ` from ${state.airlines[t.from]!.name}`}</span></p>)}
                <dl className="decision-metrics">
                  <div><dt>Ticket sales</dt><dd>{money(launch.lastRevenue)}</dd></div>
                  <div><dt>Flight costs</dt><dd>{money(launch.lastCost)}</dd></div>
                  <div><dt>Airline profit</dt><dd className={tone(preview.profit)}>{money(preview.profit)}</dd></div>
                  <div><dt>Ending cash</dt><dd className={preview.cashAfter < 0 ? 'neg' : ''}>{money(preview.cashAfter)}</dd></div>
                </dl>
                <p className="hint">{preview.cashRequired ? `${money(preview.cashRequired)} to pay now. ` : 'Nothing to pay up front. '}A new route takes three quarters to become known. Rivals and the economy are held as they are today.</p>
              </div>
            )}
            {!!preview?.errors.length && <p role="alert">{preview.errors.map(e => e.reason).join(' · ')}</p>}
          </>
        )}
        </div>
        <div className="dialog-actions">
          {candidates.length > 0 && <>
            <button
              className="primary-action"
              data-testid="route-setup-confirm"
              disabled={!preview || !!preview.errors.length}
              onClick={() => {
                if (chosen === null) return
                if (!applyPlanningDraft([{
                  type: 'open_route',
                  from,
                  to,
                  aircraftId: chosen.id,
                  frequency: clampedFreq,
                  fareLevel,
                  serviceLevel,
                }])) return
                onClose()
              }}
            >
              ✈ Open route
            </button>{' '}
            <button data-testid="route-setup-stage" disabled={!preview || !!preview.errors.length} onClick={() => { if (aircraftId === null) return; stagePlanningCommands([{ type: 'open_route', from, to, aircraftId, frequency: clampedFreq, fareLevel, serviceLevel }]); onClose() }}>Add to plan</button>{' '}
          </>}
          <button data-testid="route-setup-cancel" onClick={onClose}>{candidates.length ? 'Cancel' : 'Close'}</button>
        </div>
      </div>
    </Dialog>
  )
}
