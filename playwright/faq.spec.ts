import { test, expect } from '@playwright/test'

test('footer links to the FAQ page', async ({ page }) => {
  await page.goto('/')
  await page.locator('footer').getByRole('link', { name: 'FAQ' }).click()
  await expect(page).toHaveURL(/\/faq$/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Frequently asked questions')
  // in English nothing falls back, so the texts keep the page language
  await expect(page.getByRole('heading', { level: 1 })).not.toHaveAttribute('lang', /.+/)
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
    .getByRole('navigation', { name: 'FAQ sections' })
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

test('the contact answer shows the e-mail addresses', async ({ page }) => {
  await page.goto('/faq#faq-contact')
  const item = page.getByTestId('faq-contact')
  await expect(item.getByRole('link', { name: 'complaints@asa.gold' })).toHaveAttribute(
    'href',
    'mailto:complaints@asa.gold'
  )
  await expect(item.getByRole('link', { name: 'legal@asa.gold' })).toBeVisible()
})

test('going back from a linked page returns to the same place in the FAQ', async ({ page }) => {
  await page.goto('/faq#faq-fees')
  const item = page.getByTestId('faq-fees')
  await item.getByRole('link', { name: 'Price list' }).click()
  await expect(page).toHaveURL(/\/price-list$/)
  await page.goBack()
  await expect(page).toHaveURL(/\/faq#faq-fees$/)
  await expect(item).toBeInViewport()
})

test('going back from a section link returns to the top of the FAQ', async ({ page }) => {
  await page.goto('/faq')
  await page
    .getByRole('navigation', { name: 'FAQ sections' })
    .getByText('Risks and support')
    .click()
  await expect(page.locator('#faq-section-risks-title')).toBeInViewport()
  await page.goBack()
  await expect(page).toHaveURL(/\/faq$/)
  await expect(page.getByRole('heading', { level: 1 })).toBeInViewport()
})

test('a section link clicked again scrolls back to its section', async ({ page }) => {
  await page.goto('/faq')
  const risks = page
    .getByRole('navigation', { name: 'FAQ sections' })
    .getByText('Risks and support')
  await risks.click()
  await expect(page.locator('#faq-section-risks-title')).toBeInViewport()
  await page.evaluate(() => window.scrollTo(0, 0))
  await expect(page.locator('#faq-section-risks-title')).not.toBeInViewport()
  await risks.click()
  await expect(page.locator('#faq-section-risks-title')).toBeInViewport()
})

test('other pages still open at the top', async ({ page }) => {
  await page.goto('/faq')
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  await page.locator('footer').getByRole('link', { name: 'Price list' }).click()
  await expect(page).toHaveURL(/\/price-list$/)
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)
})

test('section links are not marked as the current page', async ({ page }) => {
  await page.goto('/faq')
  const toc = page.getByRole('navigation', { name: 'FAQ sections' })
  await expect(toc.getByRole('link')).toHaveCount(5)
  await expect(toc.locator('[aria-current]')).toHaveCount(0)
})

test('a deep link to a question that does not exist opens the FAQ at the top', async ({ page }) => {
  await page.goto('/price-list')
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  // an in-app navigation (no page load), through the app's router
  await page.evaluate(() =>
    (document.querySelector('#app') as any).__vue_app__.config.globalProperties.$router.push(
      '/faq#faq-nothing'
    )
  )
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Frequently asked questions')
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)
})

test('a section link keeps the query of the page', async ({ page }) => {
  await page.goto('/faq?utm_source=newsletter')
  await page
    .getByRole('navigation', { name: 'FAQ sections' })
    .getByText('Risks and support')
    .click()
  await expect(page).toHaveURL(/\/faq\?utm_source=newsletter#faq-section-risks$/)
})

test('the English texts are marked as English in another language', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('locale', 'sk'))
  await page.goto('/faq')
  await expect(page.locator('footer').getByRole('link', { name: 'Časté otázky' })).toBeVisible()
  await expect(page.getByRole('heading', { level: 1 })).toHaveAttribute('lang', 'en')
  await expect(page.getByTestId('faq-location').locator('summary span')).toHaveAttribute(
    'lang',
    'en'
  )
})
