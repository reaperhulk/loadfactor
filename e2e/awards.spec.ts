import { expect, test } from '@playwright/test'
import { flyQuarter, openPanel } from './workspace'

test('annual awards close the year and fill the trophy shelf', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('seed-input').fill('awards')
  await page.getByTestId('start-jet_age').click()
  await page.evaluate(() => {
    const a = window.__harness.getState()!.airlines[0]!
    window.__harness.dispatch({ type: 'open_route', from: a.hq, to: 'ORD', aircraftId: a.fleet[0]!.id, frequency: 5 })
    for (let i = 0; i < 3; i++) window.__harness.endQuarter()
  })
  const skip = page.getByTestId('skip-celebration')
  if (await skip.isVisible()) await skip.click()
  await flyQuarter(page)
  await expect(page.getByTestId('year-awards')).toContainText('The 1960 airline awards')
  await expect(page.getByTestId('year-awards')).toContainText('Passengers’ Choice')
  await page.getByTestId('report-card-close').click()
  await openPanel(page, 'rivals')
  await page.getByTestId('awards-history').locator('summary').click()
  await expect(page.getByTestId('awards-history')).toContainText('1960')
  // The next quarter is an ordinary one: no ceremony.
  await flyQuarter(page)
  await expect(page.getByTestId('report-card')).toBeVisible()
  await expect(page.getByTestId('year-awards')).toHaveCount(0)
})
