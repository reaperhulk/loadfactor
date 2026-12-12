import { memo, useLayoutEffect, useRef, useState } from 'react'
import { watchSun } from '../daylight'
import terrain from '../earth.webp'
import { GLOBE_R, type GlobeView } from '../globe'
import type { createPlanet } from '../planet'

// Under sustained load retain at least three times the previous 256² pixels.
const DRAG_FLOOR = 448

// The canvas is centered on the same overscan layer as the SVG. The vector
// disc stays visible until the texture has actually drawn.
export const Planet = memo(function Planet({ globe, scale, rotating, active, reduced, onReady }: {
  globe: GlobeView
  scale: number
  rotating: boolean
  reduced: boolean
  active: boolean
  onReady: (ready: boolean) => void
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  const renderer = useRef<ReturnType<typeof createPlanet>>(undefined)
  const diameter = GLOBE_R * 2 * scale * globe.s
  const size = Math.max(1, Math.min(1024, Math.ceil(diameter * devicePixelRatio)))
  const pose = useRef({ globe, size, active, reduced })
  const lost = useRef(false)
  const budget = useRef({ frames: 0, misses: 0, limit: Infinity })
  const [generation, setGeneration] = useState(0)

  useLayoutEffect(() => {
    const canvas = ref.current!
    function release() {
      onReady(false)
      delete canvas.dataset.ready
      renderer.current?.dispose()
      renderer.current = undefined
    }
    function lose(event: Event) {
      event.preventDefault()
      lost.current = true
      release()
    }
    function restore() {
      lost.current = false
      setGeneration(n => n + 1)
    }
    canvas.addEventListener('webglcontextlost', lose)
    canvas.addEventListener('webglcontextrestored', restore)
    return () => {
      canvas.removeEventListener('webglcontextlost', lose)
      canvas.removeEventListener('webglcontextrestored', restore)
      release()
    }
  }, [onReady])

  useLayoutEffect(() => {
    const canvas = ref.current!
    let cancelled = false
    let stop: (() => void) | undefined
    function draw() {
      const current = pose.current
      if (current.active) renderer.current?.draw(current.globe.cLon, current.globe.cLat, current.size, current.reduced ? 0 : performance.now())
    }
    function start() {
      if (reduced) draw()
      else stop = watchSun(draw)
    }
    // Keep a stable backing store during a drag. A pinch can change
    // the CSS diameter continuously, so resize the buffer once on release.
    const previous = pose.current
    const drag = budget.current
    if (!rotating) {
      drag.frames = drag.misses = 0
      drag.limit = Infinity
    }
    pose.current = { globe, size: rotating ? Math.min(drag.limit, previous.size) : size, active, reduced }
    if (!active) return
    if (rotating) {
      if (previous.globe.cLon === globe.cLon && previous.globe.cLat === globe.cLat) return
      draw()
      if (!renderer.current || pose.current.size <= DRAG_FLOOR) return
      // Count late frames after draws, never the gaps between slow pointer
      // events. Allow only one downshift per gesture to avoid pulsing detail.
      const frame = document.timeline.currentTime
      if (typeof frame !== 'number') return
      const request = requestAnimationFrame(now => {
        if (now - frame > 25) drag.misses++
        if (drag.misses >= 3) drag.limit = DRAG_FLOOR
        if (++drag.frames === 24) drag.frames = drag.misses = 0
      })
      return () => cancelAnimationFrame(request)
    }
    if (renderer.current) {
      start()
      return stop
    }
    // Defer first-time shader setup until the camera settles.
    const settle = window.setTimeout(() => {
      const image = new Image()
      image.src = terrain
      Promise.all([import('../planet'), image.decode()]).then(([module]) => {
        if (cancelled || lost.current) return
        renderer.current = module.createPlanet(canvas, image, draw)
        if (!renderer.current) return
        start()
        canvas.dataset.ready = 'true'
        onReady(true)
      }).catch(() => { /* The SVG remains fully interactive offline. */ })
    }, 160)
    return () => {
      stop?.()
      cancelled = true
      clearTimeout(settle)
    }
  }, [active, globe, size, rotating, reduced, onReady, generation])

  return <canvas className="planet" ref={ref} aria-hidden="true" style={{ width:diameter, height:diameter }} />
})
