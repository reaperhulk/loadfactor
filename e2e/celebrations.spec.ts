import { expect, test, type Page } from '@playwright/test'
import { confirmQuarter, flyQuarter, openPanel } from './workspace'

async function start(page: Page) {
  await page.goto('/')
  await page.getByTestId('start-jet_age').click()
  await openPanel(page, 'map')
  await expect(page.getByTestId('map')).toBeVisible()
}
async function route(page: Page, to = 'ORD') {
  await page.evaluate((to) => {
    const a = window.__harness.getState()!.airlines[0]!
    window.__harness.dispatch({ type: 'open_route', from: a.hq, to, aircraftId: a.fleet.find((f) => f.routeId === null)!.id, frequency: 5 })
  }, to)
}
async function checkRunwayHeading(page: Page, approaching: boolean) {
  const scene = page.locator('.celebration-scene'), plane = page.locator('.celebration-plane')
  await expect(plane.locator('svg')).toHaveAttribute('data-view', approaching ? 'front' : 'rear')
  const frame = (await scene.boundingBox())!
  const widths: number[] = []
  for (const time of [0, 1200, 2800]) {
    // Sample the real CSS timeline deterministically, without waiting for
    // wall-clock frames or asking screenshots to race a brief flyby.
    await plane.evaluate((el, time) => {
      for (const animation of el.getAnimations()) { animation.pause(); animation.currentTime = time }
    }, time)
    const box = (await plane.boundingBox())!
    expect(Math.abs(box.x + box.width / 2 - frame.x - frame.width / 2)).toBeLessThan(1)
    widths.push(box.width)
  }
  expect(approaching ? widths[2]! > widths[0]! : widths[2]! < widths[0]!).toBe(true)
  // Leave the screenshot at a readable point; the modal's independent
  // completion timer still proves normal report sequencing below.
  await plane.evaluate((el) => { for (const a of el.getAnimations()) a.currentTime = 1400 })
}
for (const width of [1440, 390]) test(`celebrations ${width}px: route skip and delivery completion`, async ({ page }, info) => {
  await page.setViewportSize({ width, height: 844 })
  // Scenes close themselves after two seconds of wall-clock time. Own the
  // clock and stop it (an installed clock still runs) so a slow runner cannot
  // lose the scene mid-measurement; the self-close is then exercised
  // explicitly by advancing time below.
  const now = Date.now()
  await page.clock.install({ time: now - 120_000 })
  await start(page)
  await page.clock.pauseAt(now)
  await route(page)
  const scene = page.getByTestId('celebration')
  await expect(scene).toBeVisible()
  await expect(scene).toContainText('New route opened')
  await expect(page.getByTestId('skip-celebration')).toBeFocused()
  expect(await scene.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  await checkRunwayHeading(page, false)
  await info.attach(`${width}-route-opening`, { body: await page.screenshot(), contentType: 'image/png' })
  await page.keyboard.press('Escape')
  await expect(scene).toHaveCount(0)
  await page.evaluate(() => {
    // Real order/delivery commands, shortened wait to isolate presentation.
    window.__harness.dispatch({ type: 'order_aircraft', aircraftType: 'caravelle' })
    window.__harness.dispatch({ type: 'order_aircraft', aircraftType: 'caravelle' })
    window.__harness.getState()!.airlines[0]!.orders.forEach((o) => { o.quartersLeft = 1 })
  })
  // The review loads on demand and needs a running clock; the arrival does not.
  await page.clock.resume()
  await page.getByTestId('end-quarter').click()
  await expect(page.getByTestId('confirm-quarter')).toBeVisible()
  await page.clock.pauseAt(now + 120_000)
  await confirmQuarter(page)
  await expect(scene).toContainText('2 aircraft delivered')
  await expect(page.getByTestId('report-card')).toHaveCount(0)
  await checkRunwayHeading(page, true)
  await info.attach(`${width}-delivery`, { body: await page.screenshot(), contentType: 'image/png' })
  await page.clock.runFor(2500)
  await expect(scene).toHaveCount(0)
  await expect(page.getByTestId('report-card')).toBeVisible()
  await page.getByTestId('report-card-close').click()
  await openPanel(page, 'fleet')
  await expect(scene).toHaveCount(0)
})

test('celebrations can be permanently disabled and obey reduced motion', async ({ page }) => {
  // Hold the two-second dismissal timer while WebKit checks clickability.
  // The separate delivery test exercises timed dismissal.
  const now = Date.now()
  await page.clock.install({ time: now - 60_000 })
  await start(page)
  await page.clock.pauseAt(now)
  await route(page)
  await page.getByRole('button', { name: 'Don’t show these again' }).click()
  await page.clock.resume()
  await expect(page.getByTestId('celebration')).toHaveCount(0)
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('loadfactor:display:v1')!).celebrations)).toBe(false)
  await route(page, 'MIA')
  await expect(page.getByTestId('celebration')).toHaveCount(0)
  await page.reload()
  await page.getByTestId('continue-save').click()
  await expect(page.getByTestId('celebration')).toHaveCount(0)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.evaluate(() => localStorage.setItem('loadfactor:display:v1', JSON.stringify({ celebrations: true, motion: 'system' })))
  await page.reload()
  await page.getByTestId('continue-save').click()
  await page.evaluate(() => {
    window.__harness.dispatch({ type: 'order_aircraft', aircraftType: 'caravelle' })
    window.__harness.getState()!.airlines[0]!.orders.forEach((o) => { o.quartersLeft = 1 })
  })
  await flyQuarter(page)
  await expect(page.getByTestId('report-card')).toBeVisible()
  await expect(page.getByTestId('celebration')).toHaveCount(0)
})

test('inbox acknowledges viewed issues and stays clear across navigation and reload', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('start-jet_age').click()
  // A new career opens on the Desk, which is the inbox: its items are seen.
  const badge = page.getByTestId('open-inbox').locator('b')
  await expect(page.getByTestId('management-brief')).toBeVisible()
  await expect(badge).toHaveCount(0)
  await openPanel(page, 'fleet')
  await expect(badge).toHaveCount(0)
  await page.reload()
  await page.getByTestId('continue-save').click()
  await expect(badge).toHaveCount(0)
  // Fly from somewhere other than the Desk so the new quarter's items stay unseen.
  await openPanel(page, 'fleet')
  await flyQuarter(page)
  await page.getByTestId('report-card-close').click()
  await expect(badge).toBeVisible()
  await page.getByTestId('open-inbox').click()
  await expect(badge).toHaveCount(0)
})
