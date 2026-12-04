import { test, expect, type APIRequestContext, type Page } from '@playwright/test'
import { createHash } from 'node:crypto'

// Verifies on a deployed site that all IPFS data of the project load properly:
// the ARC-3 metadata of every gold coin and every picture, served by the BFF with CORS headers.
// The list of files is index.json of the ipfs branch, which mirrors every project file as
// {hash}.{ext} with a descriptor {hash}.meta.json.

const MIRROR =
  process.env.IPFS_MIRROR || 'https://raw.githubusercontent.com/scholtz/gold-asa-frontend/ipfs'
// besides the BFF from /config.json; versions of the site before the BFF became configurable
// load all IPFS files from the mainnet BFF, so it has to serve every origin as well
const EXTRA_BFFS = (process.env.LIVE_EXTRA_BFFS ?? 'https://bff.asa.gold')
  .split(',')
  .filter(Boolean)

interface IIndexItem {
  /** name of the data file in the ipfs branch: {hash}.{ext} */
  file: string
  kind: 'metadata' | 'image'
  contentType: string
  size: number
  sha256: string
  networks: string[]
  names: string[]
  assets: string[]
}
type IIndex = Record<string, IIndexItem>
interface ISite {
  origin: string
  bff: string
  network: string
  index: IIndex
  /** metadata of the coins minted on the network of the site */
  coins: string[]
}

const loadSite = async (
  request: APIRequestContext,
  baseURL: string | undefined
): Promise<ISite> => {
  const origin = new URL(baseURL!).origin
  const config = await (await request.get(`${origin}/config.json`)).json()
  const indexResponse = await request.get(`${MIRROR}/index.json`)
  expect(indexResponse.status(), 'index.json of the ipfs branch').toBe(200)
  const index = JSON.parse(await indexResponse.text()) as IIndex
  const network = String(config.env).split('-')[0]
  // the gold token has ARC-3 metadata as well (on mainnet), but it is not a coin of the shop
  const token = `${network}:${config.goldToken}`
  const coins = Object.keys(index).filter(
    (cid) =>
      index[cid].kind === 'metadata' &&
      index[cid].assets.some((asset) => asset.startsWith(`${network}:`) && asset !== token)
  )
  return { origin, bff: String(config.bff).replace(/\/$/, ''), network, index, coins }
}

const cidOf = (url: string) => url.match(/\/ipfs\/([A-Za-z0-9]+)(?:[?#].*)?$/)?.[1]

/** Records every IPFS request of the page */
const watchIpfs = (page: Page) => {
  const loaded = new Set<string>()
  const problems: string[] = []
  page.on('response', (response) => {
    const cid = cidOf(response.url())
    if (!cid) return
    if (response.ok() || response.status() === 304) loaded.add(cid)
    else problems.push(`${response.status()} ${response.url()}`)
  })
  page.on('requestfailed', (request) => {
    if (cidOf(request.url())) problems.push(`${request.failure()?.errorText} ${request.url()}`)
  })
  page.on('console', (message) => {
    if (message.type() === 'error' && /CORS|Access-Control-Allow-Origin/.test(message.text())) {
      problems.push(message.text())
    }
  })
  return { loaded, problems }
}

/** Scrolls every IPFS picture of the page into view (they are lazy) and checks it has rendered */
const expectIpfsPicturesRendered = async (page: Page, minimum: number) => {
  const pictures = page.locator('img[src*="/ipfs/"]')
  await expect.poll(() => pictures.count(), { timeout: 120_000 }).toBeGreaterThanOrEqual(minimum)
  const count = await pictures.count()
  for (let i = 0; i < count; i++) {
    const picture = pictures.nth(i)
    if (!(await picture.isVisible())) continue // e.g. inactive carousel slides
    await picture.scrollIntoViewIfNeeded()
    await expect
      .poll(() => picture.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth), {
        message: `picture ${await picture.getAttribute('src')} did not render`,
        timeout: 60_000
      })
      .toBeGreaterThan(0)
  }
}

test('BFF serves every IPFS file of the project with CORS headers', async ({
  request,
  baseURL
}, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium', 'does not depend on the viewport')
  const site = await loadSite(request, baseURL)
  const cids = Object.keys(site.index)
  expect(cids.length).toBeGreaterThan(100)
  expect(site.coins.length, `coins of ${site.network}`).toBeGreaterThan(0)

  const bffs = [...new Set([site.bff, ...EXTRA_BFFS])]
  const jobs = bffs.flatMap((bff) => cids.map((cid) => ({ bff, cid })))
  const problems: string[] = []
  const worker = async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const { bff, cid } = job
      const url = `${bff}/ipfs/${cid}`
      const expected = site.index[cid]
      try {
        const response = await request.get(url, {
          headers: { Origin: site.origin },
          timeout: 60_000
        })
        const headers = response.headers()
        const allowed = headers['access-control-allow-origin']
        const body = await response.body()
        if (response.status() !== 200) problems.push(`${url}: status ${response.status()}`)
        else if (allowed !== '*' && allowed !== site.origin)
          problems.push(`${url}: Access-Control-Allow-Origin is ${allowed ?? 'missing'}`)
        else if (!headers['content-type']?.startsWith(expected.contentType))
          problems.push(
            `${url}: content type ${headers['content-type']}, expected ${expected.contentType}`
          )
        else if (createHash('sha256').update(body).digest('base64') !== expected.sha256)
          problems.push(`${url}: wrong content (${body.length} bytes, expected ${expected.size})`)
      } catch (e: any) {
        problems.push(`${url}: ${e?.message ?? e}`)
      }
    }
  }
  await Promise.all(Array.from({ length: 8 }, worker))
  expect(problems, `${problems.length} of the IPFS files are not served properly`).toEqual([])
})

