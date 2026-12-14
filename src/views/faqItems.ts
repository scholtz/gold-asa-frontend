/** A link shown under an answer: an app route (`to`), a file (`href`) or an e-mail address (`email`) */
export interface FaqLink {
  /** key under `faq.links` with the link text (for an e-mail, the text shown before the address) */
  label: string
  to?: string
  href?: string
  /** kept out of the locale files because vue-i18n treats `@` specially */
  email?: string
}

export interface FaqItem {
  /** key under `faq.items` holding `q` (question) and `a` (answer) */
  id: string
  links?: FaqLink[]
}

export interface FaqSection {
  /** key under `faq.sections` with the section heading */
  id: string
  items: FaqItem[]
}

const whitePaper: FaqLink = { label: 'whitePaper', href: '/gold.pdf' }
const proofOfReserve: FaqLink = { label: 'proofOfReserve', to: '/proof-of-reserve' }
const priceList: FaqLink = { label: 'priceList', to: '/price-list' }
const eshop: FaqLink = { label: 'eshop', to: '/buy-gold-coins' }

/**
 * Order of the FAQ sections and questions; the texts live in the locale files under `faq`.
 * The texts are in English only for now: they are translated once they are final, until then the
 * other languages fall back to English (only the footer link `footer.faq` is translated).
 */
export const faqSections: FaqSection[] = [
  {
    id: 'general',
    items: [
      { id: 'whatIs', links: [{ label: 'goldToken', to: '/token/gold' }, whitePaper] },
      {
        id: 'goldVsDao',
        links: [
          { label: 'goldToken', to: '/token/gold' },
          { label: 'daoToken', to: '/token/dao' }
        ]
      },
      { id: 'whyAlgorand' }
    ]
  },
  {
    id: 'protection',
    items: [
      { id: 'howProtected', links: [proofOfReserve] },
      { id: 'location' },
      { id: 'origin' },
      { id: 'invested' },
      { id: 'bankruptcy', links: [whitePaper] }
    ]
  },
  {
    id: 'audit',
    items: [
      { id: 'verify', links: [proofOfReserve] },
      { id: 'independentAudit' },
      { id: 'trust', links: [eshop] },
      { id: 'contractAudit', links: [{ label: 'about', to: '/about-asa-gold' }] }
    ]
  },
  {
    id: 'buying',
    items: [
      {
        id: 'howBuy',
        links: [
          { label: 'trade', to: '/trade-gold' },
          { label: 'buyWithEur', to: '/buy-gold-with-eur' }
        ]
      },
      { id: 'redeem', links: [eshop, priceList] },
      { id: 'tokensOnPurchase' },
      { id: 'coinPrice', links: [priceList] },
      { id: 'sellCoin', links: [priceList] },
      { id: 'peg' },
      { id: 'fees', links: [priceList] }
    ]
  },
  {
    id: 'risks',
    items: [
      { id: 'risks', links: [whitePaper] },
      {
        id: 'contact',
        links: [
          { label: 'complaints', email: 'complaints@asa.gold' },
          { label: 'legal', email: 'legal@asa.gold' },
          { label: 'contact', to: '/contact-us' }
        ]
      }
    ]
  }
]
