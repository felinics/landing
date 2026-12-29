<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { useSeoMeta } from '@unhead/vue'
import { useI18n } from 'vue-i18n'
import { ArrowRight, ArrowUpRight } from 'lucide-vue-next'
import type { LocationQueryRaw } from 'vue-router'
import MemohMascot from '../components/MemohMascot.vue'
import {
  getChangelogEntries,
  getChangelogMonths,
  getChangelogTags,
  getChangelogUi,
  getChangelogYears,
  isChangelogTagId,
} from '../lib/changelog'

const { locale } = useI18n()
const route = useRoute()

const ui = computed(() => getChangelogUi(locale.value))
const tags = computed(() => getChangelogTags(locale.value))
const entries = computed(() => getChangelogEntries(locale.value))
const years = getChangelogYears()

// Filters live in the query string (?tag=channels&year=2026&month=3) so every
// filtered view is linkable.
const activeTag = computed(() => {
  const raw = route.query.tag
  return isChangelogTagId(raw) ? raw : null
})

const activeYear = computed(() => {
  const raw = Number(route.query.year)
  return years.includes(raw) ? raw : null
})

const monthsOfYear = computed(() => (activeYear.value ? getChangelogMonths(activeYear.value) : []))

const activeMonth = computed(() => {
  if (!activeYear.value) return null
  const raw = Number(route.query.month)
  return monthsOfYear.value.includes(raw) ? raw : null
})

const visibleEntries = computed(() =>
  entries.value.filter((entry) => {
    if (activeTag.value && !entry.tags.some((t) => t.id === activeTag.value)) return false
    if (activeYear.value && Number(entry.date.slice(0, 4)) !== activeYear.value) return false
    if (activeMonth.value && Number(entry.date.slice(5, 7)) !== activeMonth.value) return false
    return true
  }),
)

// Chip links change one filter and keep the others; picking a year drops the month.
const filterQuery = (patch: { tag?: string | null; year?: number | null; month?: number | null }): LocationQueryRaw => {
  const tag = patch.tag === undefined ? activeTag.value : patch.tag
  const year = patch.year === undefined ? activeYear.value : patch.year
  const month = patch.month === undefined ? (patch.year === undefined ? activeMonth.value : null) : patch.month
  return {
    ...(tag ? { tag } : {}),
    ...(year ? { year: String(year) } : {}),
    ...(year && month ? { month: String(month) } : {}),
  }
}

const dateLocale = computed(() => (locale.value === 'zh' ? 'zh-CN' : locale.value === 'ja' ? 'ja-JP' : 'en-US'))

