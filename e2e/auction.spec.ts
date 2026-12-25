import { expect, test } from '@playwright/test'
import { openPanel } from './workspace'

for (const width of [1280, 390]) test(`bidding at auction, ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: 844 })
  await page.addInitScript(() => localStorage.setItem('loadfactor:display:v1', JSON.stringify({ motion: 'reduced', celebrations: false, board: false })))
  await page.goto('/')
  await page.getByTestId('start-first-career').click()
  await page.evaluate(() => {
    const s = window.__harness.getState()!
    s.auction = { lot: 'mail', reserveK: 200, payK: 90 }
    window.__harness.dispatch({ type: 'set_marketing', level: 1 })
  })
  await openPanel(page, 'desk')
  const card = page.getByTestId('auction')
  await expect(card).toContainText('The mail contract')
  await expect(card).toContainText('Pays $90k every quarter')
  await expect(page.getByTestId('auction-worth')).toHaveText('$720k')
  await page.getByTestId('auction-amount').press('End')
  await page.getByTestId('auction-seal').click()
  await expect(page.getByTestId('auction-sealed')).toContainText('sealed')
  await page.getByTestId('auction-withdraw').click()
  await page.getByTestId('auction-amount').press('End')
  await page.getByTestId('auction-seal').click()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.evaluate(() => window.__harness.endQuarter())
  if (await page.getByTestId('report-card-close').isVisible()) await page.getByTestId('report-card-close').click()
  await openPanel(page, 'desk')
  await expect(page.getByTestId('auction-result')).toContainText('The mail contract is yours')
  await expect(page.getByTestId('auction-result')).toContainText('You paid')
})

test('the start screen lists only what is new since the last visit', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('start-first-career').click()
  await expect(page.getByTestId('main-nav').or(page.locator('main.game')).first()).toBeVisible()
  await page.evaluate(() => localStorage.setItem('loadfactor:news:v1', '1'))
  await page.reload()
  const news = page.getByTestId('news-card')
  await expect(news).toContainText('The saleroom')
  await expect(news).not.toContainText('House rules')
  await page.getByTestId('news-dismiss').click()
  await page.reload()
  await expect(page.getByTestId('news-card')).toHaveCount(0)
})
