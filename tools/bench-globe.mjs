/* global window, requestAnimationFrame */
// Run after npm run build. Use Playwright directly to avoid tracing each
// pointer event. Measure the browser frame clock, including drag releases.
import { chromium } from '@playwright/test'
import { preview } from 'vite'
import { readFileSync } from 'node:fs'

const save = readFileSync(new URL('../e2e/fixtures/performance-career.json', import.meta.url), 'utf8')
const server = await preview({ preview: { host: '127.0.0.1', port: 5198 } })
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH })
try {
  for (const [width, height, text] of [[1440,900,100], [390,844,100], [768,1024,125], [1366,768,125]]) {
    const page = await browser.newPage({ viewport: { width, height } })
    await page.addInitScript(({ save, text }) => {
      localStorage.setItem('loadfactor:save:v1', save)
      localStorage.setItem('loadfactor:display:v1', JSON.stringify({ motion:'full', text, celebrations:false, diagnostics:true }))
    }, { save, text })
    await page.goto(server.resolvedUrls.local[0])
    await page.getByTestId('continue-save').click()
    await page.getByTestId('map-projection').click()
    await page.locator('.planet[data-ready]').waitFor()
    const map = await page.getByTestId('map').boundingBox()
    const land = page.getByTestId('globe-land')
    const initial = await land.getAttribute('d')
    await page.evaluate(() => {
      let last
      const frames = []
      function tick(t) {
        if (last) frames.push(t - last)
        last = t
        requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
      window.report = () => {
        const sorted = frames.splice(0).sort((a,b) => a-b)
        return { frames: sorted.length, p95: +sorted[Math.ceil(sorted.length * .95)-1].toFixed(2), over25ms: sorted.filter(t => t > 25).length }
      }
    })
    await page.waitForTimeout(3000)
    const stationary = await page.evaluate(() => window.report())
    for (let i = 0; i < 6; i++) {
      await page.mouse.move(map.x + map.width * .45, map.y + map.height * .45)
      await page.mouse.down()
      await page.mouse.move(map.x + map.width * (i % 2 ? .65 : .25), map.y + map.height * .5, { steps: 36 })
      await page.mouse.up()
      if (!i && initial === await land.getAttribute('d')) throw Error('Globe did not rotate')
    }
    const rotating = await page.evaluate(() => window.report())
    console.log(JSON.stringify({ width, height, text, stationary, rotating }))
    await page.close()
  }
} finally {
  await browser.close()
  server.httpServer.close()
}
