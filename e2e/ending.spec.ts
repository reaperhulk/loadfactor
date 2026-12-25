import { expect, test } from '@playwright/test'

for (const width of [1280, 390]) test(`career ending ${width}px: the story, the standings and another go`, async ({ page }, info) => {
  await page.setViewportSize({ width, height: 844 })
  await page.goto('/')
  await page.getByTestId('airline-name').fill('Kestrel Air')
  await page.getByTestId('start-first-career').click()
  await page.evaluate(() => {
    const a = window.__harness.getState()!.airlines[0]!
    window.__harness.dispatch({ type: 'open_route', from: a.hq, to: 'ORD', aircraftId: a.fleet[0]!.id, frequency: 5 })
    for (let q = 0; q < 90 && window.__harness.getState()!.phase === 'planning'; q++) window.__harness.endQuarter()
  })
  const ending = page.getByTestId('gameover-overlay')
  await expect(page.getByTestId('ending-headline')).toContainText(/Kestrel Air|wins The Jet Age/)
  await expect(page.getByTestId('ending-word')).toBeVisible()
  await expect(page.getByTestId('ending-story')).toContainText('First flight')
  await expect(page.getByTestId('final-standings')).toContainText('Kestrel Air')
  expect(await ending.locator('.ending').evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  await info.attach(`${width}-ending`, { body: await page.screenshot({ animations: 'disabled' }), contentType: 'image/png' })
  // This one ran out of money, so there is nothing left to keep flying.
  await expect(page.getByTestId('fly-on')).toHaveCount(0)
  await page.getByTestId('fly-again').click()
  await expect(ending).toHaveCount(0)
  await expect(page.getByTestId('date')).toHaveText('1960 Q1')
  expect(await page.evaluate(() => window.__harness.getState()!.airlines[0]!.name)).toBe('Kestrel Air')
})

test('a solvent airline keeps flying after the final score, and the verdict stands', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('start-first-career').click()
  const play = () => page.evaluate(() => { while (window.__harness.getState()!.phase === 'planning') window.__harness.endQuarter() })
  await page.evaluate(() => window.__harness.newGame('hub_defense', 'e2e'))
  await play()
  const ending = page.getByTestId('gameover-overlay')
  await expect(ending).toContainText('Final standings')
  const verdict = await page.evaluate(() => window.__harness.getState()!.phase)
  await page.getByTestId('fly-on').click()
  await expect(ending).toHaveCount(0)
  await expect(page.getByTestId('race-clock')).toHaveText('20q left')
  // A reload finds the same airline, still open for business.
  await page.reload()
  await page.getByTestId('continue-save-1').click()
  await expect(page.getByTestId('race-clock')).toHaveText('20q left')
  await play()
  await expect(page.getByTestId('ending-headline')).toContainText('is still flying')
  await expect(ending).toContainText('Five years later')
  await expect(page.getByTestId('confetti')).toHaveCount(0)
  expect(await page.evaluate(() => window.__harness.getState()!.phase)).toBe(verdict)
})
