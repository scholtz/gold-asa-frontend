import { watch, type Ref } from 'vue'

/**
 * A link to a question of the page (e.g. /faq#faq-location) opens the question (a <details>
 * element) and scrolls to it; a link to another element of the content (e.g. a section) scrolls to
 * it. It also works when the content renders only after the router has handled the navigation,
 * e.g. while the layout waits for a logged-in account to load. The route of the page has
 * `meta.scrollsToHash`, so the router leaves the scrolling of a #hash to this.
 *
 * Each hash is scrolled to once: when the content only re-renders (e.g. after logging in), the
 * linked question opens again but the reader is not pulled back to it.
 *
 * @param content the element holding the questions; null while it is not rendered
 * @param hash the current route hash, already decoded by vue-router (e.g. '#faq-location')
 */
export function useLinkedQuestion(content: Ref<HTMLElement | null>, hash: () => string) {
  let handled = ''
  watch(
    [content, hash],
    ([element, current]) => {
      if (!current) handled = ''
      if (!element || !current) return
      const target = document.getElementById(current.slice(1))
      const found = target && element.contains(target) ? target : null
      if (found instanceof HTMLDetailsElement) found.open = true
      if (current === handled) return
      handled = current
      if (found) found.scrollIntoView()
      // nothing to show: start at the top, as the router does for other pages
      else window.scrollTo({ left: 0, top: 0 })
    },
    { immediate: true, flush: 'post' }
  )
}
