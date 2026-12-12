// Public-domain Natural Earth II with shaded relief and water, 1:50m.
// https://naturalearth.s3.amazonaws.com/50m_raster/NE2_50M_SR_W.zip
// node tools/gen-terrain.mjs /path/to/NE2_50M_SR_W.zip
// GDAL and ImageMagick are authoring tools only. Keep the complete 2:1
// plate for the sphere, including the poles outside the flat viewport.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const width = 2304, height = width / 2
const tmp = mkdtempSync(join(tmpdir(), 'lf-terrain-'))
const rgb = join(tmp, 'earth.bin')
const source = '/vsizip/' + resolve(process.argv[2]) + '/NE2_50M_SR_W/NE2_50M_SR_W.tif'
const clamp = (x) => Math.min(1, Math.max(0, x))
const mix = (a, b, t) => a + (b - a) * t

try {
  execFileSync('gdal_translate', ['-q', '-of', 'ENVI', '-co', 'INTERLEAVE=BIP', '-outsize', String(width), String(height), '-r', 'average', source, rgb])
  const data = readFileSync(rgb)
  const result = new Uint8ClampedArray(data.length)
  // Compress the daylight plate into a darker range for bright network ink.
  // Local luminance contrast brings the relief back after downsampling.
  for (let i = 0; i < data.length; i += 3) {
    const r = data[i], g = data[i + 1], b = data[i + 2]
    const stride = width * 3
    const relief = i < stride || i >= data.length - stride ? 0 :
      g - (data[i - stride + 1] + data[i + stride + 1] + data[i - 2] + data[i + 4]) / 4
    if (b - r > 42) {
      const depth = clamp((g - 133) / 43)
      result[i] = 4 + 10 * depth + relief * .4
      result[i + 1] = 21 + 78 * depth + relief * .4
      result[i + 2] = 46 + 83 * depth + relief * .4
    } else {
      const sand = clamp((r - g + 22) / 43)
      const ice = clamp((b - 209) / 32)
      const shade = (g - 202) * .63 + relief * .48
      result[i] = mix(26 + 102 * sand, 152, ice) + shade
      result[i + 1] = mix(85 + 16 * sand, 177, ice) + shade
      result[i + 2] = mix(72 - 5 * sand, 195, ice) + shade
    }
  }
  execFileSync('convert', ['-size', width + 'x' + height, '-depth', '8', 'rgb:-', '-quality', '67', 'src/ui/map/earth.webp'], { input: result })
} finally {
  rmSync(tmp, { recursive: true, force: true })
}
