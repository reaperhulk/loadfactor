import { expect, test } from '@playwright/test'
import { openPanel } from './workspace'

for (const width of [1280, 390]) {
  test(`paints the fleet, keeps the paint after a reload, and builds an order in it at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 840 })
    await page.goto('/')
    await page.getByTestId('seed-input').fill('paint')
    await page.getByTestId('start-jet_age').click()
    await openPanel(page, 'paint')
    await page.getByTestId('scheme-sweep').click()
    await page.getByTestId('emblem-bird').click()
    await page.getByLabel('Main colour 9').click()
    await expect(page.locator('main.game')).toHaveAttribute('style', /--livery/)
    const shop = page.getByTestId('page-paint')
    expect(await shop.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
    // Paint is not an engine command: the career replays to the same place.
    expect(await page.evaluate(() => window.__harness.getReplay()!.commands.length)).toBe(0)
    await page.reload()
    await page.getByTestId('continue-save').click()
    await openPanel(page, 'paint')
    await expect(page.getByTestId('scheme-sweep')).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByTestId('emblem-bird')).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByLabel('Main colour 9')).toHaveAttribute('aria-pressed', 'true')
    // Every aircraft has a name, and the player can write a better one.
    await page.getByTestId('names-rivers').click()
    await openPanel(page, 'fleet')
    const first = page.locator('[data-testid^="inspect-aircraft-"]').first()
    await first.click()
    await page.getByTestId('ship-name').fill('Old Faithful')
    await page.getByTestId('ship-name').press('Enter')
    await page.getByTestId('aircraft-dossier-close').click()
    await expect(page.getByTestId('fleet-table').locator('tbody tr:not(.fleet-group)').first()).toContainText('Old Faithful')
    await openPanel(page, 'catalog')
    await page.getByTestId('order-cv240').click()
    await openPanel(page, 'orders')
    await expect(page.getByTestId('production-line').getByLabel('At Paint shop')).toBeVisible()
  })
}
