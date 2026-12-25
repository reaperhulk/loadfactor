// The paint shop: colours, scheme and tail emblem for the whole fleet. It
// costs nothing and changes no numbers.
import { useState } from 'react'
import { getAircraftType } from '../data/aircraft'
import type { GameState } from '../engine'
import { AircraftArt } from './AircraftArt'
import { EMBLEMS, DEFAULT_NAMES, LiveryContext, NAME_THEMES, PAINT_COLORS, PLAIN, SCHEMES, TRIM_COLORS, type Livery } from './livery'
import { RivalAircraft } from './RivalAircraft'
import { getLivery, getPlayerColor, setPaint, viewSeat } from './session'
import { shipName } from './shipNames'
import './paint.css'

const pick = <T,>(items: readonly T[]): T => items[Math.floor(Math.random() * items.length)]!

export function PaintShop({ state }: { state: GameState }) {
  const me = state.airlines[viewSeat()]!, color = getPlayerColor(), livery = getLivery() ?? PLAIN
  const types = [...new Set(me.fleet.map((a) => a.type))].sort((a, b) => getAircraftType(b).seats - getAircraftType(a).seats)
  const [chosen, setChosen] = useState<string | null>(null)
  const type = chosen && types.includes(chosen) ? chosen : types[0] ?? 'dc8_62'
  const paint = (change: Partial<Livery>) => setPaint(color, { ...livery, ...change })
  const emblem = EMBLEMS.find((e) => e.id === livery.emblem)!, scheme = SCHEMES.find((s) => s.id === livery.scheme)!
  const swatch = (c: string | null, on: boolean, label: string, act: () => void) => (
    <button key={label} className={`livery-swatch${on ? ' active' : ''}`} style={{ background: c ?? 'var(--accent)' }} aria-label={label} aria-pressed={on} title={label} onClick={act} />
  )
  return (
    <div className="paint-shop" data-testid="paint-shop">
      <div className="page-heading"><div><span className="eyebrow">Fleet</span><h2>Paint shop</h2></div></div>
      <LiveryContext value={livery}>
        <div className="paint-bay">
          <AircraftArt type={type} />
          <div className="paint-tail" aria-hidden="true"><svg viewBox="-20 -20 40 40"><path d="M-17 20L-19-20H-4L20 20Z" fill="var(--livery, var(--accent))" /><g transform="translate(-6 0)">{emblem.path ? <path d={emblem.path} fill={livery.trim} fillRule="evenodd" /> : <path d="M-14 6L12-4 16 3-12 14Z" fill={livery.trim} opacity=".85" />}</g></svg></div>
          <div className="paint-name"><strong>{me.name}</strong><small>{getAircraftType(type).name}</small></div>
        </div>
        {types.length > 1 && <div className="paint-types" role="group" aria-label="Aircraft on show">{types.map((t) => <button key={t} aria-pressed={t === type} className={t === type ? 'active' : ''} onClick={() => setChosen(t)}>{getAircraftType(t).name}</button>)}</div>}
        <div className="paint-options" data-cue="spray">
          <section><h3>Main colour</h3><div className="paint-swatches">{PAINT_COLORS.map((c, i) => swatch(c, c === color, c ? `Main colour ${i}` : 'House colour, follows the era', () => setPaint(c, livery)))}</div></section>
          <section><h3>Trim</h3><div className="paint-swatches">{TRIM_COLORS.map((c, i) => swatch(c, c === livery.trim, `Trim colour ${i + 1}`, () => paint({ trim: c })))}</div></section>
          <section><h3>Scheme</h3><div className="paint-schemes">{SCHEMES.map((s) => (
            <button key={s.id} aria-pressed={s.id === livery.scheme} className={s.id === livery.scheme ? 'active' : ''} data-testid={`scheme-${s.id}`} onClick={() => paint({ scheme: s.id })}>
              <LiveryContext value={{ ...livery, scheme: s.id }}><AircraftArt type={type} /></LiveryContext>{s.name}
            </button>
          ))}</div><p className="hint">{scheme.note}</p></section>
          <section><h3>Tail emblem</h3><div className="paint-emblems">{EMBLEMS.map((e) => (
            <button key={e.id} aria-pressed={e.id === livery.emblem} className={e.id === livery.emblem ? 'active' : ''} aria-label={e.name} title={e.name} data-testid={`emblem-${e.id}`} onClick={() => paint({ emblem: e.id })}>
              <svg viewBox="-10 -10 20 20" aria-hidden="true">{e.path ? <path d={e.path} fill="currentColor" fillRule="evenodd" /> : <path d="M-9 3L7-6 9-1-7 8Z" fill="currentColor" />}</svg>
            </button>
          ))}</div></section>
          <section className="paint-names"><h3>Names on the nose</h3><div className="paint-types" role="group" aria-label="What the aircraft are named after">{NAME_THEMES.map((n) => (
            <button key={n.id} aria-pressed={n.id === (livery.names ?? DEFAULT_NAMES)} className={n.id === (livery.names ?? DEFAULT_NAMES) ? 'active' : ''} data-testid={`names-${n.id}`} onClick={() => paint({ names: n.id })}>{n.name}</button>
          ))}</div><p className="hint" data-testid="names-sample">{(() => {
            const names = me.fleet.slice(0, 4).flatMap((a) => shipName(livery, a.id) ?? [])
            return names.length ? `${names.join(', ')}${me.fleet.length > names.length ? ' and the rest' : ''}. Open any aircraft to write your own.` : 'Just the number. You can still name an aircraft yourself from its own page.'
          })()}</p></section>
        </div>
      </LiveryContext>
      <p className="paint-actions">
        <button data-cue="spray" data-testid="paint-surprise" onClick={() => setPaint(pick(PAINT_COLORS), { ...livery, scheme: pick(SCHEMES).id, emblem: pick(EMBLEMS).id, trim: pick(TRIM_COLORS) })}>🎲 Surprise me</button>{' '}
        <button data-cue="spray" onClick={() => setPaint(null, null)} disabled={!color && !getLivery()}>Back to factory paint</button>
      </p>
      <p className="hint">Paint is free and changes no numbers. Your aircraft wear it everywhere in this career.</p>
      <h3>On the other side of the ramp</h3>
      <div className="paint-rivals">{state.airlines.filter((a) => a.id !== me.id && !a.bankrupt).map((a) => <RivalAircraft key={a.id} state={state} rivalId={a.id} />)}</div>
    </div>
  )
}
