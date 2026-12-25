import { AircraftArt } from './AircraftArt'
import type { FrontPage, Story } from './gazette'
import { PosterBand } from './PosterBand'
import './gazette.css'

function Art({ story }: { story: Story }) {
  if (story.aircraft) return <div className="gazette-art" aria-hidden="true"><AircraftArt type={story.aircraft} /></div>
  return story.city ? <div className="gazette-art" aria-hidden="true"><PosterBand cityId={story.city} /></div> : null
}

export function Gazette({ page }: { page: FrontPage }) {
  return (
    <article className="gazette" data-testid="gazette" aria-label={page.masthead}>
      <header><span>{page.date}</span><strong>{page.masthead}</strong><span>{page.price}</span></header>
      <h3>{page.lead.headline}</h3>
      <p className="gazette-deck">{page.lead.deck}</p>
      <Art story={page.lead} />
      {page.also.length > 0 && <ul>{page.also.map((s) => <li key={s.key}><strong>{s.headline}</strong> {s.deck}</li>)}</ul>}
    </article>
  )
}
