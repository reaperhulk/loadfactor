import { expect, test } from '@playwright/test'
import { flyQuarter, openPanel } from './workspace'

for (const width of [1440, 390]) test(`charters ${width}px: read the board, send an aircraft, get it back`, async ({ page }) => {
  await page.setViewportSize({ width, height: 844 })
  await page.goto('/')
  await page.getByTestId('seed-input').fill('charters')
  await page.getByTestId('start-jet_age').click()
  await openPanel(page, 'charters')
  await expect(page.getByTestId('charters')).toContainText('The first jobs go up in 2 quarters')
  await page.locator('[data-testid=nav-desk]:visible').click()
  await page.locator('[data-testid^=plan-first-]').first().click()
  await page.getByTestId('route-setup-confirm').click()
  const skip = page.getByTestId('skip-celebration')
  if (await skip.isVisible()) await skip.click()
  for (let i = 0; i < 2; i++) {
    await flyQuarter(page)
    await page.getByTestId('report-card-close').click()
  }
  await openPanel(page, 'charters')
  const board = page.locator('.charter-board article')
  await expect(board).toHaveCount(3)
  // One Caravelle is parked; buy whatever the board needs if it does not fit.
  const send = page.locator('[data-testid^=send-]').first()
  if (await send.count() === 0) {
    await page.evaluate(() => window.__harness.dispatch({ type: 'order_aircraft', aircraftType: 'b707' }))
  }
  await expect(send).toBeVisible()
  await send.click()
  const out = page.getByTestId('charters-out')
  await expect(out).toContainText('a quarter')
  await expect(page.locator('.charter-gone')).toHaveCount(1)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
  await page.reload()
  await page.getByTestId('continue-save').click()
  await openPanel(page, 'charters')
  await expect(out).toBeVisible()
  for (let i = 0; i < 3 && await out.count(); i++) {
    await flyQuarter(page)
    await page.getByTestId('report-card-close').click()
    await openPanel(page, 'charters')
  }
  await expect(out).toHaveCount(0)
  await expect(page.getByTestId('charters')).toContainText('1 job flown')
})
