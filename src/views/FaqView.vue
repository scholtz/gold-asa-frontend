<script setup lang="ts">
import Layout from '@/layouts/AuthLayout.vue'
import UiIcon from '@/components/ui/UiIcon.vue'
import { RouterLink } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { faqSections } from './faqItems'

const { t, te, locale } = useI18n()

/** a text missing in the current language falls back to English; tell assistive technology so */
const lang = (key: string) => (te(key, locale.value) ? undefined : 'en')

/** the answer of a question; a line break in the text starts a new paragraph */
const paragraphs = (id: string) => t(`faq.items.${id}.a`).split('\n')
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
      <div class="container faq">
        <section
          v-for="section in faqSections"
          :key="section.id"
          class="faq__section"
          :aria-labelledby="`faq-section-${section.id}`"
        >
          <h2 :id="`faq-section-${section.id}`" :lang="lang(`faq.sections.${section.id}`)">
            {{ t(`faq.sections.${section.id}`) }}
          </h2>
          <details
            v-for="item in section.items"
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
              <p
                v-for="link in item.links?.filter((l) => l.email)"
                :key="link.label"
                class="faq__contact"
              >
                <span :lang="lang(`faq.links.${link.label}`)">{{
                  t(`faq.links.${link.label}`)
                }}</span>
                {{ ' ' }}
                <a :href="`mailto:${link.email}`">{{ link.email }}</a>
              </p>
              <p v-if="item.links?.some((l) => !l.email)" class="faq__links">
                <span class="faq__links-label" :lang="lang('faq.readMore')">{{
                  t('faq.readMore')
                }}</span>
                <template v-for="link in item.links" :key="link.label">
                  <RouterLink v-if="link.to" :to="link.to" :lang="lang(`faq.links.${link.label}`)">
                    {{ t(`faq.links.${link.label}`) }}
                  </RouterLink>
                  <a
                    v-else-if="link.href"
                    :href="link.href"
                    target="_blank"
                    rel="noopener"
                    :lang="lang(`faq.links.${link.label}`)"
                  >
                    {{ t(`faq.links.${link.label}`) }}
                  </a>
                </template>
              </p>
            </div>
          </details>
        </section>

        <p class="faq__more">
          <span :lang="lang('faq.notFound')">{{ t('faq.notFound') }}</span>
          {{ ' ' }}
          <RouterLink to="/contact-us" :lang="lang('faq.askUs')">{{ t('faq.askUs') }}</RouterLink>
        </p>
      </div>
    </section>
  </Layout>
</template>

<style scoped>
.faq {
  max-width: 820px;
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
.faq__contact span {
  font-weight: 600;
  color: var(--ink);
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