test('shop loads the metadata and pictures of every gold coin', async ({
  page,
  request,
  baseURL
}) => {
  const site = await loadSite(request, baseURL)
  const ipfs = watchIpfs(page)

  await page.goto('/buy-gold-coins')
  // a new browser has nothing cached: the metadata of every coin of the network has to be downloaded
  await expect
    .poll(() => site.coins.filter((cid) => !ipfs.loaded.has(cid)), {
      message: 'metadata of all coins is loaded',
      timeout: 150_000
    })
    .toEqual([])
  await expect(page.locator('.card-grid .product-box').first()).toBeVisible({ timeout: 60_000 })
  await expect(page.locator('.card-grid .product-box')).toHaveCount(site.coins.length)

  await expectIpfsPicturesRendered(page, site.coins.length)
  expect(ipfs.problems).toEqual([])
})

test('coin detail shows all pictures of the coin', async ({ page, request, baseURL }) => {
  const site = await loadSite(request, baseURL)
  const ipfs = watchIpfs(page)

  await page.goto('/buy-gold-coins')
  const coin = page.locator('.card-grid .product-box').first()
  await expect(coin).toBeVisible({ timeout: 150_000 })
  const slug = (await coin.getAttribute('href'))!.split('/').pop()!
  await coin.click()
  await expect(page).toHaveURL(new RegExp(`/coin/${slug}$`))

  const metadataCid = site.coins.find((cid) => site.index[cid].names.some((n) => n.endsWith(slug)))
  expect(metadataCid, `metadata of ${slug} in index.json`).toBeTruthy()
  const metadata = JSON.parse(
    await (await request.get(`${MIRROR}/${site.index[metadataCid!].file}`)).text()
  )
  const pictures: { url: string }[] = metadata.properties.pictures
  expect(pictures.length).toBeGreaterThan(0)

  // the gallery shows one full size picture at a time: step through all of them
  const stage = page.locator('img.coin__image')
  for (const [i, picture] of pictures.entries()) {
    const cid = picture.url.replace('ipfs://', '')
    await expect(stage, `picture ${i + 1} of ${slug}`).toHaveAttribute(
      'src',
      new RegExp(`/ipfs/${cid}$`),
      { timeout: 150_000 }
    )
    await expect
      .poll(() => stage.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth), {
        message: `picture ${cid} of ${slug} did not render`,
        timeout: 60_000
      })
      .toBeGreaterThan(0)
    if (i < pictures.length - 1) await page.getByRole('button', { name: 'Next image' }).click()
  }
  await expectIpfsPicturesRendered(page, 1)
  expect(ipfs.problems).toEqual([])
})

for (const token of ['gold', 'dao']) {
  test(`${token} token page shows the token picture`, async ({ page }) => {
    const ipfs = watchIpfs(page)
    await page.goto(`/token/${token}`)
    await expectIpfsPicturesRendered(page, 1)
    expect(ipfs.problems).toEqual([])
  })
}
