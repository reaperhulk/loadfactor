import { expect, test } from '@playwright/test'
import { openPanel } from './workspace'

for (const width of [1280, 390]) {
  test(`calls a rival, signs a truce, is held to it, and breaks it at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 840 })
    await page.goto('/')
    await page.getByTestId('seed-input').fill('pacts')
    await page.getByTestId('start-jet_age').click()
    // Keep to ourselves until a rival thinks well enough of us.
    await page.evaluate(() => {
      const a = window.__harness.getState()!.airlines[0]!
      window.__harness.dispatch({ type: 'open_route', from: a.hq, to: 'ORD', aircraftId: a.fleet[0]!.id, frequency: 5 })
      for (let i = 0; i < 8; i++) window.__harness.endQuarter()
    })
    const skip = page.getByTestId('skip-celebration')
    if (await skip.isVisible()) await skip.click()
    await openPanel(page, 'rivals')
    const id = await page.evaluate(() => window.__harness.getState()!.airlines.find((a) => a.personality === 'fortress')!.id)
    await page.getByTestId(`call-${id}`).click()
    const call = page.getByTestId('diplomacy')
    await expect(call.getByTestId('call-word')).not.toBeEmpty()
    await call.getByTestId('propose-truce').click()
    await expect(call.getByTestId('deal-truce')).toContainText('until Q')
    await expect(call.getByTestId('end-truce')).toBeVisible()
    expect(await call.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
    // The word is kept by the engine: their pairs are closed to us.
    const events = await page.evaluate((rival) => {
      const s = window.__harness.getState()!, pair = s.airlines[rival]!.routes[0]!
      return window.__harness.dispatch({ type: 'open_route', from: pair.from, to: pair.to, aircraftId: s.airlines[0]!.fleet[1]!.id, frequency: 1 })
    }, id)
    expect(JSON.stringify(events)).toContain('command_rejected')
    await call.getByTestId('end-truce').click()
    await call.getByTestId('end-truce').click()
    await expect(call.getByTestId('propose-truce')).toHaveCount(0)
    await expect(call.getByTestId('call-word')).toContainText('gave your word')
    await page.getByRole('button', { name: 'Hang up' }).click()
    await expect(page.getByTestId(`standing-${id}`)).toContainText('Hostile')
  })
}
