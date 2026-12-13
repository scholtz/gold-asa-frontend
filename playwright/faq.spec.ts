import { test, expect } from '@playwright/test'

test('footer links to the FAQ page', async ({ page }) => {
  await page.goto('/')
  await page.locator('footer').getByRole('link', { name: 'FAQ' }).click()
  await expect(page).toHaveURL(/\/faq$/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Frequently asked questions')
})

test('a question opens and closes its answer', async ({ page }) => {
  await page.goto('/faq')
  const item = page.getByTestId('faq-location')
  const answer = item.getByText('The gold is stored in a vault in Prague')
  await expect(answer).toBeHidden()
  await item.getByText('Where is the gold stored?').click()
  await expect(answer).toBeVisible()
  await item.getByText('Where is the gold stored?').click()
  await expect(answer).toBeHidden()
})

test('the section links scroll to their section', async ({ page }) => {
  await page.goto('/faq')
  await page
    .getByRole('navigation', { name: 'Frequently asked questions' })
    .getByText('Risks and support')
    .click()
  await expect(page).toHaveURL(/\/faq#faq-section-risks$/)
  await expect(page.locator('#faq-section-risks-title')).toBeInViewport()
})

test('a link to a question opens and shows it', async ({ page }) => {
  await page.goto('/faq#faq-independentAudit')
  const item = page.getByTestId('faq-independentAudit')
  await expect(item).toHaveAttribute('open', '')
  await expect(item).toBeInViewport()
})
