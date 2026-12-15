import { test, expect } from '@playwright/test'

test('footer links to the FAQ page', async ({ page }) => {
  await page.goto('/')
  await page.locator('footer').getByRole('link', { name: 'FAQ' }).click()
  await expect(page).toHaveURL(/\/faq$/)
  const title = page.getByRole('heading', { level: 1 })
  await expect(title).toHaveText('Frequently asked questions')
  // in English nothing falls back, so the texts keep the page language
  await expect(title).not.toHaveAttribute('lang', /.+/)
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

test('the contact answer shows the e-mail addresses', async ({ page }) => {
  await page.goto('/faq')
  const item = page.getByTestId('faq-contact')
  await item.locator('summary').click()
  await expect(item.getByRole('link', { name: 'complaints@asa.gold' })).toHaveAttribute(
    'href',
    'mailto:complaints@asa.gold'
  )
  await expect(item.getByRole('link', { name: 'legal@asa.gold' })).toBeVisible()
})

test('the FAQ is shown in the chosen language', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('locale', 'sk'))
  await page.goto('/faq')
  await expect(page.locator('footer').getByRole('link', { name: 'Časté otázky' })).toBeVisible()
  const title = page.getByRole('heading', { level: 1 })
  await expect(title).toHaveText('Často kladené otázky')
  // translated texts are not marked as English
  await expect(title).not.toHaveAttribute('lang', /.+/)
  const item = page.getByTestId('faq-location')
  await item.locator('summary').click()
  await expect(item.getByText('Zlato je uložené v trezore v Prahe')).toBeVisible()
})
