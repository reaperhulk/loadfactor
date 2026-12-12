import { expect, it } from 'vitest'
import { DAY_MS, sunlight } from '../map/daylight'
import { globeProjectFull, GLOBE_R } from '../map/globe'
import { W, H } from '../map/projection'

it('keeps geographic noon fixed under camera rotation and advances westward', () => {
  for (const [lon, lat] of [[-100, 0], [-40, 30], [-150, -25]] as const) {
    const p = globeProjectFull({ cLon: lon, cLat: lat, s: 1 }, -100, 0)
    const noon = sunlight(lon, lat, 0)
    expect(noon.x).toBeCloseTo((p.X - W/2) / GLOBE_R)
    expect(noon.y).toBeCloseTo((H/2 - p.Y) / GLOBE_R)
    expect(noon.z).toBeCloseTo(p.cosc)
    expect(sunlight(lon, lat, DAY_MS)).toEqual(noon)
    expect(sunlight(lon, lat, DAY_MS / 2).z).toBeCloseTo(-noon.z)
  }
  expect(sunlight(170, 0, DAY_MS / 4).z).toBeCloseTo(1)
})
