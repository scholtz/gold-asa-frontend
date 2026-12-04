import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

const get = vi.fn()
vi.mock('axios', () => ({ default: { get: (...args: unknown[]) => get(...args) } }))
vi.mock('@/stores/app', () => ({
  useAppStore: () => ({ state: { bff: 'https://testnet-bff.asa.gold' } })
}))

import loadIPFSFile from '../loadIPFSFile'

const store = new Map<string, string>()
const storage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
  clear: () => store.clear()
}
const daysAgo = (days: number) => new Date(Date.now() - days * 24 * 3600 * 1000).toISOString()
const seed = (hash: string, days: number, data: unknown = { name: 'coin', properties: {} }) =>
  localStorage.setItem(`ipfs-${hash}`, JSON.stringify({ time: daysAgo(days), data }))

const meta = { name: 'coin', properties: {} }
const html = { data: '<html>error</html>' }
const status = (code: number) => ({ response: { status: code } })
const urls = () => get.mock.calls.map((c) => c[0])
const load = async (hash: string) => {
  const promise = loadIPFSFile(hash)
  await vi.runAllTimersAsync()
  return promise
}

describe('loadIPFSFile', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', storage)
    vi.useFakeTimers()
    localStorage.clear()
    get.mockReset()
    vi.spyOn(console, 'log').mockImplementation(() => {})
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('returns a fresh cache entry without a request', async () => {
    seed('h1', 1)
    expect(await load('h1')).toEqual(meta)
    expect(get).not.toHaveBeenCalled()
  })

  it('refetches an expired entry and replaces it', async () => {
    seed('h1b', 40, { name: 'old' })
    get.mockResolvedValue({ data: meta })
    expect(await load('h1b')).toEqual(meta)
    expect(JSON.parse(localStorage.getItem('ipfs-h1b')!).data).toEqual(meta)
  })

  it('falls back to an expired entry when every gateway fails', async () => {
    seed('h1c', 40)
    get.mockRejectedValue(status(404))
    expect(await load('h1c')).toEqual(meta)
  })

  it('accepts valid metadata without name and properties', async () => {
    get.mockResolvedValue({ data: { image: 'ipfs://x' } })
    expect(await load('h1d')).toEqual({ image: 'ipfs://x' })
  })

  it('ignores a cached entry that is not a metadata object', async () => {
    localStorage.setItem('ipfs-h2', JSON.stringify({ time: daysAgo(1), data: 'x' }))
    get.mockResolvedValue({ data: meta })
    expect(await load('h2')).toEqual(meta)
    expect(get).toHaveBeenCalledTimes(1)
  })

  it('ignores a corrupted cache entry', async () => {
    localStorage.setItem('ipfs-h2b', '{not json')
    get.mockResolvedValue({ data: meta })
    expect(await load('h2b')).toEqual(meta)
  })

  it('returns null for an empty hash without any request', async () => {
    expect(await load('')).toBeNull()
    expect(get).not.toHaveBeenCalled()
  })

  it('fetches from the BFF of the current network and caches the result', async () => {
    get.mockResolvedValue({ data: meta })
    expect(await load('h3')).toEqual(meta)
    expect(urls()).toEqual(['https://testnet-bff.asa.gold/ipfs/h3'])
    expect(JSON.parse(localStorage.getItem('ipfs-h3')!).data).toEqual(meta)
  })

  it.each([
    ['a network error', { code: 'ERR_NETWORK' }],
    ['a 503', status(503)],
    ['a 429', status(429)]
  ])('retries the BFF once after %s', async (_name, error) => {
    get.mockRejectedValueOnce(error).mockResolvedValueOnce({ data: meta })
    expect(await load('h4')).toEqual(meta)
    expect(urls()).toEqual([
      'https://testnet-bff.asa.gold/ipfs/h4',
      'https://testnet-bff.asa.gold/ipfs/h4'
    ])
  })

  it('retries the BFF once after a non-metadata body', async () => {
    get.mockResolvedValueOnce(html).mockResolvedValueOnce({ data: meta })
    expect(await load('h5')).toEqual(meta)
    expect(urls()).toEqual([
      'https://testnet-bff.asa.gold/ipfs/h5',
      'https://testnet-bff.asa.gold/ipfs/h5'
    ])
  })

  it.each([
    ['a 404', status(404)],
    ['a timeout', { code: 'ECONNABORTED' }],
    ['an ETIMEDOUT timeout', { code: 'ETIMEDOUT' }]
  ])('does not retry %s, it moves on to the git mirror', async (_name, error) => {
    get.mockRejectedValueOnce(error).mockResolvedValueOnce({ data: meta })
    expect(await load('h6')).toEqual(meta)
    expect(urls()).toEqual([
      'https://testnet-bff.asa.gold/ipfs/h6',
      'https://raw.githubusercontent.com/scholtz/gold-asa-frontend/ipfs/h6.json'
    ])
  })

  it('does not retry the git mirror', async () => {
    get.mockRejectedValue(status(503))
    expect(await load('h7')).toBeNull()
    expect(urls()).toEqual([
      'https://testnet-bff.asa.gold/ipfs/h7',
      'https://testnet-bff.asa.gold/ipfs/h7',
      'https://raw.githubusercontent.com/scholtz/gold-asa-frontend/ipfs/h7.json'
    ])
  })

  it('returns null and caches nothing when every gateway fails', async () => {
    get.mockRejectedValue(status(404))
    expect(await load('h8')).toBeNull()
    expect(localStorage.getItem('ipfs-h8')).toBeNull()
  })

  it('shares one request between concurrent calls, each caller gets its own copy', async () => {
    get.mockResolvedValue({ data: meta })
    const [a, b] = await Promise.all([load('h9'), load('h9')])
    expect(get).toHaveBeenCalledTimes(1)
    expect(a).toEqual(meta)
    expect(a).not.toBe(b)
  })
})
