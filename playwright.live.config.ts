import { defineConfig, devices } from '@playwright/test'
import { existsSync } from 'node:fs'

// secrets of the live tests (the account of auth-swap.spec.ts): `.env` locally, repository secrets in CI
if (existsSync('.env')) process.loadEnvFile('.env')

// Tests of a deployed site: nothing is mocked, the real BFF, algod and IPFS data are used.
// Run with `pnpm run test:live`; LIVE_URL selects the site (default https://testnet.asa.gold).
export default defineConfig({
  testDir: './playwright-live',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  timeout: 240 * 1000,
  reporter: 'list',
  use: {
    baseURL: process.env.LIVE_URL || 'https://testnet.asa.gold',
    trace: 'retain-on-failure',
    launchOptions: {
      executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined
    }
  },
  projects: [
    {
      name: 'desktop-chromium',
      use: { ...devices['Desktop Chrome'] }
    },
    {
      name: 'mobile-chromium',
      use: { ...devices['Pixel 5'] }
    }
  ]
})
