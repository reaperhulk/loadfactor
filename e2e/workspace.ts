import type { Page } from '@playwright/test'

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
  const board = page.getByTestId('skip-board')
  if (await board.isVisible()) await board.click()
}
