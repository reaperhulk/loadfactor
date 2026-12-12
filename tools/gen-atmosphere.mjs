// Stylized population glow, not observed historical lights. Public-domain
// Natural Earth populated places, 1:10m. Pass the zip directly to this tool.
// https://naturalearth.s3.amazonaws.com/10m_cultural/ne_10m_populated_places_simple.zip
import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'

const rows = execFileSync('ogr2ogr', ['-f', 'CSV', '/vsistdout/', '/vsizip/' + resolve(process.argv[2]),
  '-select', 'longitude,latitude,pop_max'], { encoding:'utf8' }).trim().split('\n').slice(1)
const w = 1536, h = w / 2
const glow = new Uint8ClampedArray(w * h * 2)
for (const row of rows) {
  const [lon, lat, pop] = row.split(',').map(Number)
  const x = w * (lon / 360 + .5), y = h * (.5 - lat / 180)
  const intensity = Math.min(1, Math.pow(pop / 4e6, .28))
  for (let j = Math.floor(y) - 6; j <= y + 6; j++) {
    for (let i = Math.floor(x) - 6; i <= x + 6; i++) {
      const d = (i + .5 - x) ** 2 + (j + .5 - y) ** 2
      glow[j * w + (i + w) % w] += intensity * (255 * Math.exp(-d) + 58 * Math.exp(-d / 11))
    }
  }
}

// The lower half stores static, stylized cloud cover. Warp periodic noise
// into long weather fronts offline so no noise passes run during a drag.
const smooth = t => t * t * (3 - 2 * t)
const mix = (a, b, t) => a + (b - a) * t
function noise(u, v, period) {
  const x = u * period, y = v * period
  const i = Math.floor(x), j = Math.floor(y)
  const value = (a, b) => {
    let n = Math.imul((a + period) % period, 374761393) + Math.imul(b, 668265263)
    n = Math.imul(n ^ n >>> 13, 1274126177)
    return ((n ^ n >>> 16) >>> 0) / 4294967296
  }
  const t = smooth(x - i)
  return mix(mix(value(i,j), value(i+1,j), t), mix(value(i,j+1), value(i+1,j+1), t), smooth(y-j))
}
for (let j = 0; j < h; j++) {
  for (let i = 0; i < w; i++) {
    const u = i / w, v = j / h
    const x = u + .058 * noise(u,v,12) + .009 * noise(u,v,46)
    const y = v + .11 * noise(u,v,9) + .028 * noise(u,v,32)
    const density = .4 * noise(x,y,17) + .28 * noise(x,y,43) + .2 * noise(x,y,97) + .12 * noise(x,y,321)
    const polarFade = Math.min(1, v * 10, (1 - v) * 10)
    glow[w * h + j * w + i] = (density - .55) * 790 * polarFade
  }
}
execFileSync('convert', ['-size', w + 'x' + (2*h), '-depth', '8', 'gray:-', '-quality', '65', 'src/ui/map/atmosphere.webp'], { input:glow })
