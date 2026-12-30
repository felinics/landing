<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { useSeoMeta } from '@unhead/vue'
import { useI18n } from 'vue-i18n'
import { ArrowRight, ArrowUpRight } from 'lucide-vue-next'
import type { LocationQueryRaw } from 'vue-router'
import MemohMascot from '../components/MemohMascot.vue'
import {
  changelogItemKinds,
  getChangelogDays,
  getChangelogMonths,
  getChangelogTags,
  getChangelogUi,
  getChangelogYears,
  isChangelogTagId,
} from '../lib/changelog'
import type { ChangelogDay, ChangelogItemKind } from '../lib/changelog'

const { locale } = useI18n()
const route = useRoute()

const ui = computed(() => getChangelogUi(locale.value))
const tags = computed(() => getChangelogTags(locale.value))
const days = computed(() => getChangelogDays(locale.value))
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

// The area filter narrows a day to its matching cards and items; the time
// filter drops whole days.
const visibleDays = computed<ChangelogDay[]>(() => {
  const result: ChangelogDay[] = []
  for (const day of days.value) {
    if (activeYear.value && Number(day.date.slice(0, 4)) !== activeYear.value) continue
    if (activeMonth.value && Number(day.date.slice(5, 7)) !== activeMonth.value) continue
    let cards = day.cards
    let items = day.items
    if (activeTag.value) {
      cards = cards.filter((card) => card.tags.includes(activeTag.value!))
      items = items.filter((item) => item.tags.includes(activeTag.value!))
      if (!cards.length && !items.length) continue
    }
    result.push({ ...day, cards, items })
  }
  return result
})

// A day's update count: its items, plus announcement cards that say something
// of their own (a summary). Version-marker cards are context, not updates.
const updateCount = (day: ChangelogDay) =>
  day.items.length + day.cards.filter((card) => card.summary).length

const totalUpdates = computed(() => visibleDays.value.reduce((sum, day) => sum + updateCount(day), 0))

const latestDate = computed(() => visibleDays.value[0]?.date ?? days.value[0]?.date ?? '')

// Group days by month, newest first (days are already sorted desc).
type MonthGroup = { key: string; year: number; month: number; days: ChangelogDay[]; updates: number }

const monthGroups = computed<MonthGroup[]>(() => {
  const groups: MonthGroup[] = []
  for (const day of visibleDays.value) {
    const key = day.date.slice(0, 7)
    let group = groups[groups.length - 1]
    if (!group || group.key !== key) {
      group = { key, year: Number(key.slice(0, 4)), month: Number(key.slice(5, 7)), days: [], updates: 0 }
      groups.push(group)
    }
    group.days.push(day)
    group.updates += updateCount(day)
  }
  return groups
})

const itemsOfKind = (day: ChangelogDay, kind: ChangelogItemKind) =>
  day.items.filter((item) => item.kind === kind)

const kindLabel = (kind: ChangelogItemKind) =>
  ui.value(kind === 'new' ? 'kindNew' : kind === 'improved' ? 'kindImproved' : 'kindFixed')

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

