import { expect, test } from '@playwright/test'
import { openPanel } from './workspace'

for (const width of [1280, 390]) test(`a rival wants your fuel buyer, ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: 844 })
  await page.goto('/')
  await page.getByTestId('start-first-career').click()
  await page.evaluate(() => {
    const s = window.__harness.getState()!
    s.airlines[0]!.team = [{ id: '0-0', role: 'fuel', skill: 2, payK: 100, sinceTurn: 0, bid: { rival: 1, payK: 150 } }]
    // Any command redraws the desk from the changed state.
    window.__harness.dispatch({ type: 'set_marketing', level: 1 })
  })
  const offer = page.getByTestId('job-offer')
  await expect(offer).toContainText('Albion Airways')
  await expect(offer).toContainText('Match $150k')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await openPanel(page, 'team')
  await expect(page.getByTestId('seat-fuel')).toContainText('Answer at your desk')
  await openPanel(page, 'desk')
  await page.getByTestId('bid-release').click()
  await expect(offer).toHaveCount(0)
  const after = await page.evaluate(() => { const s = window.__harness.getState()!; return [s.airlines[0]!.team!.length, s.airlines[1]!.team!.length] })
  expect(after).toEqual([0, 1])
})
