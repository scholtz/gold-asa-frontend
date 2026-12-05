import { test, expect } from '@playwright/test'
import type { Page } from '@playwright/test'
import algosdk from 'algosdk'
import { mainnetConfig, mockApp } from './support/router-mocks'

// Email + password (ARC-76) login and loading of the account from the BFF. Everything is mocked.
// Regression: when the BFF rejected or failed the account request, the page stayed on
// "We are loading your account information" forever.

const ACCOUNT_URL = `${mainnetConfig.bff}/api/v1/account`
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': '*',
  'Access-Control-Allow-Methods': '*'
}
const account = {
  email: 'user@example.com',
  termsAndConditions: '2023-11-12',
  gdpr: '2023-12-26',
  marketingConsent: false,
  funded: 0
}

/** the BFF answers the account request with what `answer` returns; returns the received headers */
async function mockAccount(page: Page, answer: () => { status: number; json?: unknown } | 'abort') {
  const headers: string[] = []
  await page.route(ACCOUNT_URL, (route) => {
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors })
    headers.push(route.request().headers()['authorization'] ?? '')
    const response = answer()
    if (response === 'abort') return route.abort()
    return route.fulfill({ status: response.status, headers: cors, json: response.json ?? '' })
  })
  return headers
}

async function login(page: Page) {
  await page.goto('/trade-gold')
  await page
    .getByRole('button', { name: /Log in/ })
    .first()
    .click()
  await page.locator('.aa-root #e').fill('user@example.com')
  await page.locator('.aa-root #p').fill('a password that is only used in this test')
  await page.locator('.aa-root button[type=submit]').click()
  await expect(page.getByRole('button', { name: /Log out/ }).first()).toBeVisible()
}

const loading = (page: Page) => page.getByText('We are loading your account information')

test.describe('email and password login', () => {
  test('shows the page once the BFF returned the account', async ({ page }) => {
    await mockApp(page)
    const headers = await mockAccount(page, () => ({ status: 200, json: account }))
    await login(page)

    await expect(page.locator('#tradingtable')).toBeVisible()
    await expect(loading(page)).toHaveCount(0)
    await expect(page.getByTestId('account-error')).toHaveCount(0)
    // the request is authenticated with a signed ARC-14 transaction of the realm ASA.Gold
    expect(headers).toHaveLength(1)
    const signed = algosdk.decodeSignedTransaction(Buffer.from(headers[0].slice(6), 'base64'))
    expect(new TextDecoder().decode(signed.txn.note)).toBe('ASA.Gold#ARC14')
    expect(signed.sig).toBeDefined()
  })

  test('a rejected login is reported instead of loading forever, and can be retried', async ({
    page
  }) => {
    await mockApp(page)
    let status = 401
    const headers = await mockAccount(page, () => ({ status, json: status === 200 ? account : '' }))
    await login(page)

    const error = page.getByTestId('account-error')
    await expect(error).toContainText('The server did not accept your login')
    await expect(loading(page)).toHaveCount(0)
    await expect(page.locator('#tradingtable')).toHaveCount(0)
    // it does not hammer the BFF on its own
    await page.waitForTimeout(1500)
    expect(headers).toHaveLength(1)

    status = 200
    await error.getByRole('button', { name: 'Try again' }).click()
    await expect(page.locator('#tradingtable')).toBeVisible()
    await expect(error).toHaveCount(0)
    expect(headers).toHaveLength(2)
  })

  test('a BFF that cannot be reached is reported, and the user can log out', async ({ page }) => {
    await mockApp(page)
    await mockAccount(page, () => 'abort')
    await login(page)

    const error = page.getByTestId('account-error')
    await expect(error).toContainText('We could not load your account information')
    await expect(loading(page)).toHaveCount(0)

    await error.getByRole('button', { name: 'Log out' }).click()
    await expect(error).toHaveCount(0)
    await expect(page.getByRole('button', { name: /Log in/ }).first()).toBeVisible()
    await expect(page.locator('#tradingtable')).toBeVisible()
  })

  test('an account without a verified email is asked to verify it', async ({ page }) => {
    await mockApp(page)
    await mockAccount(page, () => ({ status: 204 }))
    await login(page)

    await expect(page.getByText('Email validation')).toBeVisible()
    await expect(page.getByTestId('account-error')).toHaveCount(0)
    await expect(loading(page)).toHaveCount(0)
  })
})