const formatDay = (iso: string) =>
  new Intl.DateTimeFormat(dateLocale.value, { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(
    new Date(`${iso}T00:00:00Z`),
  )

const formatMonthGroup = (group: MonthGroup) =>
  new Intl.DateTimeFormat(dateLocale.value, { year: 'numeric', month: 'short', timeZone: 'UTC' }).format(
    new Date(Date.UTC(group.year, group.month - 1, 1)),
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
  <main class="w-full max-w-[1060px] min-h-[calc(100vh-3.5rem)] mx-auto px-4 md:px-8 pt-[112px] md:pt-[148px] pb-[120px] relative z-10">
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

    <!-- Updated <latest> · N updates -->
    <p v-if="visibleDays.length" class="mt-8 border-b border-border pb-4 text-sm text-muted-foreground">
      {{ ui('updated') }} {{ formatDate(latestDate) }}
      <span aria-hidden="true" class="mx-1.5 text-border">·</span>
      <span class="tabular-nums">{{ totalUpdates }}</span> {{ ui('updatesSuffix') }}
    </p>

    <!-- Month groups: left rail month + count, right the month's days -->
    <section
      v-for="group in monthGroups"
      :key="group.key"
      class="grid gap-y-6 border-b border-border py-10 md:grid-cols-[200px_1fr] md:gap-x-8"
    >
      <div class="md:sticky md:top-24 md:self-start">
        <h2 class="text-lg font-semibold tracking-tight text-foreground">{{ formatMonthGroup(group) }}</h2>
        <p class="mt-1 text-sm text-muted-foreground"><span class="tabular-nums">{{ group.updates }}</span> {{ ui('updatesSuffix') }}</p>
      </div>

      <div class="flex flex-col gap-12">
        <article
          v-for="day in group.days"
          :id="`d-${day.date}`"
          :key="day.date"
          class="grid gap-y-2 scroll-mt-28 md:grid-cols-[90px_1fr] md:gap-x-6"
        >
          <time
            :datetime="day.date"
            class="text-sm font-medium tabular-nums text-muted-foreground md:pt-0.5"
          >
            <a :href="`#d-${day.date}`" class="hover:text-foreground">{{ formatDay(day.date) }}</a>
          </time>

          <div class="flex flex-col gap-5">
            <!-- Announcement cards: releases tagged, launches announced, posts published this day -->
            <div v-for="card in day.cards" :id="card.id" :key="card.id" class="scroll-mt-28">
              <h3 class="text-lg md:text-xl font-semibold tracking-tight text-foreground leading-snug">
                <a :href="`#${card.id}`" class="hover:underline underline-offset-4 decoration-border">{{ card.title }}</a>
              </h3>
              <p v-if="card.summary" class="mt-2 max-w-[640px] text-[15px] text-muted-foreground leading-relaxed">
                {{ card.summary }}
              </p>
              <div v-if="card.releaseUrl || card.blog" class="mt-2 flex flex-wrap items-center gap-4 text-sm">
                <RouterLink
                  v-if="card.blog"
                  :to="card.blog"
                  class="inline-flex items-center gap-1 font-medium text-foreground hover:underline underline-offset-4 decoration-border"
                >
                  {{ ui('readPost') }}
                  <ArrowRight class="h-3.5 w-3.5" />
                </RouterLink>
                <a
                  v-if="card.releaseUrl"
                  :href="card.releaseUrl"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground hover:underline underline-offset-4 decoration-border"
                >
                  {{ ui('release') }} · {{ card.version }}
                  <ArrowUpRight class="h-3.5 w-3.5" />
                </a>
              </div>
            </div>

            <!-- The day's changes, grouped New / Improved / Fixed -->
            <div v-if="day.items.length" class="flex flex-col gap-4">
              <div v-for="kind in changelogItemKinds.filter((k) => itemsOfKind(day, k).length)" :key="kind">
                <h4 class="text-[13px] font-semibold uppercase tracking-wide text-foreground/60">{{ kindLabel(kind) }}</h4>
                <ul class="mt-2 flex max-w-[640px] flex-col gap-1.5">
                  <li
                    v-for="(item, index) in itemsOfKind(day, kind)"
                    :key="index"
                    class="relative pl-4 text-sm md:text-[15px] text-muted-foreground leading-relaxed before:absolute before:left-0 before:top-[0.65em] before:h-1 before:w-1 before:rounded-full before:bg-foreground/40"
                  >
                    {{ item.text }}
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </article>
      </div>
    </section>

    <!-- Empty state for a filter combination with no entries (e.g. a reserved year) -->
    <p v-if="!visibleDays.length" class="border-t border-border py-16 text-center text-sm text-muted-foreground">
      {{ ui('emptyFilter') }}
    </p>

    <footer class="mt-6 pt-10 text-sm text-muted-foreground">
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
