import { memo, useLayoutEffect, useRef, useState } from 'react'
import { watchSun } from '../daylight'
import terrain from '../earth.webp'
import { GLOBE_R, type GlobeView } from '../globe'
import type { createPlanet } from '../planet'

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
  const pose = useRef({ globe, size, active })
  const lost = useRef(false)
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
      if (current.active) renderer.current?.draw(current.globe.cLon, current.globe.cLat, current.size, reduced ? 0 : performance.now())
    }
    function start() {
      if (reduced) draw()
      else stop = watchSun(draw)
    }
    // Avoid allocating a full-sized buffer between successive drags. When
    // the first interaction is a spin, defer shader compilation as well.
    const previous = pose.current.globe
    pose.current = { globe, size: Math.min(256, size), active }
    if (!active) return
    if (rotating || previous.cLon !== globe.cLon || previous.cLat !== globe.cLat) draw()
    if (rotating) return
    const settle = window.setTimeout(() => {
      pose.current = { globe, size, active }
      if (renderer.current) return start()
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
