import { expect, test } from '@playwright/test'
import { openPanel } from './workspace'

test('a house rule is chosen, explained, kept, and pinned to the era it wins', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await page.getByTestId('house-select').selectOption('cash')
  await expect(page.getByTestId('house-note')).toContainText('No loans and no leases')
  await expect(page.getByTestId('house-chip-jet_age')).toContainText('Cash on the table')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.getByTestId('start-jet_age').click()
  expect(await page.evaluate(() => window.__harness.getState()!.house)).toBe('cash')
  await openPanel(page, 'finance')
  await expect(page.getByTestId('take-loan')).toBeDisabled()
  await openPanel(page, 'catalog')
  await expect(page.getByTestId('shop-house')).toContainText('no leases')
  await expect(page.locator('[data-testid^=lease-]').first()).toBeDisabled()
  // It comes back with the save.
  await page.reload()
  await page.getByTestId('continue-save').click()
  expect(await page.evaluate(() => window.__harness.getState()!.house)).toBe('cash')
  // A win under the rule stays on the era's card.
  await page.evaluate(() => localStorage.setItem('loadfactor:house:v1', JSON.stringify({ jet_age: ['cash', 'nonsense'] })))
  await page.reload()
  await expect(page.getByTestId('house-jet_age-cash')).toHaveText('Cash on the table')
})
