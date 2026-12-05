# CLAUDE.md

Guidance for AI coding assistants working in this repository.

## Project

ASA.Gold frontend: a Vue 3 single-page app for buying, selling and swapping a gold-backed token on Algorand, plus an e-shop for physical gold coins (ARC-3 NFTs) with a secondary marketplace. The repo also contains the e-shop smart contract in [asa-gold-smartcontract/](asa-gold-smartcontract/) (published to npm as `algorand-asa-gold`, which the frontend consumes as a versioned dependency (`^` range in `package.json`); contract changes only reach the frontend after a new package release and a dependency/lockfile bump).

Related repos (not here): BFF backend (`scholtz/AsaGoldBff`), repository API (`AsaGoldRepository`), `algorand-authentication-component-vue`.

## Stack

- Vue 3 (`<script setup lang="ts">`), Vite 4, TypeScript ~5.2, Pinia, Vue Router 4
- Custom design system (no UI framework): tokens in `src/assets/tokens.css`, primitives in `layout.css`, generated utility classes in `utilities.css` (`node scripts/generate-utilities.mjs`), components in `src/components/ui/` (`UiButton`, `UiInputText`, `UiDropdown`, `UiToast` + `useToast`, `UiIcon`, ...)
- algosdk 2, `@thencc/any-wallet` and wallet connectors (Pera, Defly, MyAlgo, WalletConnect), Folks Router for swaps
- Tests: Vitest + jsdom + @vue/test-utils (unit), Cypress (e2e)

## Commands (run from repo root)

- `pnpm install --frozen-lockfile` - install (pnpm, not npm; lockfile `pnpm-lock.yaml`; dependency build scripts are allow-listed in `pnpm-workspace.yaml`, and `asa-gold-smartcontract/` has its own lockfile and workspace file)
- `pnpm run dev` - Vite dev server
- `pnpm run type-check` - `vue-tsc` against `tsconfig.app.json`
- `pnpm run build` - outputs to `dist/`. It runs `type-check` and `vite build` in parallel (`run-p`). A `dist/` directory does not prove types passed; check the exit code and type errors.
- `pnpm run test:unit` - Vitest in watch mode (blocks); agents and CI should use `pnpm exec vitest run`
- `pnpm run test:e2e` - Cypress against `vite preview` (does not build; run `pnpm run build` first and confirm type-check passed)
- `pnpm run test:live` - Playwright against a deployed site (`playwright.live.config.ts`, specs in `playwright-live/`, nothing mocked; `LIVE_URL` selects the site, default `https://testnet.asa.gold`). `playwright-live/ipfs.spec.ts` passes only when the BFF serves every IPFS file of the project and the shop renders every coin picture. Not part of `pnpm exec playwright test`. `playwright-live/auth-swap.spec.ts` (`pnpm run test:live:swap`) logs in with an email + password (ARC-76) account and makes a real Algo -> gold -> Algo swap with Biatec Router, on testnet sites only and for at most `LIVE_SWAP_MAX_ALGO` (default 10) Algo; its account comes from `LIVE_TEST_EMAIL` / `LIVE_TEST_PASSWORD` in the git-ignored `.env` (see `.env.example`), in CI from repository secrets. It records no trace (it types the password), runs once (desktop project) and repeats a swap the pool rejected, because the router's quotes lag the chain for some minutes after a swap. `.github/workflows/live-test.yml` runs it against the build of the commit served on `http://localhost:5173` (an origin the testnet BFF allows); it gates the deployment only when the repository variable `LIVE_TEST_REQUIRED` is `true`.
- `pnpm run lint` - ESLint with `--fix` over the whole repo, including `asa-gold-smartcontract/` (can touch unrelated files; review the diff). For check-only: `pnpm exec eslint <files>`
- `pnpm run format` - `prettier --write src/` (whole `src/`). To format only your changes: `pnpm exec prettier --write <files>`

Smart contract subproject (separate `package.json` in `asa-gold-smartcontract/`): `pnpm run build` (TealScript compile + client generation), `pnpm test` (Jest, needs an Algorand sandbox). Do not touch it unless the task is about the contract.

## Layout

- `src/main.ts` - app bootstrap (wallet manager, Pinia, router, i18n)
- `src/router/index.ts` - routes; most views are lazy-loaded
- `src/views/` - page-level components (`Settings/`, `Tokens/`, `GDPR/`, `Terms/` subfolders)
- `src/components/` - reusable components; `src/layouts/` - `PublicLayout` / `AuthLayout`
- `src/stores/app.ts` - the single Pinia store (`useAppStore`): network/env, token IDs, algod settings, auth state, account
- `src/service/ProductService.ts` - loads e-shop products from the contract's boxes (uses the store and `scripts/`); extend it for product data rather than creating a parallel service; new generic helpers still go in `scripts/`
- `src/scripts/` - non-UI helpers grouped by domain: `algo/` (algod client, ASA parsing, caches), `boxes/` (smart-contract box reads), `ipfs/`, `axios/BFF.ts`, `common/`
- `src/types/` - shared TS interfaces
- `k8s/{mainnet,testnet,sandbox}`, `docker/` - deployment; CI (`.github/workflows/main.yml`) deploys on push to `main` via SSH to a server running `deploy.sh`

