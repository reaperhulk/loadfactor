import { expect, test } from '@playwright/test'
import { openPanel } from './workspace'

test.describe('without the service worker', () => {
  test.use({ serviceWorkers: 'block' })
  test('a part that will not download explains itself, and the career survives', async ({ page }) => {
    await page.goto('/')
    await page.getByTestId('start-first-career').click()
    await page.evaluate(() => window.__harness.endQuarter())
    // What a tab left open across a release sees: its old files are gone.
    await page.route('**/assets/RivalsPanel-*.js', (route) => route.fulfill({ status: 404, body: 'gone' }))
    await openPanel(page, 'rivals')
    await expect(page.getByTestId('crash')).toContainText('out of date')
    await expect(page.getByTestId('crash')).toContainText('saved')
    await page.unroute('**/assets/RivalsPanel-*.js')
    await page.getByRole('button', { name: 'Load the new version' }).click()
    await page.getByTestId('continue-save').click()
    await expect(page.getByTestId('date')).toHaveText('1960 Q2')
  })
})

test('one visit is enough to play every page offline', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'Playwright drives service workers in Chromium only')
  await page.goto('/')
  const files = await page.evaluate(async () => (await (await fetch('./assets.json')).json() as string[]).length)
  await expect.poll(() => page.evaluate(async () => (await (await caches.open('loadfactor-v2')).keys()).length), { timeout: 30_000 }).toBeGreaterThan(files)
  await context.setOffline(true)
  await page.reload()
  await page.getByTestId('start-first-career').click()
  for (const panel of ['finance', 'rivals', 'operations', 'charters', 'desk']) await openPanel(page, panel)
  await expect(page.getByTestId('crash')).toHaveCount(0)
})
