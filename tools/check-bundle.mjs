// Run after `vite build`. The module script referenced by index.html is the
// eager entry; the map and replay viewer are deliberately lazy chunks.
import { readFileSync, readdirSync } from 'node:fs'
import { gzipSync } from 'node:zlib'

const dist = new URL('../dist/', import.meta.url)
const html = readFileSync(new URL('index.html', dist), 'utf8')
const entry = html.match(/<script type="module" crossorigin src="\.\/(assets\/[^"]+\.js)"><\/script>/)?.[1]
if (!entry) throw new Error('could not find the production entry script in dist/index.html')

// The shell's size is reported, not gated: the simulation is eager by nature
// and grows with every rules version, and the last budget bought lazy twins
// of small components rather than a faster start.
const bytes = gzipSync(readFileSync(new URL(entry, dist))).byteLength
console.log(`initial bundle ${Math.ceil(bytes / 1024)} KiB gzip (reported, not gated)`)

// The map is the first game screen. Guard its own download as well as the
// shell so optional globe coordinates cannot silently become eager again.
// ~77 KiB of the chunk is the flat coastline itself; the globe geometry would
// add ~80 KiB more, so the budget sits well clear of the code's own growth
// and well short of that regression.
// The coastline is its own chunk because the printed route map shares it.
const assets = readdirSync(new URL('assets/', dist))
const parts = [/^MapView-.*\.js$/, /^worldmap\.gen-.*\.js$/].map((name) => assets.find((file) => name.test(file)))
if (parts.includes(undefined)) throw new Error('could not find the production map chunks')
const mapBytes = parts.reduce((sum, file) => sum + gzipSync(readFileSync(new URL(`assets/${file}`, dist))).byteLength, 0)
const mapBudgetKiB = 100
if (mapBytes > mapBudgetKiB * 1024) throw new Error(`flat map ${Math.ceil(mapBytes / 1024)} KiB gzip exceeds ${mapBudgetKiB} KiB budget`)
console.log(`flat map ${Math.ceil(mapBytes / 1024)} KiB gzip (budget ${mapBudgetKiB} KiB; globe loaded on demand)`)
