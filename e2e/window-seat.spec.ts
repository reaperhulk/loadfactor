import { expect, test } from '@playwright/test'
import { flyQuarter, openPanel } from './workspace'

for (const width of [1440, 390]) test(`window seat ${width}px: ride a route out and turn round for home`, async ({ page }) => {
  await page.setViewportSize({ width, height: 844 })
  await page.emulateMedia({ reducedMotion: 'reduce' }) // the flight waits for the slider
  await page.goto('/')
  await page.getByTestId('start-jet_age').click()
  await page.locator('[data-testid^=plan-first-]').first().click()
  await page.getByTestId('route-setup-confirm').click()
  const skip = page.getByTestId('skip-celebration')
  if (await skip.isVisible()) await skip.click()
  await flyQuarter(page)
  await page.getByTestId('report-card-close').click()
  await openPanel(page, 'routes')
  await page.locator('[data-testid=routes-panel-table] tbody tr td:first-child button').first().click()
  await page.getByTestId('window-seat-open').click()
  const seat = page.getByTestId('window-seat')
  await expect(page.getByTestId('window-pane')).not.toHaveAttribute('data-ready', 'loading')
  await expect(page.getByTestId('captain')).toContainText('this is Captain')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
  const slider = seat.getByRole('slider', { name: 'Position in the flight' })
  await slider.focus()
  await page.keyboard.press('End')
  await expect(page.getByTestId('captain')).toContainText('Welcome to')
  // Let it land by itself, then fly home.
  await seat.getByRole('button', { name: 'Fly', exact: true }).click()
  await page.getByTestId('window-seat-back').click()
  await expect(page.getByTestId('captain')).toContainText('this is Captain')
  await page.keyboard.press('Escape')
  await expect(seat).toHaveCount(0)
  await expect(page.getByTestId('route-dossier')).toBeVisible()
})
