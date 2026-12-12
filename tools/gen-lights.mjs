// Stylized population glow, not observed historical lights. Public-domain
// Natural Earth populated places, 1:10m. Pass the zip directly to this tool.
// https://naturalearth.s3.amazonaws.com/10m_cultural/ne_10m_populated_places_simple.zip
import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'

const rows = execFileSync('ogr2ogr', ['-f', 'CSV', '/vsistdout/', '/vsizip/' + resolve(process.argv[2]),
  '-select', 'longitude,latitude,pop_max'], { encoding:'utf8' }).trim().split('\n').slice(1)
const w = 1536, h = w / 2
const glow = new Uint8ClampedArray(w * h)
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
execFileSync('convert', ['-size', w + 'x' + h, '-depth', '8', 'gray:-', '-quality', '78', 'src/ui/map/lights.webp'], { input:glow })
