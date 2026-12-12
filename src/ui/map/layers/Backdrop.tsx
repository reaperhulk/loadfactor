// The map's ground: ocean, graticule and land — the flat map's baked paths or
// the globe's re-projected geography (memoized on the globe view, coarse rings
// while it turns). Everything the network is drawn on top of.

import { nightShape, sunlight, watchSun } from '../daylight'
import { useLayoutEffect, useMemo, useRef } from 'react'
import terrain from '../earth.webp'

import { MAP_LAT_MAX, BORDERS_PATH, ISLETS_PATH, WORLD_PATH, WORLD_PATH_FINE } from '../../../data/worldmap.gen'
import type { GlobeGeometry } from '../../globeGeometry'
import { GLOBE_R, globeGraticule, globeLandPath, globeLinesPath, globeProjectFull, type GlobeView } from '../globe'
import { H, W, graticulePath, x, y } from '../projection'

// Small registration crosses make the 30° × 20° grid readable even on
// broken terrain. Bake them into a single path alongside the graticule.
const crosses = Array.from({ length: 11 }, (_, i) =>
  Array.from({ length: 6 }, (_, j) =>
    `M${x(i * 30 - 150) - 1.5} ${y(j * 20 - 40)}h3m-1.5 -1.5v3`,
  ).join(''),
).join('')

export function useGlobeGeography({
  isGlobe,
  globe,
  rotating,
  globeGeometry,
}: {
  isGlobe: boolean
  globe: GlobeView
  rotating: boolean
  globeGeometry: GlobeGeometry | null
}) {
  const globeLand = useMemo(
    () =>
      isGlobe
        ? globeLandPath(globe, globe.s >= 1.8 && !rotating ? globeGeometry!.WORLD_RINGS_FINE : globeGeometry!.WORLD_RINGS)
        : '',
    [isGlobe, globe, rotating, globeGeometry],
  )

  // The rest of the globe's geography, memoized like the land: a render that
  // did not move the globe (selection, a lens, a quarter) re-projects nothing.
  const globeGrid = useMemo(() => (isGlobe ? globeGraticule(globe) : ''), [isGlobe, globe])
  const globeBorders = useMemo(
    () => (isGlobe && globe.s >= 1.35 && !rotating ? globeLinesPath(globe, globeGeometry!.BORDER_LINES) : ''),
    [isGlobe, globe, rotating, globeGeometry],
  )
  const globeIslets = useMemo(() => {
    if (!isGlobe) return null
    // The flat islet is r=1.6 in a map where 360 degrees is 960 units; the
    // globe's equator is 2*pi*R, so the same island is scaled by the ratio.
    const r = (1.6 * (2 * Math.PI * GLOBE_R * globe.s)) / W
    return globeGeometry!.ISLET_POINTS.map(([lon, lat]) => {
      const p = globeProjectFull(globe, lon, lat)
      if (p.cosc <= 0.001) return null
      return <circle key={`islet-${lon},${lat}`} cx={p.X} cy={p.Y} r={r} className="map-land map-islet" />
    })
  }, [isGlobe, globe, globeGeometry])
  return { globeLand, globeGrid, globeBorders, globeIslets }
}

export type GlobeGeography = ReturnType<typeof useGlobeGeography>

// Gradients pinned to the world, shared by the land and the sea.
export function MapDefs() {
  return (
    <defs>
      <radialGradient id="transferLight">
        <stop offset=".22" stopColor="var(--livery,var(--accent))" stopOpacity=".65" />
        <stop offset=".7" stopColor="var(--livery,var(--accent))" stopOpacity=".2" />
        <stop offset="1" stopColor="var(--livery,var(--accent))" stopOpacity="0" />
      </radialGradient>
      {/* Ocean depth: the abyssal plain is darker than the shelves, so the
          continents sit ON something instead of floating in flat black. */}
      {/* Pinned to the world, not to the rect that carries it: the sea
          rect overscans the frame (see below) and a bounding-box gradient
          would stretch and re-centre with it. */}
      {/* Flat projection only. Anchor the polar and tropical bands to the
          same latitude for every polygon, including tiny island paths. */}
      <linearGradient id="atlas" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="0" y2={H}>
        <stop className="polar-ink" />
        <stop offset=".19" className="land-stop-base" />
        <stop offset=".39" className="land-stop-light" />
        <stop offset=".57" className="land-stop-base" />
        <stop offset=".76" className="land-stop-light" />
        <stop offset="1" className="land-stop-base" />
      </linearGradient>
      <linearGradient id="landRelief" x1="0" y1="0" x2="0.25" y2="1">
        <stop offset="0" className="land-stop-light" />
        <stop offset="1" className="land-stop-base" />
      </linearGradient>
      <radialGradient
        id="seaDepth"
        gradientUnits="userSpaceOnUse"
        cx={W / 2}
        cy={H * 0.42}
        r={W * 0.56}
      >
        <stop offset="0%" className="sea-stop-shallow" />
        <stop offset="100%" className="sea-stop-deep" />
      </radialGradient>
    </defs>
  )
}

function VectorNight({ globe, animate, reduced }: { globe: GlobeView; animate: boolean; reduced: boolean }) {
  const ref = useRef<SVGPathElement>(null)
  useLayoutEffect(() => {
    function paint() {
      const shape = nightShape(sunlight(globe.cLon, globe.cLat, reduced ? 0 : performance.now()))
      ref.current?.setAttribute('d', shape.path)
      ref.current?.setAttribute('transform', shape.rotation)
    }
    if (animate) return watchSun(paint)
    paint()
  }, [globe, animate, reduced])
  return <g transform={`translate(${W / 2} ${H / 2}) scale(${GLOBE_R * globe.s})`} pointerEvents="none">
    <path ref={ref} fill="#020d20" opacity=".58" />
  </g>
}

