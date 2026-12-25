import { expect, test } from '@playwright/test'
import { openPanel, skipScene } from './workspace'

for (const width of [1280, 390]) test(`giving a city a landmark, ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: 844 })
  await page.addInitScript(() => localStorage.setItem('loadfactor:display:v1', JSON.stringify({ motion: 'reduced', celebrations: false, board: false })))
  await page.goto('/')
  await page.getByTestId('seed-input').fill('gift')
  await page.getByTestId('start-jet_age').click()
  await page.evaluate(() => {
    const me = window.__harness.getState()!.airlines[0]!
    window.__harness.dispatch({ type: 'open_route', from: me.hq, to: 'MIA', aircraftId: me.fleet[0]!.id, frequency: 8 })
  })
  const skip = page.getByTestId('skip-celebration')
  await skipScene(skip)
  await openPanel(page, 'projects')
  const landmarks = page.getByTestId('landmarks')
  await expect(landmarks).toContainText('Landmarks')
  // Grow the treasury behind the interface's back, then touch it to redraw.
  await page.evaluate(() => {
    window.__harness.getState()!.airlines[0]!.cash = 100_000
    window.__harness.dispatch({ type: 'set_marketing', level: 1 })
  })
  await page.getByTestId('landmark-city').selectOption('MIA')
  await expect(page.getByTestId('landmark-garden')).toContainText('6% more travellers on every route to Miami')
  await expect(page.getByTestId('give-tower')).toBeDisabled()
  const give = page.getByTestId('give-garden')
  await give.click()
  await expect(give).toContainText('Give it to Miami?')
  await give.click()
  await expect(page.getByTestId('landmark-garden')).toContainText('Opens in 2 quarters')
  await expect(page.getByTestId('landmark-city')).toHaveCount(0)
  expect(await page.evaluate(() => window.__harness.getState()!.airlines[0]!.cash)).toBeLessThan(75_000)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.evaluate(() => { window.__harness.endQuarter(); window.__harness.endQuarter() })
  const close = page.getByTestId('report-card-close')
  if (await close.isVisible()) await close.click()
  await openPanel(page, 'projects')
  await expect(page.getByTestId('landmark-garden')).toContainText('Open since 1960 Q3. Your gift')
  await openPanel(page, 'map')
  await expect(page.getByTestId('landmark-sign-MIA')).toHaveCount(1)
  await expect(page.locator('[data-city=MIA]')).toHaveAttribute('aria-label', /botanical garden/)
})

test('an opening gets the stage, and a link to what stands there', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('seed-input').fill('gift')
  await page.getByTestId('start-jet_age').click()
  await page.evaluate(() => {
    const me = window.__harness.getState()!.airlines[0]!
    window.__harness.dispatch({ type: 'open_route', from: me.hq, to: 'MIA', aircraftId: me.fleet[0]!.id, frequency: 8 })
  })
  await page.getByTestId('skip-celebration').click()
  await page.clock.install()
  await page.evaluate(() => {
    window.__harness.getState()!.airlines[0]!.cash = 100_000
    window.__harness.dispatch({ type: 'give_landmark', landmark: 'garden', city: 'MIA' })
    window.__harness.endQuarter()
    window.__harness.endQuarter()
  })
  const scene = page.getByTestId('celebration')
  await expect(scene).toContainText('Miami opens a botanical garden')
  await scene.getByTestId('celebration-next').click()
  await expect(scene).toHaveCount(0)
  const close = page.getByTestId('report-card-close')
  if (await close.isVisible()) await close.click()
  await expect(page.getByTestId('landmark-garden')).toContainText('Your gift')
})
