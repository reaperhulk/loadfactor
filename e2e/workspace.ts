import { expect, type Locator, type Page } from '@playwright/test'

export async function openPanel(page: Page, panel: string) {
  const area = panel === 'desk' ? 'desk' : ['map', 'routes', 'airports', 'postcards'].includes(panel) ? 'network' : ['fleet', 'operations', 'charters', 'orders', 'catalog', 'paint'].includes(panel) ? 'fleet' : 'company'
  await page.getByTestId(`nav-${area}`).click()
  await page.getByTestId(`tab-${panel}`).click()
}

export async function flyQuarter(page: Page) {
  await page.getByTestId('end-quarter').click()
  await confirmQuarter(page)
}

// Confirm the review and, when anything flew, step past the departure board.
export async function confirmQuarter(page: Page) {
  await page.getByTestId('confirm-quarter').click()
  await skipScene(page.getByTestId('skip-board'))
}

// A scene also ends by itself. On a slow machine that can happen between
// finding its button and pressing it, and either way it has to be gone.
export async function skipScene(button: Locator) {
  if (!(await button.isVisible())) return
  await button.click({ timeout: 5000 }).catch(() => undefined)
  await expect(button).toHaveCount(0)
}
