<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { useSeoMeta } from '@unhead/vue'
import { useI18n } from 'vue-i18n'
import { ArrowRight } from 'lucide-vue-next'
import GuideCover from '../components/GuideCover.vue'
import EmptyState from '../components/resources/EmptyState.vue'
import ResourcePage from '../components/resources/ResourcePage.vue'
import { getGuideCategories, getGuides, getGuidesUi, isGuideCategoryId } from '../lib/guides'

const { locale } = useI18n()
const route = useRoute()

const ui = computed(() => getGuidesUi(locale.value))
const categories = computed(() => getGuideCategories(locale.value))
const guides = computed(() => getGuides(locale.value))

// Category filter lives in the query string (?category=engineering) so it is linkable.
const activeCategory = computed(() => {
  const raw = route.query.category
  return isGuideCategoryId(raw) ? raw : null
})

const visibleGuides = computed(() =>
  activeCategory.value ? guides.value.filter((g) => g.category === activeCategory.value) : guides.value,
)
const docsUrl = computed(() =>
  locale.value === 'zh' || locale.value === 'ja' ? `https://docs.memoh.ai/${locale.value}/` : 'https://docs.memoh.ai/',
)

useSeoMeta({
  title: () => ui.value('seoTitle'),
  description: () => ui.value('seoDescription'),
  ogTitle: () => ui.value('seoTitle'),
  ogDescription: () => ui.value('seoDescription'),
  ogUrl: 'https://memoh.ai/guides',
})
</script>

<template>
  <ResourcePage :title="ui('title')" :description="ui('subtitle')">
    <nav v-if="categories.length > 1" :aria-label="ui('categoriesLabel')" class="chip-row mt-8.5">
      <RouterLink :to="{ path: '/guides' }" class="chip" :class="{ 'chip-active': activeCategory === null }">
        {{ ui('allCategories') }}
      </RouterLink>
      <RouterLink
        v-for="category in categories"
        :key="category.id"
        :to="{ path: '/guides', query: { category: category.id } }"
        class="chip"
        :class="{ 'chip-active': activeCategory === category.id }"
      >
        {{ category.title }}
      </RouterLink>
    </nav>

    <section v-if="visibleGuides.length" class="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      <RouterLink v-for="guide in visibleGuides" :key="guide.slug" :to="`/guides/${guide.slug}`" class="surface flex flex-col overflow-hidden">
        <img v-if="guide.cover" :src="guide.cover" alt="" loading="lazy" class="aspect-[19/10] w-full object-cover" />
        <GuideCover v-else :title="guide.coverTitle" />
        <div class="flex flex-1 flex-col gap-2 p-6">
          <h2 class="text-lg font-medium leading-snug tracking-tight text-balance">{{ guide.title }}</h2>
          <p class="text-[15px] leading-relaxed text-pretty text-muted-foreground">{{ guide.summary }}</p>
          <p v-if="guide.author" class="mt-auto pt-3 text-sm text-muted-foreground">{{ guide.author }}</p>
        </div>
      </RouterLink>
    </section>

    <EmptyState
      v-else
      class="mt-12"
      :title="ui('emptyTitle')"
      :description="activeCategory && guides.length ? ui('emptyCategoryDesc') : ui('emptyDesc')"
    >
      <template v-if="!guides.length">
        <a :href="docsUrl" target="_blank" rel="noopener noreferrer" class="btn-pill btn-pill-primary inline-flex h-10 items-center gap-1.5 px-5 text-sm font-medium">
          {{ ui('readDocs') }}
          <ArrowRight class="h-4 w-4" />
        </a>
        <RouterLink to="/help" class="btn-pill btn-pill-secondary inline-flex h-10 items-center px-5 text-sm font-medium">{{ ui('visitHelp') }}</RouterLink>
      </template>
    </EmptyState>
  </ResourcePage>
</template>
