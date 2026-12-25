import { expect, test, type Page } from '@playwright/test'
import { flyQuarter } from './workspace'

async function ready(page: Page) {
  await page.goto('/')
  await page.getByTestId('seed-input').fill('board')
  await page.getByTestId('start-jet_age').click()
  await page.evaluate(() => {
    const a = window.__harness.getState()!.airlines[0]!
    window.__harness.dispatch({ type: 'open_route', from: a.hq, to: 'ORD', aircraftId: a.fleet.find((f) => f.routeId === null)!.id, frequency: 5 })
  })
  await page.getByTestId('skip-celebration').click()
  await page.getByTestId('end-quarter').click()
}

for (const width of [1440, 390]) test(`departure board ${width}px: plays the quarter, then lands on the report`, async ({ page }, info) => {
  await page.setViewportSize({ width, height: 844 })
  // Own the clock: the board closes itself, and a slow runner must not miss it.
  await page.clock.install()
  await ready(page)
  await page.getByTestId('confirm-quarter').click()
  const board = page.getByTestId('departure-board')
  await expect(board).toContainText('Departures')
  await expect(page.getByTestId('skip-board')).toBeFocused()
  await expect(page.getByTestId('report-card')).toHaveCount(0)
  await page.clock.runFor(1500)
  await expect(board.locator('.board-row').first()).toContainText('ORD')
  expect(await board.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  expect(await board.locator('.board').evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  await info.attach(`${width}-board`, { body: await page.screenshot(), contentType: 'image/png' })
  await page.clock.runFor(2500)
  await expect(board).toHaveCount(0)
  await expect(page.getByTestId('report-hero')).toBeFocused()
})

test('departure board: Escape and Space skip it, and the setting retires it', async ({ page }) => {
  await ready(page)
  for (const key of ['Escape', ' ']) {
    await page.getByTestId('confirm-quarter').click()
    await expect(page.getByTestId('departure-board')).toBeVisible()
    await page.keyboard.press(key)
    await expect(page.getByTestId('departure-board')).toHaveCount(0)
    await expect(page.getByTestId('report-card')).toBeVisible()
    await page.getByTestId('report-card-close').click()
    await page.getByTestId('end-quarter').click()
  }
  await page.keyboard.press('Escape')
  await page.getByTestId('open-settings').click()
  await page.getByTestId('display-settings').locator('summary').click()
  await page.getByLabel('Departure board').uncheck()
  await page.keyboard.press('Escape')
  await flyQuarter(page)
  await expect(page.getByTestId('departure-board')).toHaveCount(0)
  await expect(page.getByTestId('report-card')).toBeVisible()
})

test('departure board: reduced motion goes straight to the report', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await page.getByTestId('start-jet_age').click()
  await page.getByTestId('end-quarter').click()
  await page.getByTestId('confirm-quarter').click()
  await expect(page.getByTestId('report-card')).toBeVisible()
  await expect(page.getByTestId('departure-board')).toHaveCount(0)
})