const formatDate = (iso: string) =>
  new Intl.DateTimeFormat(dateLocale.value, { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' }).format(
    new Date(`${iso}T00:00:00Z`),
  )

const formatMonth = (month: number) =>
  new Intl.DateTimeFormat(dateLocale.value, { month: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(2026, month - 1, 1)))

const chipClass = (active: boolean) => [
  'inline-flex h-8 items-center rounded-full border px-3.5 text-sm whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
  active
    ? 'border-foreground bg-foreground text-background'
    : 'border-border text-muted-foreground hover:bg-accent hover:text-foreground',
]

useSeoMeta({
  title: () => ui.value('seoTitle'),
  description: () => ui.value('seoDescription'),
  ogTitle: () => ui.value('seoTitle'),
  ogDescription: () => ui.value('seoDescription'),
  ogUrl: 'https://memoh.ai/changelog',
})
</script>

<template>
  <main class="w-full max-w-[860px] min-h-[calc(100vh-3.5rem)] mx-auto px-4 md:px-8 pt-[112px] md:pt-[148px] pb-[120px] relative z-10">
    <header class="flex flex-col-reverse gap-8 md:flex-row md:items-center md:justify-between">
      <div class="flex flex-col gap-5">
        <h1 class="text-4xl md:text-6xl font-semibold tracking-tight text-foreground leading-[1.05]">
          {{ ui('title') }}
        </h1>
        <p class="max-w-[560px] text-base md:text-lg text-muted-foreground leading-relaxed">
          {{ ui('subtitle') }}
        </p>
      </div>
      <MemohMascot class="w-[120px] shrink-0 md:mr-6 md:w-[200px]" />
    </header>

    <!-- Area filter, linkable via ?tag= -->
    <nav :aria-label="ui('categoriesLabel')" class="no-scrollbar -mx-4 mt-10 flex gap-2 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0">
      <RouterLink :to="{ path: '/changelog', query: filterQuery({ tag: null }) }" :class="chipClass(activeTag === null)">
        {{ ui('allCategories') }}
      </RouterLink>
      <RouterLink
        v-for="tag in tags"
        :key="tag.id"
        :to="{ path: '/changelog', query: filterQuery({ tag: tag.id }) }"
        :class="chipClass(activeTag === tag.id)"
      >
        {{ tag.label }}
      </RouterLink>
    </nav>

    <!-- Time filter: years, then the chosen year's months -->
    <nav :aria-label="ui('timeLabel')" class="no-scrollbar -mx-4 mt-3 flex items-center gap-2 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0">
      <RouterLink :to="{ path: '/changelog', query: filterQuery({ year: null }) }" :class="chipClass(activeYear === null)">
        {{ ui('allTime') }}
      </RouterLink>
      <RouterLink
        v-for="year in years"
        :key="year"
        :to="{ path: '/changelog', query: filterQuery({ year }) }"
        :class="chipClass(activeYear === year)"
      >
        {{ year }}
      </RouterLink>
      <template v-if="activeYear && monthsOfYear.length">
        <span aria-hidden="true" class="mx-1 h-5 w-px shrink-0 bg-border" />
        <RouterLink
          v-for="month in monthsOfYear"
          :key="month"
          :to="{ path: '/changelog', query: filterQuery({ month: activeMonth === month ? null : month }) }"
          :class="chipClass(activeMonth === month)"
        >
          {{ formatMonth(month) }}
        </RouterLink>
      </template>
    </nav>

    <div class="mt-12 flex flex-col">
      <article
        v-for="entry in visibleEntries"
        :id="entry.id"
        :key="entry.id"
        class="group relative border-t border-border py-10 first:border-t-0 first:pt-0 scroll-mt-28"
      >
        <!-- Date + area tags -->
        <div class="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-muted-foreground">
          <time :datetime="entry.date" class="font-medium tabular-nums text-foreground/70">{{ formatDate(entry.date) }}</time>
          <span aria-hidden="true" class="text-border">·</span>
          <span class="flex flex-wrap gap-1.5">
            <RouterLink
              v-for="tag in entry.tags"
              :key="tag.id"
              :to="{ path: '/changelog', query: filterQuery({ tag: tag.id }) }"
              class="inline-flex items-center rounded-full border border-border px-2.5 py-0.5 text-xs text-muted-foreground hover:bg-accent hover:text-foreground"
            >
              {{ tag.label }}
            </RouterLink>
          </span>
        </div>

        <h2 class="mt-3 text-xl md:text-2xl font-semibold tracking-tight text-foreground leading-snug">
          <a :href="`#${entry.id}`" class="hover:underline underline-offset-4 decoration-border">{{ entry.title }}</a>
        </h2>

        <p class="mt-3 max-w-[640px] text-[15px] md:text-base text-muted-foreground leading-relaxed">
          {{ entry.summary }}
        </p>

        <ul v-if="entry.highlights.length" class="mt-4 flex max-w-[640px] flex-col gap-2">
          <li
            v-for="(highlight, index) in entry.highlights"
            :key="index"
            class="relative pl-4 text-sm md:text-[15px] text-muted-foreground leading-relaxed before:absolute before:left-0 before:top-[0.65em] before:h-1 before:w-1 before:rounded-full before:bg-foreground/40"
          >
            {{ highlight }}
          </li>
        </ul>

        <div v-if="entry.releaseUrl || entry.blog" class="mt-4 flex flex-wrap items-center gap-4 text-sm">
          <RouterLink
            v-if="entry.blog"
            :to="entry.blog"
            class="inline-flex items-center gap-1 font-medium text-foreground hover:underline underline-offset-4 decoration-border"
          >
            {{ ui('readPost') }}
            <ArrowRight class="h-3.5 w-3.5" />
          </RouterLink>
          <a
            v-if="entry.releaseUrl"
            :href="entry.releaseUrl"
            target="_blank"
            rel="noopener noreferrer"
            class="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground hover:underline underline-offset-4 decoration-border"
          >
            {{ ui('release') }} · {{ entry.version }}
            <ArrowUpRight class="h-3.5 w-3.5" />
          </a>
        </div>
      </article>

      <!-- Empty state for a filter combination with no entries (e.g. a reserved year) -->
      <p v-if="!visibleEntries.length" class="border-t border-border py-16 text-center text-sm text-muted-foreground">
        {{ ui('emptyFilter') }}
      </p>
    </div>

    <footer class="mt-6 border-t border-border pt-10 text-sm text-muted-foreground">
      {{ ui('followOnGitHub') }}
      <a
        href="https://github.com/felinics/Memoh/releases"
        target="_blank"
        rel="noopener noreferrer"
        class="ml-1 inline-flex items-center gap-1 font-medium text-foreground hover:underline underline-offset-4 decoration-border"
      >
        {{ ui('viewReleases') }}
        <ArrowUpRight class="h-3.5 w-3.5" />
      </a>
    </footer>
  </main>
</template>
