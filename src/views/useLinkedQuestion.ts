import { onScopeDispose, watch, type Ref } from 'vue'

/** input that shows the reader moved on from the linked question (scrolling, keys, clicks) */
const readerInputs = ['wheel', 'touchmove', 'keydown', 'pointerdown'] as const

/**
 * A link to a question of the page (e.g. /faq#faq-location) opens the question (a <details>
 * element) and scrolls to it; a link to another element of the content (e.g. a section) scrolls to
 * it. It also works when the content renders only after the router has handled the navigation,
 * e.g. while the layout waits for a logged-in account to load. The route of the page has
 * `meta.scrollsToHash`, so the router leaves the scrolling of a #hash to this.
 *
 * When the content re-renders (e.g. the layout shows a spinner while a restored login loads the
 * account, then the content again), the linked question is opened and scrolled to again unless the
 * reader has moved on since (scrolled - also with the scrollbar -, typed or clicked), so a reader
 * who moved on is not pulled back.
 *
 * @param content the element holding the questions; null while it is not rendered
 * @param hash the current route hash, already decoded by vue-router (e.g. '#faq-location')
 */
export function useLinkedQuestion(content: Ref<HTMLElement | null>, hash: () => string) {
  let handled = ''
  let readerMoved = false
  /** where this scrolled the page to; a scroll away from it while the content is shown is the reader's */
  let scrolledTo: number | null = null
  const onReaderInput = () => {
    readerMoved = true
  }
  const onScroll = () => {
    // while the content is not rendered, the page only shrinks and grows with the layout
    if (content.value && scrolledTo !== null && Math.abs(window.scrollY - scrolledTo) > 1) {
      readerMoved = true
    }
  }
  for (const type of readerInputs) addEventListener(type, onReaderInput, { passive: true })
  addEventListener('scroll', onScroll, { passive: true })
  onScopeDispose(() => {
    for (const type of readerInputs) removeEventListener(type, onReaderInput)
    removeEventListener('scroll', onScroll)
  })

  /** opens and scrolls to the element of the hash, without animation (base.css scrolls smoothly) */
  const show = (element: HTMLElement, current: string) => {
    const target = document.getElementById(current.slice(1))
    const found = target && element.contains(target) ? target : null
    if (found instanceof HTMLDetailsElement) found.open = true
    if (found) found.scrollIntoView({ behavior: 'instant' })
    // nothing to show: start at the top, as the router does for other pages
    else window.scrollTo({ left: 0, top: 0, behavior: 'instant' })
    handled = current
    scrolledTo = window.scrollY
    readerMoved = false
  }

  watch(
    [content, hash],
    ([element, current]) => {
      if (!current) handled = ''
      if (!element || !current) return
      // a reader who moved on (and may have closed the question) is left alone
      if (current === handled && readerMoved) return
      show(element, current)
    },
    { immediate: true, flush: 'post' }
  )

  return {
    /** show the element of the current hash again, e.g. when its link is clicked once more */
    showCurrent: () => {
      if (content.value && hash()) show(content.value, hash())
    }
  }
}
