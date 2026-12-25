import { expect, test } from '@playwright/test'
import { flyQuarter, openPanel } from './workspace'

for (const width of [1440, 390]) test(`titles ${width}px: given out after the first year, with what it takes to win one`, async ({ page }) => {
  await page.setViewportSize({ width, height: 844 })
  await page.goto('/')
  await page.getByTestId('seed-input').fill('titles')
  await page.getByTestId('start-jet_age').click()
  await openPanel(page, 'rivals')
  const titles = page.getByTestId('titles')
  await expect(titles).toContainText('when the opening year ends')
  await page.evaluate(() => { for (let i = 0; i < 3; i++) window.__harness.endQuarter() })
  await flyQuarter(page)
  await page.getByTestId('report-card-close').click()
  await openPanel(page, 'rivals')
  await expect(titles.locator('li')).toHaveCount(5)
  await expect(titles).toContainText('You hold none yet')
  // Nobody has flown here yet, so a rival holds the longest route.
  await expect(page.getByTestId('title-reach')).toContainText('You are not in the running. It takes')
  await expect(page.locator('.rival-titles').first()).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
})
