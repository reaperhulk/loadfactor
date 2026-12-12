import { memo, useLayoutEffect, useRef } from 'react'
import terrain from '../earth.webp'
import { GLOBE_R, type GlobeView } from '../globe'
import type { createPlanet } from '../planet'

// The canvas is centered on the same overscan layer as the SVG. The vector
// disc stays visible until the texture has actually drawn.
export const Planet = memo(function Planet({ globe, scale, rotating }: {
  globe: GlobeView
  scale: number
  rotating: boolean
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  const draw = useRef<() => void>(() => {})
  const diameter = GLOBE_R * 2 * scale * globe.s
  const size = Math.max(1, Math.min(rotating ? 384 : 1024, Math.ceil(diameter * devicePixelRatio)))
  const pose = useRef({ globe, size })
  useLayoutEffect(() => {
    pose.current = { globe, size }
    draw.current()
  }, [globe, size])

  useLayoutEffect(() => {
    const canvas = ref.current!
    let live = true
    let renderer: ReturnType<typeof createPlanet>
    const image = new Image()
    image.src = terrain
    function lost(event: Event) {
      event.preventDefault()
      delete canvas.dataset.ready
      renderer?.dispose()
      renderer = undefined
    }
    function load() {
      Promise.all([import('../planet'), image.decode()]).then(([module]) => {
        if (!live) return
        renderer = module.createPlanet(canvas, image, () => draw.current())
        draw.current = () => {
          if (!renderer) return
          const { globe, size } = pose.current
          renderer.draw(globe.cLon, globe.cLat, size)
          if (!canvas.dataset.ready) canvas.dataset.ready = 'true'
        }
        draw.current()
      }).catch(() => { /* The SVG remains fully interactive offline. */ })
    }
    canvas.addEventListener('webglcontextlost', lost)
    canvas.addEventListener('webglcontextrestored', load)
    load()
    return () => {
      live = false
      canvas.removeEventListener('webglcontextlost', lost)
      canvas.removeEventListener('webglcontextrestored', load)
      renderer?.dispose()
      draw.current = () => {}
    }
  }, [])
  return <canvas className="planet" ref={ref} aria-hidden="true" style={{ width:diameter, height:diameter }} />
})