## Conventions

- Prettier: no semicolons, single quotes, 2-space indent, 100 columns, no trailing commas. Format only the files you change with `pnpm exec prettier --write <files>`.
- Use the Composition API with `<script setup lang="ts">`; type props and emits. (Only the template-only icon components in `src/components/icons/` lack it; don't convert existing files without reason.)
- Put chain/IPFS/HTTP logic in `src/scripts/` (or `src/service/ProductService.ts` for e-shop product loading) and keep views thin. Reuse existing helpers before writing new ones; they are default exports, e.g. `import getAlgodClient from '@/scripts/algo/getAlgodClient'`, `getAsaFromCache` (`scripts/algo/`), `formatPrice` (`scripts/common/`).
- Shared state goes through `useAppStore`; do not add new global singletons.
- Build UI from `src/components/ui/*` and the CSS variables in `tokens.css`; do not add PrimeVue/PrimeFlex/PrimeIcons or hardcode colours. Use `UiIcon` for icons (add new SVG paths there). Scoped CSS per component; shared primitives (`.container`, `.section`, `.page-hero`, `.table`) in `layout.css`.

## Runtime configuration

The app fetches `/config.json` at startup (top of `src/stores/app.ts`) to set env (`mainnet-v1.0` / `testnet-v1.0` / `sandnet-v1`), BFF URL, algod endpoint, app ID, token IDs and fee collector. Config per environment lives in `k8s/<env>/conf`. `k8s/<env>/update-config.sh` and the deployment yaml turn that conf into the served `/config.json`; changing it is a redeploy/ConfigMap update, not a rebuild. The fetch is not validated (a failed fetch falls back to defaults; a non-JSON response is not rejected).

Swap router: `router` (`biatec` default | `folks`) and `routerHost` (default `https://router.api.biatec.io`, https only) are optional keys of `/config.json`; the user chooses on the trading page or in Settings, stored in `localStorage` and wins over the config. Biatec Router needs an ARC-14 `Authorization` header (realm `BiatecRouter`); it is signed locally by a random throwaway account generated per page load (`src/scripts/router/biatecAuth.ts`), so no login or wallet prompt is needed for quotes; swaps are still signed by the user's wallet. It serves mainnet only, so other networks always use Folks Router (`effectiveRouterKind`). E2E tests with mocked routers: `playwright/router.spec.ts` (`pnpm run build-only`, then `pnpm exec playwright test`; set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` to use an installed Chromium).

State is also persisted to `localStorage` key `state`, and stored values are merged with the defaults and config at startup in a subtle order (some fields are re-pinned from the config by a watcher, others are overridable from storage, and stored state is ignored if its `env` differs). Do not assume which source wins: read `useAppStore` before debugging "wrong network", token ID or fee collector issues. The store's hardcoded defaults are testnet-era fallbacks, not mainnet values.

## IPFS data

Token/coin metadata (ARC-3 JSON) and pictures are loaded from `{bff}/ipfs/{hash}` of the configured BFF (`src/scripts/ipfs/getIPFSUrl.ts`; never hardcode a BFF host). The orphan branch `ipfs` of this repo mirrors every project IPFS file (mainnet and testnet) as `{hash}.{ext}` with a descriptor `{hash}.meta.json` (file name, mime type, sha256) and `index.json` holding all descriptors; the BFF reads it in parallel with the IPFS gateways and `loadIPFSFile` falls back to it directly. When a coin or token is minted, add its metadata and pictures to that branch (see its README), otherwise loading depends on the IPFS gateways. Pushing the `ipfs` branch does not deploy (it has no workflow).

## Things to be careful about

- This handles real money and wallet signing. Never log or persist secrets/mnemonics, and do not change transaction construction, asset IDs, fee collector addresses or network defaults without being asked.
- Mainnet and testnet use different asset/app IDs; do not add new hardcoded environment-specific asset/app IDs in views, components or scripts. They belong in `k8s/<env>/conf` (served as `/config.json`). Existing hardcoded IDs (store fallback defaults, token IDs in prose in several views such as `AboutUsView.vue` and `Tokens/`) are legacy; leave them unless asked.
- Pushing to `main` triggers a production deploy. Work on a branch and open a PR.
- `dist/`, `node_modules/` and the contract's `contracts/artifacts` are generated; do not edit by hand.
- Test coverage is minimal (only the placeholder `src/components/__tests__/HelloWorld.spec.ts` exists). Add Vitest specs for new pure logic as `*.spec.ts` in a `__tests__/` folder next to the code (e.g. `src/scripts/common/__tests__/`); `vitest.config.ts` uses jsdom and excludes only `e2e/*` (Cypress specs are `*.cy.ts` under `cypress/`; the `.cy.ts` suffix, not the `e2e/*` exclude, keeps Vitest from picking them up; never name Cypress specs `*.spec.ts`).
