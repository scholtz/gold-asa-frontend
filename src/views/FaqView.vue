<script setup lang="ts">
import Layout from '@/layouts/AuthLayout.vue'
import UiIcon from '@/components/ui/UiIcon.vue'
import { ref } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { faqSections } from './faqItems'
import { useLinkedQuestion } from './useLinkedQuestion'

const { t, te, locale } = useI18n()

/** a text missing in the current language falls back to English; tell assistive technology so */
const lang = (key: string) => (te(key, locale.value) ? undefined : 'en')
const route = useRoute()
const router = useRouter()

/** the answer of a question; a line break in the text starts a new paragraph */
const paragraphs = (id: string) => t(`faq.items.${id}.a`).split('\n')

/** the questions; the layout may render them later (e.g. while a logged-in account loads) */
const content = ref<HTMLElement | null>(null)
const { showCurrent } = useLinkedQuestion(content, () => route.hash)

/**
 * A section link navigates to the section's hash (useLinkedQuestion scrolls to it). It is a plain
 * link rather than a RouterLink, which would mark every section as the current page. A click
 * that opens a new tab or window is left to the browser.
 */
const onSectionLink = (event: MouseEvent, id: string) => {
  if (event.defaultPrevented || event.button !== 0) return
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  // the hash already in the URL is not a navigation, so scroll here
  if (route.hash === `#${id}`) showCurrent()
  else router.push({ query: route.query, hash: `#${id}` })
}
</script>

<template>
  <Layout :hideTopMenu="false">
    <header class="page-hero">
      <div class="container">
        <p class="eyebrow" :lang="lang('faq.eyebrow')">{{ t('faq.eyebrow') }}</p>
        <h1 :lang="lang('faq.title')">{{ t('faq.title') }}</h1>
        <p :lang="lang('faq.intro')">{{ t('faq.intro') }}</p>
      </div>
    </header>

    <section class="section">
      <div ref="content" class="container faq">
        <nav
          class="faq__toc"
          :aria-label="t('faq.sectionsLabel')"
          :lang="lang('faq.sectionsLabel')"
        >
          <a
            v-for="section in faqSections"
            :key="section.id"
            :href="`#faq-section-${section.id}`"
            :lang="lang(`faq.sections.${section.id}`)"
            @click="onSectionLink($event, `faq-section-${section.id}`)"
          >
            {{ t(`faq.sections.${section.id}`) }}
          </a>
        </nav>

        <section
          v-for="section in faqSections"
          :id="`faq-section-${section.id}`"
          :key="section.id"
          class="faq__section"
          :aria-labelledby="`faq-section-${section.id}-title`"
        >
          <h2 :id="`faq-section-${section.id}-title`" :lang="lang(`faq.sections.${section.id}`)">
            {{ t(`faq.sections.${section.id}`) }}
          </h2>
          <details
            v-for="item in section.items"
            :id="`faq-${item.id}`"
            :key="item.id"
            class="faq__item"
            :data-testid="`faq-${item.id}`"
          >
            <summary>
              <span :lang="lang(`faq.items.${item.id}.q`)">{{ t(`faq.items.${item.id}.q`) }}</span>
              <UiIcon name="chevron-down" class="faq__chevron" />
            </summary>
            <div class="faq__answer" :lang="lang(`faq.items.${item.id}.a`)">
              <p v-for="(paragraph, index) in paragraphs(item.id)" :key="index">
                {{ paragraph }}
              </p>
              <p v-if="item.links?.length" class="faq__links" :lang="lang('faq.readMore')">
                <span class="faq__links-label">{{ t('faq.readMore') }}</span>
                <template v-for="link in item.links" :key="link.label">
                  <RouterLink v-if="link.to" :to="link.to">{{
                    t(`faq.links.${link.label}`)
                  }}</RouterLink>
                  <span v-else-if="link.email">
                    {{ t(`faq.links.${link.label}`) }}
                    <a :href="`mailto:${link.email}`">{{ link.email }}</a>
                  </span>
                  <a v-else :href="link.href" target="_blank" rel="noopener">{{
                    t(`faq.links.${link.label}`)
                  }}</a>
                </template>
              </p>
            </div>
          </details>
        </section>

        <p class="faq__more" :lang="lang('faq.notFound')">
          {{ t('faq.notFound') }}
          <RouterLink to="/contact-us">{{ t('faq.askUs') }}</RouterLink>
        </p>
      </div>
    </section>
  </Layout>
</template>

<style scoped>
.faq {
  max-width: 820px;
}
.faq__toc {
  display: flex;
  flex-wrap: wrap;
  gap: 0.6rem;
  margin-bottom: 2.5rem;
}
.faq__toc a {
  padding: 0.4rem 0.9rem;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: var(--surface);
  color: var(--ink);
  font-size: 0.9rem;
  font-weight: 600;
  text-decoration: none;
}
.faq__toc a:hover {
  border-color: var(--gold-500);
  color: var(--gold-700);
}
.faq__section {
  scroll-margin-top: calc(var(--header-height) + 1rem);
}
.faq__section + .faq__section {
  margin-top: 2.5rem;
}
.faq__section h2 {
  margin: 0 0 1rem;
}
.faq__item {
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
  scroll-margin-top: calc(var(--header-height) + 1rem);
}
.faq__item + .faq__item {
  margin-top: 0.75rem;
}
.faq__item[open] {
  border-color: var(--gold-500);
}
.faq__item summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 1rem 1.25rem;
  font-weight: 600;
  color: var(--ink);
  cursor: pointer;
  list-style: none;
}
.faq__item summary::-webkit-details-marker {
  display: none;
}
.faq__item summary:focus-visible {
  outline: 2px solid var(--gold-500);
  outline-offset: 2px;
  border-radius: var(--radius-lg);
}
.faq__chevron {
  flex-shrink: 0;
  color: var(--gold-700);
  transition: transform 0.15s ease;
}
.faq__item[open] .faq__chevron {
  transform: rotate(180deg);
}
.faq__answer {
  padding: 0 1.25rem 1.25rem;
  color: var(--ink-soft);
  line-height: 1.7;
}
.faq__answer p {
  margin: 0;
}
.faq__answer p + p {
  margin-top: 0.75rem;
}
.faq__answer .faq__links {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem 1rem;
  margin-top: 0.9rem;
  font-size: 0.92rem;
}
.faq__links-label {
  font-weight: 600;
  color: var(--ink);
}
.faq__more {
  margin: 3rem 0 0;
  text-align: center;
  color: var(--ink-soft);
}
</style>
