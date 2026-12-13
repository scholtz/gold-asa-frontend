import { watch, type Ref } from 'vue'

/**
 * A link to a question of the page (e.g. /faq#faq-location) opens the question (a <details>
 * element) and scrolls to it. It also works when the content renders only after the router has
 * handled the navigation, e.g. while the layout waits for a logged-in account to load.
 *
 * @param content the element holding the questions; null while it is not rendered
 * @param hash the current route hash, already decoded by vue-router (e.g. '#faq-location')
 */
export function useLinkedQuestion(content: Ref<HTMLElement | null>, hash: () => string) {
  watch(
    [content, hash],
    ([element, current]) => {
      if (!element || !current) return
      const target = document.getElementById(current.slice(1))
      if (!target || !element.contains(target)) return
      if (target instanceof HTMLDetailsElement) target.open = true
      target.scrollIntoView()
    },
    { immediate: true, flush: 'post' }
  )
}
