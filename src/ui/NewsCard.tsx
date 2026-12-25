// What changed since somebody last looked, on the start screen, for people who
// have flown before. Dismissed once, it stays away until there is more.
import { useState } from 'react'
import './news.css'

const KEY = 'loadfactor:news:v1'
export const NEWS_EDITION = 3
const NEWS: readonly { title: string; text: string; anyCareer?: boolean; edition?: number }[] = [
  { title: 'Landmarks', text: 'A late fortune finally has somewhere to go. Give a city an opera house, and be remembered for it.', edition: 3 },
  { title: 'The saleroom', text: 'A mail contract, a film, a famous chef: one sealed bid each, against rival bosses who want them too.', edition: 2 },
  { title: 'Job offers', text: 'Rivals have noticed your team. Match what they offer, or let somebody go with a handshake and a fee.', edition: 2 },
  { title: 'Titles', text: 'Longest route, most cities, busiest route: five things only one airline can be. Win one and rivals come after it.' },
  { title: 'Charters', text: 'Rent out a whole aircraft to an orchestra, a film crew or somebody else’s football fans.' },
  { title: 'Questions at the desk', text: 'What to do about the cat, the misprinted fare, and the captain’s last fly-past.' },
  { title: 'A team, and airport shares', text: 'Three people to run what you cannot, and something for a large treasury to buy.' },
  { title: 'House rules', text: 'Start a career with a promise, such as no loans and no leases, and win a badge for keeping it.' },
  { title: 'The window seat', text: 'Open any route and ride along, over real mountains to a lit-up city.', anyCareer: true },
  { title: 'Five more years', text: 'A finished career can keep flying. The final score stands, and the airline is still yours.', anyCareer: true },
  { title: 'A passport', text: 'Every city you have ever flown to, stamped, across all your careers.', anyCareer: true },
]

function seen(): number {
  try { return Number(localStorage.getItem(KEY) ?? 0) } catch { return NEWS_EDITION }
}

export function NewsCard({ returning }: { returning: boolean }) {
  const [last] = useState(seen), [open, setOpen] = useState(returning && last < NEWS_EDITION)
  if (!open) return null
  const dismiss = () => {
    try { localStorage.setItem(KEY, String(NEWS_EDITION)) } catch { /* shown again next time */ }
    setOpen(false)
  }
  return (
    <section className="news-card" data-testid="news-card" aria-labelledby="news-heading">
      <header><h2 id="news-heading">New since you last flew</h2><button data-testid="news-dismiss" onClick={dismiss}>Got it</button></header>
      <ul tabIndex={0} aria-label="What is new">{NEWS.filter((n) => (n.edition ?? 1) > last).map((n) => <li key={n.title}><strong>{n.title}</strong><span>{n.text}</span>{n.anyCareer && <small>In every career</small>}</li>)}</ul>
      <p>{NEWS.some((n) => n.anyCareer && (n.edition ?? 1) > last) ? 'The rest needs' : 'That needs'} a new career. The ones you have keep the rules they began with.</p>
    </section>
  )
}
