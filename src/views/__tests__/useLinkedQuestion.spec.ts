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
const Page = defineComponent({
  setup() {
    const content = ref<HTMLElement | null>(null)
    useLinkedQuestion(content, () => hash.value)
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

  beforeEach(() => {
    shown.value = false
    hash.value = ''
    scrollIntoView.mockClear()
    Element.prototype.scrollIntoView = scrollIntoView
  })
  afterEach(() => {
    document.body.innerHTML = ''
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

  it('ignores a hash that is not on the page or is outside the questions', async () => {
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
    wrapper.unmount()
  })
})
