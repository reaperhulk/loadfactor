// The passport on the start screen, one page of ink stamps per continent.
import { CITIES, getCity, REGION_NAMES } from '../data/cities'
import { fnv1a } from '../engine/rng'
import { loadPassport, passportPages, passportTitle } from './passport'
import './passport.css'

const INKS = ['#28507d', '#8c2f39', '#2f6b4f', '#5a3d78', '#8a5a1f'] as const

function Stamp({ city, year }: { city: string; year: number }) {
  const h = fnv1a(`stamp|${city}`), shape = (h >>> 9) % 3
  return (
    <li className={`stamp stamp-${['round', 'box', 'oval'][shape]}`} style={{ color: INKS[(h >>> 4) % INKS.length], transform: `rotate(${((h >>> 13) % 17) - 8}deg)` }}>
      <small>{city}</small><strong>{getCity(city).name}</strong><small>{year}</small>
    </li>
  )
}

export function PassportBook() {
  const passport = loadPassport(), count = Object.keys(passport).length
  if (!count) return null
  const { title, next } = passportTitle(count)
  return (
    <details className="scenario-card achievement-gallery passport" data-testid="passport">
      <summary><h2>Passport</h2><span className="dim">{count} of {CITIES.length} cities, {title.toLowerCase()}</span></summary>
      <p className="dim">Every city any of your airlines has landed in, dated by the first arrival.{next && ` Next title at ${next.at} cities: ${next.title.toLowerCase()}.`}</p>
      <div className="passport-pages">
        {passportPages(passport).map((page) => (
          <section key={page.region} data-testid={`passport-${page.region}`}>
            <header><h3>{REGION_NAMES[page.region]}</h3><span>{page.stamps.length === page.total ? 'Complete' : `${page.stamps.length} of ${page.total}`}</span></header>
            <ul>{page.stamps.map((s) => <Stamp key={s.city} {...s} />)}</ul>
          </section>
        ))}
      </div>
    </details>
  )
}
