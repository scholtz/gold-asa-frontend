import { test, expect, type APIRequestContext, type Page } from '@playwright/test'
import algosdk from 'algosdk'

// Logs in on a deployed TESTNET site with an email + password (ARC-76) account and swaps Algo for the gold
// token and back with Biatec Router. Nothing is mocked: the BFF, algod and the router are the real ones,
// and the swaps are real testnet transactions.
//
// Secrets come from `.env` (see .env.example) or, in CI, from repository secrets:
//   LIVE_TEST_EMAIL, LIVE_TEST_PASSWORD, optionally LIVE_TEST_ADDRESS and LIVE_SWAP_MAX_ALGO (default 10).
// The gold is sold again, so a run costs only the spread and the fees; the test fails with a clear message
// when the account needs testnet Algo again. Use a dedicated test account: all of its gold is sold.

const EMAIL = process.env.LIVE_TEST_EMAIL ?? ''
const PASSWORD = process.env.LIVE_TEST_PASSWORD ?? ''
const ADDRESS = process.env.LIVE_TEST_ADDRESS ?? ''
/** the most Algo one swap may spend */
const MAX_ALGO = Number(process.env.LIVE_SWAP_MAX_ALGO || 10)
const MAX_MICRO_ALGO = Math.round(MAX_ALGO * 1e6)
/** kept on the account on top of the swap for fees and minimum balance */
const RESERVE_MICRO_ALGO = 2_000_000
/** a swap the pool rejected (stale router quote) is repeated: 8 attempts, 2.5 minutes apart */
const SWAP_ATTEMPTS = 8
const SWAP_RETRY_MS = 150_000

// the password is typed into the page: never record it in a trace, video or screenshot
test.use({ trace: 'off', video: 'off', screenshot: 'off' })
test.describe.configure({ mode: 'serial', retries: 0 })

interface IConfig {
  env: string
  bff: string
  algodHost: string
  algodPort: number
  goldToken: number
}
interface IBalances {
  algo: number
  /** null: the account has not opted in to the gold token */
  gold: number | null
}

const loadConfig = async (request: APIRequestContext, baseURL: string | undefined) =>
  (await (await request.get(`${new URL(baseURL!).origin}/config.json`)).json()) as IConfig

const balancesOf = async (
  request: APIRequestContext,
  config: IConfig,
  address: string
): Promise<IBalances> => {
  const response = await request.get(
    `${config.algodHost}:${config.algodPort}/v2/accounts/${address}`
  )
  expect(response.status(), 'algod account information').toBe(200)
  const account = await response.json()
  const gold = (account.assets ?? []).find((a: any) => a['asset-id'] === config.goldToken)
  return { algo: Number(account.amount), gold: gold ? Number(gold.amount) : null }
}

const algoRow = (page: Page) => page.locator('#tradingtable tbody tr', { hasText: 'Algo' })

/** the amount of the quote asset on a Buy / Sell button, e.g. "Buy 0.004 grams of gold for 7.52 Algo" */
const quotedAlgo = async (page: Page, side: 'Buy' | 'Sell', grams: number) => {
  const button = algoRow(page).getByRole('button', {
    name: new RegExp(
      `^${side} ${String(grams).replace('.', '\\.')} grams of gold for [\\d.]+ Algo$`
    )
  })
  await expect(button, `${side} quote for ${grams} g`).toBeEnabled({ timeout: 90_000 })
  const label = (await button.getAttribute('aria-label'))!
  return { button, algo: Number(label.match(/for ([\d.]+) Algo$/)![1]) }
}

const setGrams = async (page: Page, grams: number) => {
  const input = page.locator('#minmax-buttons')
  await input.fill(String(grams))
  await input.press('Tab')
}

/** ARC-76 accounts confirm every signature with the password */
const confirmSignature = async (page: Page) => {
  const dialog = page.getByTestId('aa-sign-dialog')
  await expect(dialog).toBeVisible({ timeout: 60_000 })
  await dialog.locator('#aa-sign-password').fill(PASSWORD)
  await dialog.locator('button[type=submit]').click()
  await expect(page.getByTestId('aa-sign-error')).toHaveCount(0)
  await expect(dialog).toHaveCount(0, { timeout: 60_000 })
}

/**
 * Waits for the result of a transaction the page has just signed: the page reports success or an error
 * in a toast, and the chain must then show the expected balances.
 */
const waitForSwap = async (
  page: Page,
  what: string,
  load: () => Promise<IBalances>,
  done: (balances: IBalances) => boolean
): Promise<IBalances> => {
  const processed = page.locator('.ui-toast--success', {
    hasText: 'Transaction has been processed'
  })
  const failed = page.locator('.ui-toast--error')
  await expect(processed.or(failed).first(), `result of ${what}`).toBeVisible({ timeout: 90_000 })
  if (await failed.count())
    throw new Error(`${what} failed: ${(await failed.allInnerTexts()).join(' | ')}`)
  let balances = await load()
  await expect
    .poll(async () => done((balances = await load())), { message: what, timeout: 60_000 })
    .toBe(true)
  return balances
}