export function MapBackdrop({
  animateSun, reduced, hasRelief,
  isGlobe,
  globe,
  rotating,
  uiScale,
  geography,
}: {
  animateSun: boolean
  reduced: boolean
  hasRelief: boolean
  isGlobe: boolean
  globe: GlobeView
  rotating: boolean
  uiScale: number
  geography: GlobeGeography
}) {
  const { globeLand, globeGrid, globeBorders, globeIslets } = geography
  return (
    <>
      {/* Paint the overscan area as well so a pan cannot expose bare edges. */}
      {!isGlobe && <rect x={-W} y={-H} width={W * 3} height={H * 3} className="map-sea map-ocean" />}
      {isGlobe ? (
        <>
          <defs>
            {/* Symmetric base lighting beneath the moving night side. */}
            <radialGradient id="globeShade" cx="50%" cy="50%" r="54%">
              <stop offset="0%" stopColor="#206587" />
              <stop offset="70%" stopColor="#0b3255" />
              <stop offset="100%" stopColor="#07172e" />
            </radialGradient>
            <radialGradient id="globeLighting" cx="50%" cy="50%" r="54%">
              <stop offset="0" stopColor="#d9f3ef" stopOpacity=".12" />
              <stop offset=".57" stopColor="#06121e" stopOpacity="0" />
              <stop offset="1" stopColor="#030b15" stopOpacity=".76" />
            </radialGradient>
            {/* Atmosphere: a thin band of scattered blue that peaks just
                outside the limb and fades both ways — a faint rim-light
                on the terrain's edge and a soft halo into space. The
                gradient is relative to the halo circle (1.12R), so the
                limb sits at 1/1.12 ≈ 0.893 of it. */}
            <radialGradient id="globeAtmosphere" cx="50%" cy="50%" r="50%">
              <stop offset=".80" stopColor="#8fc4ff" stopOpacity="0" />
              <stop offset=".875" stopColor="#8fc4ff" stopOpacity=".14" />
              <stop offset=".892" stopColor="#a5edff" stopOpacity=".8" />
              <stop offset=".92" stopColor="#3aa8ff" stopOpacity=".16" />
              <stop offset="1" stopColor="#4a86d8" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx={W / 2} cy={H / 2} r={GLOBE_R * globe.s} fill="url(#globeShade)" className="globe-disc" />
          <path d={globeGrid} className="graticule" />
          {/* Same quality ladder as the flat map: coast glow under the
              land, fine coastline and borders past the same thresholds,
              islets for the airports whose islands do not survive 1:50m.
              The one concession is mid-rotation, where every frame is a
              full re-projection: coarse rings until the globe rests. */}
          <path d={globeLand} className="map-coast-glow" />
          <path d={globeLand} className="map-land" data-testid="globe-land" />
          {globe.s >= 1.35 && !rotating && (
            <path d={globeBorders} className="map-border" />
          )}
          {globeIslets}
          {!hasRelief && <VectorNight globe={globe} animate={animateSun} reduced={reduced} />}
          <circle cx={W / 2} cy={H / 2} r={GLOBE_R * globe.s} className="globe-lighting" fill="url(#globeLighting)" pointerEvents="none" />
          <circle cx={W / 2} cy={H / 2} r={GLOBE_R * globe.s * 1.12} fill="url(#globeAtmosphere)" className="globe-atmosphere" data-testid="globe-atmosphere" pointerEvents="none" />
          <circle cx={W / 2} cy={H / 2} r={GLOBE_R * globe.s} className="globe-limb" />
        </>
      ) : (
        <>
          {/* The coast's glow is GEOMETRY, not a filter: the same path
              stroked wide underneath, and the land drawn over its inner
              half leaves a halo. It used to be an SVG drop-shadow, and an
              SVG filter's region is the bounding box of the whole world —
              WebKit re-runs that blur on every re-raster of the layer,
              which measured as the difference between a 186ms and a 46ms
              worst frame during a drag. A stroke is just another path
              pass, cheap on every engine, and at 2.5 non-scaling pixels
              it reads the same. */}
          <path d={uiScale >= 1.8 ? WORLD_PATH_FINE : WORLD_PATH} className="map-coast-glow" />
          {/* Detail that resolves: the coarse coastline is a smear at 3x,
              and the fine one is wasted bytes of curve at world view. The
              swap happens at a committed render, once per threshold
              crossing — never mid-gesture. */}
          <path d={uiScale >= 1.8 ? WORLD_PATH_FINE : WORLD_PATH} className="map-land atlas-land" />
          <image href={terrain} x={0} y={(MAP_LAT_MAX - 90) * W / 360} width={W} height={W / 2}
            opacity=".82" pointerEvents="none" aria-hidden="true" />
          <g pointerEvents="none" aria-hidden="true">
            <path d={graticulePath()} className="graticule map-graticule" />
            <path d={crosses} className="atlas-crosses" />
            <path d={`M0 ${y(0)}H${W}`} className="atlas-equator" />
          </g>
          {/* Country borders come from a separate mesh, so they are the
              borders themselves and never a second copy of the coast. */}
          {uiScale >= 1.35 && <path d={BORDERS_PATH} className="map-border" />}
          {/* Islands with an airport but too small to survive 1:50m
              generalisation — without these, Guam is an airport in open
              ocean. */}
          <path d={ISLETS_PATH} className="map-land map-islet atlas-land" />
        </>
      )}
    </>
  )
}
