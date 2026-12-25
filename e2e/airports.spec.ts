import { expect, test } from '@playwright/test'
import { flyQuarter, openPanel } from './workspace'

for (const width of [1440, 390]) test(`airport shares ${width}px: buy, see it on the map, sell`, async ({ page }, info) => {
  await page.setViewportSize({ width, height: 844 })
  await page.goto('/')
  await page.getByTestId('seed-input').fill('shares')
  await page.getByTestId('start-jet_age').click()
  await openPanel(page, 'airports')
  await expect(page.getByTestId('airport-shares')).toContainText('Open a route first')
  await page.evaluate(() => {
    const me = window.__harness.getState()!.airlines[0]!
    const to = Object.keys(me.slots).filter((c) => c !== me.hq).sort()[0]!
    for (const plane of me.fleet.slice(0, 1)) window.__harness.dispatch({ type: 'open_route', from: me.hq, to, aircraftId: plane.id, frequency: 5 })
  })
  await flyQuarter(page)
  await page.getByTestId('report-card-close').click()
  await openPanel(page, 'airports')
  const hq = await page.evaluate(() => window.__harness.getState()!.airlines[0]!.hq)
  const buy = page.getByTestId(`buy-airport-${hq}`), sell = page.getByTestId(`sell-airport-${hq}`)
  await buy.click()
  await buy.click()
  await expect(page.getByTestId(`shares-${hq}`)).toContainText('You own 20%')
  await expect(page.getByTestId('shares-total')).toContainText('this quarter')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await info.attach(`${width}-shares`, { body: await page.screenshot({ fullPage: true }), contentType: 'image/png' })
  await openPanel(page, 'map')
  await expect(page.getByTestId(`share-ring-${hq}`)).toHaveAttribute('stroke-dasharray', '2 10')
  await openPanel(page, 'airports')
  await sell.click()
  await expect(sell).toContainText('Take')
  await sell.click()
  await expect(page.getByTestId(`shares-${hq}`)).toContainText('You own 10%')
})

test('gentle and fierce rivals are chosen on the start screen, and a link carries them', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('rivals-select').selectOption('fierce')
  await expect(page.getByTestId('rivals-note')).toContainText('Richer rivals')
  await page.getByTestId('start-jet_age').click()
  await expect(page.getByTestId('page-desk')).toContainText('fierce rivals')
  expect(await page.evaluate(() => window.__harness.getState()!.rivalry)).toBe('fierce')
  // It belongs to the career: a reload keeps it.
  await page.reload()
  await page.getByTestId('hero-continue').click()
  await expect(page.getByTestId('end-quarter')).toBeVisible()
  expect(await page.evaluate(() => window.__harness.getState()!.rivalry)).toBe('fierce')
  await page.goto('/?scenario=jet_age&seed=link&rules=13&rivals=gentle')
  await expect(page.getByTestId('challenge-card')).toContainText('gentle rivals')
  await page.getByTestId('start-challenge').click()
  expect(await page.evaluate(() => window.__harness.getState()!.rivalry)).toBe('gentle')
})
