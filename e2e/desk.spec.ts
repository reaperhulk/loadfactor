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