test('email + password login, then Algo -> gold -> Algo swap with Biatec Router', async ({
  page,
  request,
  baseURL
}, testInfo) => {
  test.setTimeout(45 * 60 * 1000)
  test.skip(testInfo.project.name !== 'desktop-chromium', 'one run per invocation: real swaps')
  if (!EMAIL || !PASSWORD) {
    // a deployment gate must not pass silently without its secrets
    expect(process.env.CI, 'LIVE_TEST_EMAIL and LIVE_TEST_PASSWORD are not set').toBeFalsy()
    test.skip(true, 'set LIVE_TEST_EMAIL and LIVE_TEST_PASSWORD in .env (see .env.example)')
  }
  const config = await loadConfig(request, baseURL)
  // real transactions: this test must never run against mainnet
  if (config.env !== 'testnet-v1.0') {
    expect(
      process.env.CI,
      `the site is ${config.env}: the swap test needs a testnet site`
    ).toBeFalsy()
    test.skip(true, `swaps are tested on testnet only, the site is ${config.env}`)
  }
  expect(MAX_ALGO, 'LIVE_SWAP_MAX_ALGO').toBeGreaterThan(0)

  // --- everything the page sends to the routers and the BFF is recorded --------------------------------
  let address = ''
  const routeRequests: any[] = []
  const folksRequests: string[] = []
  let refused = ''
  await page.route('**/api/v1/router/routeTxs*', async (route) => {
    const body = route.request().postDataJSON()
    routeRequests.push(body)
    // safety net behind the checks of the quoted price: never ask for a swap of more Algo than allowed
    if (Number(body.fromAsset) === 0 && !(Number(body.swapAmount) <= MAX_MICRO_ALGO)) {
      refused = `swap of ${body.swapAmount} microAlgo exceeds the limit of ${MAX_MICRO_ALGO}`
      return route.abort()
    }
    if (body.sender !== address) {
      refused = `swap for an unexpected sender ${body.sender}`
      return route.abort()
    }
    return route.continue()
  })
  page.on('request', (r) => {
    if (/folks/i.test(new URL(r.url()).hostname)) folksRequests.push(r.url())
  })

  // --- login ------------------------------------------------------------------------------------------
  await page.goto('/trade-gold')
  const accountRequest = page.waitForRequest(
    (r) => r.url() === `${config.bff.replace(/\/$/, '')}/api/v1/account` && r.method() === 'GET',
    { timeout: 60_000 }
  )
  await page
    .getByRole('button', { name: /Log in/ })
    .first()
    .click()
  await page.locator('.aa-root #e').fill(EMAIL)
  await page.locator('.aa-root #p').fill(PASSWORD)
  await page.locator('.aa-root button[type=submit]').click()

  // the ARC-14 header is a signed transaction of the ARC-76 account derived from the email and password
  const sent = await accountRequest
  const header = sent.headers()['authorization'] ?? ''
  expect(header, 'ARC-14 authorization header').toMatch(/^SigTx [A-Za-z0-9+/=]+$/)
  const signed = algosdk.decodeSignedTransaction(Buffer.from(header.slice(6), 'base64'))
  address = signed.txn.sender.toString()
  if (ADDRESS) expect(address, 'address of the email + password account').toBe(ADDRESS)
  const response = await sent.response().catch(() => null)
  expect(
    response,
    `no answer of the BFF to ${sent.url()}: ${sent.failure()?.errorText}`
  ).toBeTruthy()
  expect(response!.status(), `BFF did not accept the login of ${address}`).toBe(200)

  await expect(page.getByRole('button', { name: /Log out/ }).first()).toBeVisible()
  // regression: the page used to stay on "We are loading your account information" forever
  await expect(page.getByText('We are loading your account information')).toHaveCount(0, {
    timeout: 30_000
  })
  await expect(page.getByTestId('account-error')).toHaveCount(0)
  await expect(
    page.getByText('Email validation'),
    `the email of ${address} is not verified on this site: verify it once by hand`
  ).toHaveCount(0)
  await expect(page.locator('.aa-root')).toHaveCount(0)
  await expect(page.locator('.balances')).toBeVisible()

  // --- preconditions of the swap ----------------------------------------------------------------------
  await expect(
    page.getByTestId('router-select').getByRole('radio', { name: 'Biatec Router' })
  ).toBeChecked()
  const before = await balancesOf(request, config, address)
  expect(
    before.algo,
    `${address} has ${before.algo / 1e6} Algo: send it testnet Algo (https://bank.testnet.algorand.network)`
  ).toBeGreaterThanOrEqual(MAX_MICRO_ALGO + RESERVE_MICRO_ALGO)

  if (before.gold === null) {
    // first run of a new account: opt in to the gold token
    await expect(page.locator('.ui-toast')).toHaveCount(0, { timeout: 15_000 })
    await page.getByRole('button', { name: 'Open Gold account' }).click()
    await confirmSignature(page)
    await expect
      .poll(async () => (await balancesOf(request, config, address)).gold, {
        message: 'opt in to the gold token',
        timeout: 60_000
      })
      .not.toBeNull()
    await expect(page.getByRole('button', { name: 'Open Gold account' })).toHaveCount(0, {
      timeout: 30_000
    })
  }
  const start = await balancesOf(request, config, address)

  /**
   * Clicks Buy / Sell for the amount on the page, signs and waits for the chain.
   * The router prices from a snapshot of the pools that is refreshed only every few minutes (up to about
   * 15 were seen on testnet). After another swap in the same pool, e.g. the previous run of this test, its
   * quote is off by more than the 0.1 % slippage the page allows until then, and the pool rejects the swap.
   * A rejected swap costs nothing, so it is repeated with new quotes until the router has caught up.
   */
  const swap = async (
    side: 'Buy' | 'Sell',
    grams: number,
    what: string,
    check: (quotedAlgo: number) => (balances: IBalances) => boolean
  ) => {
    for (let attempt = 1; ; attempt++) {
      const quote = await quotedAlgo(page, side, grams)
      const done = check(quote.algo)
      // a toast of the previous transaction (5 s) must not be taken for the result of this one
      await expect(page.locator('.ui-toast')).toHaveCount(0, { timeout: 15_000 })
      await quote.button.click()
      await confirmSignature(page)
      try {
        const balances = await waitForSwap(
          page,
          what,
          () => balancesOf(request, config, address),
          done
        )
        return { quote, balances }
      } catch (e: any) {
        if (attempt >= SWAP_ATTEMPTS || !/logic eval error/.test(String(e?.message))) throw e
        testInfo.annotations.push({ type: 'retried swap', description: String(e.message) })
        await page.waitForTimeout(SWAP_RETRY_MS) // the page reloads the quotes every 30 s
      }
    }
  }

  // --- buy gold for at most MAX_ALGO --------------------------------------------------------------------
  // the amount on the page is gold: derive the grams that cost about 80% of the limit from the price of 0.1 g
  const reference = await quotedAlgo(page, 'Buy', 0.1)
  const grams = Math.floor(((MAX_ALGO * 0.8) / (reference.algo / 0.1)) * 1e6) / 1e6
  expect(
    grams,
    `gold for ${MAX_ALGO} Algo at ${reference.algo / 0.1} Algo per gram`
  ).toBeGreaterThan(0)
  await setGrams(page, grams)
  const { balances: bought } = await swap('Buy', grams, 'receiving the gold', (quote) => {
    expect(quote, 'Algo to pay').toBeGreaterThan(0)
    expect(quote, 'Algo to pay').toBeLessThanOrEqual(MAX_ALGO)
    return (b) => b.gold! > start.gold!
  })
  const goldBought = bought.gold! - start.gold!
  const algoSpent = start.algo - bought.algo
  expect(goldBought, 'gold received').toBeGreaterThanOrEqual(Math.round(grams * 1e6 * 0.98))
  expect(algoSpent, 'Algo spent including fees').toBeGreaterThan(0)
  expect(algoSpent, 'Algo spent including fees').toBeLessThanOrEqual(MAX_MICRO_ALGO + 100_000)

  // --- sell the gold again, so the account stays funded --------------------------------------------------
  // all of it: gold that an earlier, interrupted run left on the account is recovered as well
  const gramsBack = bought.gold! / 1e6
  await setGrams(page, gramsBack)
  const { balances: end } = await swap('Sell', gramsBack, 'selling the gold', (quote) => {
    expect(quote, 'Algo to receive').toBeGreaterThan(0)
    return (b) => b.gold === 0
  })
  expect(end.algo, 'Algo received for the gold').toBeGreaterThan(bought.algo)
  if (start.gold === 0) {
    // the round trip costs the spread and the fees only
    expect(start.algo - end.algo, 'cost of the round trip in microAlgo').toBeLessThan(
      MAX_MICRO_ALGO * 0.2 + 100_000
    )
  }

  // --- both swaps were built by Biatec Router ------------------------------------------------------------
  expect(refused).toBe('')
  const pairs = routeRequests.map((r) => `${Number(r.fromAsset)}>${Number(r.toAsset)}`)
  // a repeated swap asks for its route again
  expect(pairs.filter((pair, i) => pair !== pairs[i - 1])).toEqual([
    `0>${config.goldToken}`,
    `${config.goldToken}>0`
  ])
  expect(folksRequests).toEqual([])
  // the balances on the page follow the chain
  await expect(page.locator('.balances')).toContainText((end.gold! / 1e6).toFixed(6), {
    timeout: 60_000
  })
})
