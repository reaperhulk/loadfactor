// The wide crop of a city's poster, loaded behind the panel it decorates.
import { lazy, Suspense, type ReactNode } from 'react'
import './poster.css'

const PosterArt = lazy(() => import('./Poster').then((m) => ({ default: m.PosterArt })))
const PosterLine = lazy(() => import('./Poster').then((m) => ({ default: m.PosterLine })))

export function PosterBand({ cityId, className = '', line = false, children }: { cityId: string; className?: string; line?: boolean; children?: ReactNode }) {
  return (
    <div className={`poster-band ${className}`} data-testid={`band-${cityId}`}>
      <Suspense fallback={null}><PosterArt cityId={cityId} wide /></Suspense>
      {(children || line) && <div className="poster-band-copy">{children}{line && <Suspense fallback={null}><PosterLine cityId={cityId} /></Suspense>}</div>}
    </div>
  )
}
