import { expect, test } from '@playwright/test'
import { flyQuarter, openPanel } from './workspace'

test('the desk looks out on the airfield, and last quarter’s paper reopens its report', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await page.getByTestId('seed-input').fill('desk')
  await page.getByTestId('start-open_skies').click()
  const armed = page.getByRole('button', { name: /start anyway/ })
  if (await armed.count()) await armed.click()
  await expect(page.getByTestId('desk-window')).toHaveCount(0)
  await flyQuarter(page)
  await expect(page.getByTestId('gazette')).toBeVisible()
  await page.getByTestId('report-card-close').click()
  await openPanel(page, 'desk')
  await expect(page.getByTestId('desk-window')).toBeVisible()
  // The strip's cash and goal never print over each other on a phone.
  const cash = (await page.getByTestId('cash').boundingBox())!, goal = (await page.getByTestId('networth').boundingBox())!
  expect(cash.x + cash.width).toBeLessThanOrEqual(goal.x)
  await page.getByTestId('desk-paper').click()
  await expect(page.getByTestId('report-card')).toBeVisible()
})

test('an idle aircraft comes with two places to send it', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('seed-input').fill('idle')
  await page.getByTestId('start-jet_age').click()
  await page.evaluate(() => {
    const a = window.__harness.getState()!.airlines[0]!
    window.__harness.dispatch({ type: 'open_route', from: a.hq, to: 'MIA', aircraftId: a.fleet[0]!.id, frequency: 8 })
  })
  const skip = page.getByTestId('skip-celebration')
  if (await skip.isVisible()) await skip.click()
  await openPanel(page, 'desk')
  await page.getByTestId('next-markets').getByRole('button').first().click()
  await page.getByTestId('route-setup-confirm').click()
  await expect(page.getByTestId('next-markets')).toHaveCount(0)
  expect(await page.evaluate(() => window.__harness.getState()!.airlines[0]!.routes.length)).toBe(2)
})

test('a passenger writes after the first quarter, and the letter opens its route', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('seed-input').fill('post')
  await page.getByTestId('start-jet_age').click()
  await openPanel(page, 'desk')
  await expect(page.getByTestId('post')).toHaveCount(0)
  await page.evaluate(() => {
    const a = window.__harness.getState()!.airlines[0]!
    window.__harness.dispatch({ type: 'open_route', from: a.hq, to: 'MIA', aircraftId: a.fleet[0]!.id, frequency: 8 })
    window.__harness.endQuarter()
  })
  for (const id of ['skip-celebration', 'report-card-close']) if (await page.getByTestId(id).isVisible()) await page.getByTestId(id).click()
  await openPanel(page, 'desk')
  await expect(page.getByTestId('post')).toContainText(/New York|Miami/)
  await page.getByTestId('post-route').click()
  await expect(page.getByTestId('page-desk')).toBeHidden()
})

test('reviewing a quarter with nothing flying points back to the first route', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('start-jet_age').click()
  await page.getByTestId('end-quarter').click()
  const review = page.getByTestId('quarter-review')
  await expect(review.getByTestId('review-grounded')).toContainText('Nothing is flying yet')
  await review.getByRole('button', { name: 'Back to choose a route' }).click()
  await expect(review).toHaveCount(0)
  // It is advice, not a lock: the quarter can still be flown empty.
  await page.getByTestId('end-quarter').click()
  await page.getByTestId('confirm-quarter').click()
  await expect(page.getByTestId('plan-review')).toContainText('Exactly as planned')
})

test('flies a plan to the end of the year, and stops for news', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('seed-input').fill('coast')
  await page.getByTestId('start-jet_age').click()
  await page.evaluate(() => {
    localStorage.setItem('loadfactor:display:v1', JSON.stringify({ celebrations: false, board: false }))
    const me = window.__harness.getState()!.airlines[0]!
    window.__harness.dispatch({ type: 'open_route', from: me.hq, to: 'MIA', aircraftId: me.fleet[0]!.id, frequency: 10 })
  })
  await page.reload()
  await page.getByTestId('continue-save').click()
  // Not offered while flight school is still in session.
  await page.getByTestId('end-quarter').click()
  await expect(page.getByTestId('confirm-quarter')).toBeVisible()
  await expect(page.getByTestId('fly-on')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await page.evaluate(() => { for (let q = 0; q < 4; q++) window.__harness.endQuarter() })
  let longest = 0
  for (let year = 0; year < 6; year++) {
    const before = await page.evaluate(() => window.__harness.getState()!.turn)
    await page.getByTestId('end-quarter').click()
    const on = page.getByTestId('fly-on')
    await expect(page.getByTestId('confirm-quarter')).toBeVisible()
    await ((await on.isVisible()) ? on : page.getByTestId('confirm-quarter')).click()
    await expect(page.getByTestId('report-card')).toBeVisible()
    const flown = (await page.evaluate(() => window.__harness.getState()!.turn)) - before
    longest = Math.max(longest, flown)
    if (flown > 1) await expect(page.getByTestId('flown-on')).toContainText(`${flown} quarters on one plan`)
    // Never past the end of a year without a look at it.
    expect(Math.floor((before + flown - 1) / 4)).toBe(Math.floor(before / 4))
    await page.keyboard.press('Escape')
  }
  expect(longest).toBeGreaterThan(1)
})
