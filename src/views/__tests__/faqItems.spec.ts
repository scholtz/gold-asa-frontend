import { describe, expect, it } from 'vitest'
import en from '../../locales/en.json'
import cs from '../../locales/cs.json'
import de from '../../locales/de.json'
import es from '../../locales/es.json'
import hu from '../../locales/hu.json'
import pl from '../../locales/pl.json'
import sk from '../../locales/sk.json'
import zh from '../../locales/zh.json'
// the router source as text: importing the router would load the app store, which fetches /config.json
import routerSource from '../../router/index.ts?raw'
import viewSource from '../FaqView.vue?raw'
import { faqSections } from '../faqItems'

const faq = en.faq as any
const items = faqSections.flatMap((section) => section.items)
const links = items.flatMap((item) => item.links ?? [])

/** characters that vue-i18n's message compiler treats specially */
const special = /[|@${}]/

const leaves = (value: any, prefix: string): [string, string][] =>
  typeof value === 'string'
    ? [[prefix, value]]
    : Object.entries(value).flatMap(([key, child]) => leaves(child, `${prefix}.${key}`))

describe('FAQ', () => {
  it('has a question and an answer for every item and no unused texts', () => {
    for (const item of items) {
      expect(faq.items[item.id]?.q, `faq.items.${item.id}.q`).toMatch(/\S.*\?$/)
      expect(faq.items[item.id]?.a?.trim(), `faq.items.${item.id}.a`).toBeTruthy()
    }
    expect(Object.keys(faq.items).sort()).toEqual(items.map((item) => item.id).sort())
  })

  it('has every text the page uses by a fixed key', () => {
    // vue-i18n does not warn about missing faq.* keys (see i18n.ts), so check them here
    const keys = [...viewSource.matchAll(/'(faq\.[\w.]+)'/g)].map((m) => m[1])
    expect(keys.length).toBeGreaterThan(5)
    for (const key of keys) {
      const value = key.split('.').reduce((o: any, k) => o?.[k], en)
      expect(value, key).toBeTypeOf('string')
    }
  })

  it('has unique item ids', () => {
    expect(new Set(items.map((item) => item.id)).size).toBe(items.length)
  })

  it('does not reuse an id of a section as an id of a question on the page', () => {
    // the view renders sections as faq-section-<id> and questions as faq-<id>
    const pageIds = [
      ...faqSections.map((section) => `faq-section-${section.id}`),
      ...items.map((item) => `faq-${item.id}`)
    ]
    expect(new Set(pageIds).size).toBe(pageIds.length)
  })

  it('has a heading for every section and no unused headings', () => {
    expect(Object.keys(faq.sections).sort()).toEqual(faqSections.map((s) => s.id).sort())
  })

  it('has a text for every link and no unused link texts', () => {
    expect(Object.keys(faq.links).sort()).toEqual([...new Set(links.map((l) => l.label))].sort())
  })

  it('links only to existing routes, files or e-mail addresses', () => {
    for (const link of links) {
      expect([link.to, link.href, link.email].filter(Boolean), link.label).toHaveLength(1)
      if (link.to) expect(routerSource, link.to).toContain(`path: '${link.to}'`)
      if (link.href) expect(link.href).toMatch(/^\/[\w.-]+\.pdf$/)
      if (link.email) expect(link.email).toMatch(/^[\w.-]+@[\w-]+(\.[\w-]+)+$/)
    }
  })

  it('does not use characters that vue-i18n treats specially', () => {
    for (const [path, value] of leaves(faq, 'faq')) {
      expect(value, path).not.toMatch(special)
    }
  })

  it('has the footer link text in every language', () => {
    for (const [name, messages] of Object.entries({ en, cs, de, es, hu, pl, sk, zh })) {
      const value = (messages as any).footer.faq
      expect(value, `${name}.footer.faq`).toBeTypeOf('string')
      expect(value.trim(), `${name}.footer.faq`).not.toBe('')
    }
  })
})
