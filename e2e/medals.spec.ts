import { expect, test } from '@playwright/test'

test('medals from past wins show on the start screen, and a hand-edited record cannot break it', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => {
    localStorage.setItem('loadfactor:medals:v1', JSON.stringify({ oil_crisis: 'gold', jet_age: 'platinum', nowhere: 'silver' }))
    localStorage.setItem('loadfactor:fame:v1', JSON.stringify([{ name: 'Old Win', scenario: 'jet_age', seed: 's', won: true, netWorth: 3600000, score: 3600000, years: 20 }]))
  })
  await page.reload()
  await expect(page.getByTestId('scenario-oil_crisis').getByTestId('medal-gold')).toBeVisible()
  // Won before there were medals: worked out from the recorded score.
  await expect(page.getByTestId('scenario-jet_age').getByTestId('medal-silver')).toBeVisible()
  await expect(page.getByTestId('scenario-deregulation')).toContainText('Finish first with')
})

test('the daily challenge keeps a week of results and copies one to share', async ({ page, context, browserName }) => {
  await page.addInitScript(() => {
    const day = (back: number) => new Date(Date.now() - back * 86_400_000).toISOString().slice(0, 10)
    localStorage.setItem('loadfactor:daily:v1', JSON.stringify({ [day(0)]: { score: 1e9, won: true }, [day(1)]: { score: 5, won: false } }))
  })
  if (browserName === 'chromium') await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/')
  const card = page.getByTestId('daily-card')
  await expect(card.getByTestId('medal-gold')).toBeVisible()
  await expect(card).toContainText('2 days in a row')
  await expect(card.getByLabel(/flown, not won/)).toHaveCount(1)
  await card.getByTestId('copy-daily').click()
  if (browserName === 'chromium') expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/^Load Factor daily \d{4}-\d\d-\d\d: .+, 2 days in a row$/)
  await card.getByTestId('start-daily').click()
  await expect(page.getByTestId('date')).toContainText('Q1')
})
