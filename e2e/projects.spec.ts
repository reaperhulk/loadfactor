import { expect, test } from '@playwright/test'
import { flyQuarter, openPanel } from './workspace'

for (const width of [1440, 390]) test(`company projects ${width}px: build, wait, open`, async ({ page }, info) => {
  await page.setViewportSize({ width, height: 844 })
  await page.goto('/')
  await page.getByTestId('seed-input').fill('projects')
  await page.getByTestId('start-jet_age').click()
  await openPanel(page, 'projects')
  const card = page.getByTestId('project-academy')
  await expect(card).toContainText('Classrooms')
  await expect(page.getByTestId('build-reservations')).toBeDisabled()
  await expect(page.getByTestId('project-reservations')).toContainText('Not possible before 1964')
  const cash = await page.evaluate(() => window.__harness.getState()!.airlines[0]!.cash)
  await page.getByTestId('build-academy').click()
  expect(await page.evaluate(() => window.__harness.getState()!.airlines[0]!.cash)).toBeLessThan(cash)
  await expect(page.getByTestId('project-status')).toContainText('Classrooms is under construction')
  await expect(page.getByTestId('build-academy')).toHaveCount(0)
  await expect(page.getByTestId('build-cargo')).toBeDisabled()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await info.attach(`${width}-projects`, { body: await page.screenshot(), contentType: 'image/png' })
  // The builders are a planning decision like any other: Undo takes it back.
  await page.getByTestId('undo-action').click()
  await expect(page.getByTestId('build-academy')).toBeVisible()
  await page.getByTestId('build-academy').click()
  for (let i = 0; i < 2; i++) {
    await flyQuarter(page)
    await page.getByTestId('report-card-close').click()
  }
  await openPanel(page, 'projects')
  await expect(card.getByRole('img')).toHaveAttribute('aria-label', '1 of 3 stages open')
  await expect(card).toContainText('Crew salaries cost 9% less')
})
