import { expect, test } from '@playwright/test'

test('medals from past wins show on the start screen, and a hand-edited record cannot break it', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => {
    localStorage.setItem('loadfactor:medals:v1', JSON.stringify({ oil_crisis: 'gold', jet_age: 'platinum', nowhere: 'silver' }))
    localStorage.setItem('loadfactor:fame:v1', JSON.stringify([{ name: 'Old Win', scenario: 'jet_age', seed: 's', won: true, netWorth: 3400000, score: 3400000, years: 20 }]))
  })
  await page.reload()
  await expect(page.getByTestId('scenario-oil_crisis').getByTestId('medal-gold')).toBeVisible()
  // Won before there were medals: worked out from the recorded score.
  await expect(page.getByTestId('scenario-jet_age').getByTestId('medal-silver')).toBeVisible()
  await expect(page.getByTestId('scenario-deregulation')).toContainText('Finish first with')
})
