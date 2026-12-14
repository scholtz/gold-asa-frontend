import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent, h, nextTick, ref } from 'vue'
import { useLinkedQuestion } from '../useLinkedQuestion'

/**
 * A page like the FAQ: the questions render only when `shown` is true, the way the layout hides its
 * content while a logged-in account loads.
 */
const shown = ref(false)
const hash = ref('')
const page: { showCurrent?: () => void } = {}
const Page = defineComponent({
  setup() {
    const content = ref<HTMLElement | null>(null)
    const { showCurrent } = useLinkedQuestion(content, () => hash.value)
    page.showCurrent = showCurrent
    return () =>
      shown.value
        ? h('div', { ref: content }, [
            h('details', { id: 'faq-location' }, [h('summary', 'Where?')]),
            h('details', { id: 'faq-fees' }, [h('summary', 'Fees?')]),
            h('section', { id: 'faq-section-risks' })
          ])
        : h('p', 'loading')
  }
})

const details = (id: string) => document.getElementById(id) as HTMLDetailsElement

describe('useLinkedQuestion', () => {
  const scrollIntoView = vi.fn()
  const original = Element.prototype.scrollIntoView

  beforeEach(() => {
    shown.value = false
    hash.value = ''
    scrollIntoView.mockClear()
    Element.prototype.scrollIntoView = scrollIntoView
  })
  afterEach(() => {
    document.body.innerHTML = ''
    Element.prototype.scrollIntoView = original
    Object.defineProperty(window, 'scrollY', { value: 0, configurable: true })
  })

  it('opens and scrolls to a linked question that renders after the navigation', async () => {
    hash.value = '#faq-location'
    const wrapper = mount(Page, { attachTo: document.body })
    expect(details('faq-location')).toBeNull()
    expect(scrollIntoView).not.toHaveBeenCalled()

    shown.value = true
    await nextTick()

    expect(details('faq-location').open).toBe(true)
    expect(details('faq-fees').open).toBe(false)
    expect(scrollIntoView).toHaveBeenCalledTimes(1)
    expect(scrollIntoView.mock.instances[0]).toBe(details('faq-location'))
    wrapper.unmount()
  })

  it('opens the question of a new hash on a page already shown', async () => {
    shown.value = true
    const wrapper = mount(Page, { attachTo: document.body })
    await nextTick()
    expect(details('faq-fees').open).toBe(false)

    hash.value = '#faq-fees'
    await nextTick()

    expect(details('faq-fees').open).toBe(true)
    expect(scrollIntoView.mock.instances[0]).toBe(details('faq-fees'))
    wrapper.unmount()
  })

  it('scrolls to a section without opening anything', async () => {
    shown.value = true
    hash.value = '#faq-section-risks'
    const wrapper = mount(Page, { attachTo: document.body })
    await nextTick()

    expect(scrollIntoView.mock.instances[0]).toBe(document.getElementById('faq-section-risks'))
    expect(document.querySelectorAll('details[open]')).toHaveLength(0)
    wrapper.unmount()
  })

  it('scrolls to the top for a hash that is not a part of the questions', async () => {
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    const outside = document.createElement('div')
    outside.id = 'outside'
    document.body.append(outside)
    shown.value = true
    hash.value = '#faq-unknown'
    const wrapper = mount(Page, { attachTo: document.body })
    await nextTick()
    hash.value = '#outside'
    await nextTick()

    expect(scrollIntoView).not.toHaveBeenCalled()
    expect(scrollTo).toHaveBeenCalledTimes(2)
    expect(scrollTo).toHaveBeenLastCalledWith({ left: 0, top: 0, behavior: 'instant' })
    scrollTo.mockRestore()
    wrapper.unmount()
  })

  it('opens and scrolls to the linked question again when the content re-renders', async () => {
    shown.value = true
    hash.value = '#faq-fees'
    const wrapper = mount(Page, { attachTo: document.body })
    await nextTick()
    expect(scrollIntoView).toHaveBeenCalledTimes(1)

    // e.g. a restored login: the layout shows a spinner, then the content again
    shown.value = false
    await nextTick()
    shown.value = true
    await nextTick()

    expect(details('faq-fees').open).toBe(true)
    expect(scrollIntoView).toHaveBeenCalledTimes(2)
    expect(scrollIntoView.mock.instances[1]).toBe(details('faq-fees'))
    wrapper.unmount()
  })

  it('does not pull back a reader who moved on when the content re-renders', async () => {
    shown.value = true
    hash.value = '#faq-fees'
    const wrapper = mount(Page, { attachTo: document.body })
    await nextTick()
    expect(scrollIntoView).toHaveBeenCalledTimes(1)

    window.dispatchEvent(new Event('wheel'))
    shown.value = false
    await nextTick()
    shown.value = true
    await nextTick()

    expect(details('faq-fees').open).toBe(false)
    expect(scrollIntoView).toHaveBeenCalledTimes(1)
    wrapper.unmount()
  })

  /** jsdom does not scroll: let the page "scroll" to a position */
  const scrollWindowTo = (y: number) => {
    Object.defineProperty(window, 'scrollY', { value: y, configurable: true })
    window.dispatchEvent(new Event('scroll'))
  }

  it('does not pull back a reader who scrolled away with the scrollbar', async () => {
    scrollIntoView.mockImplementation(() => scrollWindowTo(800))
    shown.value = true
    hash.value = '#faq-fees'
    const wrapper = mount(Page, { attachTo: document.body })
    await nextTick()
    expect(scrollIntoView).toHaveBeenCalledTimes(1)

    scrollWindowTo(1500) // a scrollbar drag: no wheel, key or pointer event on the page
    shown.value = false
    await nextTick()
    shown.value = true
    await nextTick()

    expect(scrollIntoView).toHaveBeenCalledTimes(1)
    wrapper.unmount()
    scrollIntoView.mockReset()
  })

  it('still scrolls back after the page shrank while the content was hidden', async () => {
    scrollIntoView.mockImplementation(() => scrollWindowTo(800))
    shown.value = true
    hash.value = '#faq-fees'
    const wrapper = mount(Page, { attachTo: document.body })
    await nextTick()

    shown.value = false
    await nextTick()
    scrollWindowTo(0) // the spinner makes the page short, the browser clamps the scroll
    shown.value = true
    await nextTick()

    expect(scrollIntoView).toHaveBeenCalledTimes(2)
    wrapper.unmount()
    scrollIntoView.mockReset()
  })

  it('scrolls without animation, as the page scrolls smoothly', async () => {
    shown.value = true
    hash.value = '#faq-fees'
    const wrapper = mount(Page, { attachTo: document.body })
    await nextTick()
    expect(scrollIntoView).toHaveBeenCalledWith({ behavior: 'instant' })
    wrapper.unmount()
  })

  it('shows the current question again on request, also after the reader moved on', async () => {
    shown.value = true
    hash.value = '#faq-fees'
    const wrapper = mount(Page, { attachTo: document.body })
    await nextTick()
    window.dispatchEvent(new Event('pointerdown'))
    details('faq-fees').open = false

    page.showCurrent?.()
    expect(details('faq-fees').open).toBe(true)
    expect(scrollIntoView).toHaveBeenCalledTimes(2)

    // and it counts as a fresh visit: a re-render brings the reader back to it
    shown.value = false
    await nextTick()
    shown.value = true
    await nextTick()
    expect(scrollIntoView).toHaveBeenCalledTimes(3)
    wrapper.unmount()
  })

  it('stops listening to the reader when the page is gone', async () => {
    const remove = vi.spyOn(window, 'removeEventListener')
    const wrapper = mount(Page, { attachTo: document.body })
    wrapper.unmount()
    expect(remove.mock.calls.map(([type]) => type).sort()).toEqual(
      ['keydown', 'pointerdown', 'scroll', 'touchmove', 'wheel'].sort()
    )
    remove.mockRestore()
  })

  it('handles a hash again after the page left it', async () => {
    shown.value = true
    hash.value = '#faq-fees'
    const wrapper = mount(Page, { attachTo: document.body })
    await nextTick()
    hash.value = ''
    await nextTick()
    details('faq-fees').open = false
    hash.value = '#faq-fees'
    await nextTick()

    expect(scrollIntoView).toHaveBeenCalledTimes(2)
    expect(details('faq-fees').open).toBe(true)
    wrapper.unmount()
  })
})
