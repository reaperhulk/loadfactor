import { expect, test } from '@playwright/test'
import { openPanel } from './workspace'

test('a maker looks for a launch customer, and signing books the first aircraft', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('seed-input').fill('launch')
  await page.getByTestId('start-open_skies').click()
  const armed = page.getByRole('button', { name: /start anyway/ })
  if (await armed.count()) await armed.click()
  await page.evaluate(() => {
    const [first, second] = window.__harness.getState()!.airlines[0]!.fleet
    window.__harness.dispatch({ type: 'open_route', from: 'SIN', to: 'HKG', aircraftId: first!.id, frequency: 7 })
    window.__harness.dispatch({ type: 'open_route', from: 'BKK', to: 'SIN', aircraftId: second!.id, frequency: 7 })
    for (let q = 0; q < 8; q++) window.__harness.endQuarter()
  })
  const asked = await page.evaluate(() => window.__harness.getState()!.world.offers.find((o) => o.kind === 'launch_customer'))
  expect(asked).toMatchObject({ aircraftType: 'b737_800' })
  await openPanel(page, 'desk')
  const card = page.getByTestId(`offer-card-${asked!.id}`)
  await expect(card).toContainText('one in three')
  await expect(card.locator('[data-aircraft-type="b737_800"]')).toBeVisible()
  await card.getByRole('button', { name: /Sign for the first ones/ }).click()
  await openPanel(page, 'orders')
  await expect(page.getByTestId('production-line')).toContainText('launch customer')
  await expect(page.getByTestId('production-line')).not.toContainText('Full refund')
})

test('the projects page explains second bases before any city qualifies', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('start-jet_age').click()
  await openPanel(page, 'projects')
  await expect(page.getByTestId('bases')).toContainText('No city qualifies yet')
})
