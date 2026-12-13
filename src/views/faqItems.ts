/** A link shown under an answer: an app route (`to`) or a file / mailto address (`href`) */
export interface FaqLink {
  /** key under `faq.links` with the link text */
  label: string
  to?: string
  href?: string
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

/** Order of the FAQ sections and questions; the texts live in the locale files under `faq` */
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
          { label: 'complaints', href: 'mailto:complaints@asa.gold' },
          { label: 'legal', href: 'mailto:legal@asa.gold' },
          { label: 'contact', to: '/contact-us' }
        ]
      }
    ]
  }
]
