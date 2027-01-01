<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { useSeoMeta } from '@unhead/vue'
import { useI18n } from 'vue-i18n'
import { ArrowRight, ArrowUpRight } from 'lucide-vue-next'
import type { LocationQueryRaw } from 'vue-router'
import ResourcePage from '../components/resources/ResourcePage.vue'
import {
  changelogItemKinds,
  getChangelogMonths,
  getChangelogReleases,
  getChangelogTags,
  getChangelogUi,
  getChangelogYears,
  isChangelogTagId,
} from '../lib/changelog'
import type { ChangelogItem, ChangelogItemKind, ChangelogRelease } from '../lib/changelog'

const { locale } = useI18n()
const route = useRoute()

const ui = computed(() => getChangelogUi(locale.value))
const tags = computed(() => getChangelogTags(locale.value))
const releases = computed(() => getChangelogReleases(locale.value))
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

// The area filter narrows a release to its matching items; a summary-only
// release matches on its own tags. Time filters apply to whole releases.
type VisibleRelease = ChangelogRelease & { visibleItems: ChangelogItem[] }

const visibleReleases = computed<VisibleRelease[]>(() => {
  const result: VisibleRelease[] = []
  for (const release of releases.value) {
    if (activeYear.value && Number(release.date.slice(0, 4)) !== activeYear.value) continue
    if (activeMonth.value && Number(release.date.slice(5, 7)) !== activeMonth.value) continue
    let visibleItems = release.items
    if (activeTag.value) {
      visibleItems = release.items.filter((item) => item.tags.includes(activeTag.value!))
      if (!visibleItems.length && !release.tags.includes(activeTag.value)) continue
    }
    result.push({ ...release, visibleItems })
  }
  return result
})

const updateCount = (release: VisibleRelease) => release.visibleItems.length || 1

const totalUpdates = computed(() => visibleReleases.value.reduce((sum, release) => sum + updateCount(release), 0))

const latestDate = computed(() => visibleReleases.value[0]?.date ?? releases.value[0]?.date ?? '')

// Group by month, newest first (releases are already sorted by date desc).
type MonthGroup = { key: string; year: number; month: number; releases: VisibleRelease[]; updates: number }

const monthGroups = computed<MonthGroup[]>(() => {
  const groups: MonthGroup[] = []
  for (const release of visibleReleases.value) {
    const key = release.date.slice(0, 7)
    let group = groups[groups.length - 1]
    if (!group || group.key !== key) {
      group = { key, year: Number(key.slice(0, 4)), month: Number(key.slice(5, 7)), releases: [], updates: 0 }
      groups.push(group)
    }
    group.releases.push(release)
    group.updates += updateCount(release)
  }
  return groups
})

const itemsOfKind = (release: VisibleRelease, kind: ChangelogItemKind) =>
  release.visibleItems.filter((item) => item.kind === kind)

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

const chipClass = (active: boolean) => ['chip', { 'chip-active': active }]

useSeoMeta({
  title: () => ui.value('seoTitle'),
  description: () => ui.value('seoDescription'),
  ogTitle: () => ui.value('seoTitle'),
  ogDescription: () => ui.value('seoDescription'),
  ogUrl: 'https://memoh.ai/changelog',
})
</script>

<template>
  <ResourcePage :title="ui('title')" :description="ui('subtitle')">
    <!-- Area filter, linkable via ?tag= -->
    <nav :aria-label="ui('categoriesLabel')" class="chip-row mt-8.5">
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
    <nav :aria-label="ui('timeLabel')" class="chip-row">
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
    <p v-if="visibleReleases.length" class="mt-8 border-b border-border pb-4 text-sm text-muted-foreground">
      {{ ui('updated') }} {{ formatDate(latestDate) }}
      <span aria-hidden="true" class="mx-1.5 text-border">·</span>
      <span class="tabular-nums">{{ totalUpdates }}</span> {{ ui('updatesSuffix') }}
    </p>

    <!-- Month groups: left rail month + count, right the month's releases -->
    <section
      v-for="group in monthGroups"
      :key="group.key"
      class="month grid gap-y-6 md:grid-cols-[152px_1fr] md:gap-x-8"
    >
      <div class="month-label relative md:sticky md:top-24 md:self-start">
        <h2 class="text-lg font-semibold tracking-tight text-foreground">{{ formatMonthGroup(group) }}</h2>
        <p class="mt-1 text-sm text-muted-foreground"><span class="tabular-nums">{{ group.updates }}</span> {{ ui('updatesSuffix') }}</p>
      </div>

      <div class="days flex flex-col gap-12">
        <article
          v-for="release in group.releases"
          :id="release.id"
          :key="release.id"
          class="grid gap-y-2 scroll-mt-28 md:grid-cols-[90px_1fr] md:gap-x-6"
        >
          <time
            :datetime="release.date"
            class="text-sm font-medium tabular-nums text-muted-foreground md:pt-1"
          >
            {{ formatDay(release.date) }}
          </time>

          <div>
            <h3 class="text-lg md:text-xl font-semibold tracking-tight text-foreground leading-snug">
              <a :href="`#${release.id}`" class="hover:underline underline-offset-4 decoration-border">{{ release.title }}</a>
            </h3>

            <p v-if="release.summary" class="mt-2 max-w-[640px] text-[15px] text-muted-foreground leading-relaxed">
              {{ release.summary }}
            </p>

            <template v-for="kind in changelogItemKinds" :key="kind">
              <div v-if="itemsOfKind(release, kind).length" class="mt-4">
                <h4 class="text-[13px] font-semibold uppercase tracking-wide text-foreground/60">{{ kindLabel(kind) }}</h4>
                <ul class="mt-2 flex max-w-[640px] flex-col gap-1.5">
                  <li
                    v-for="(item, index) in itemsOfKind(release, kind)"
                    :key="index"
                    class="relative pl-4 text-sm md:text-[15px] text-muted-foreground leading-relaxed before:absolute before:left-0 before:top-[0.65em] before:h-1 before:w-1 before:rounded-full before:bg-foreground/40"
                  >
                    {{ item.text }}
                  </li>
                </ul>
              </div>
            </template>

            <div v-if="release.releaseUrl || release.blog" class="mt-4 flex flex-wrap items-center gap-4 text-sm">
              <RouterLink
                v-if="release.blog"
                :to="release.blog"
                class="inline-flex items-center gap-1 font-medium text-foreground hover:underline underline-offset-4 decoration-border"
              >
                {{ ui('readPost') }}
                <ArrowRight class="h-3.5 w-3.5" />
              </RouterLink>
              <a
                v-if="release.releaseUrl"
                :href="release.releaseUrl"
                target="_blank"
                rel="noopener noreferrer"
                class="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground hover:underline underline-offset-4 decoration-border"
              >
                {{ ui('release') }} · {{ release.version }}
                <ArrowUpRight class="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        </article>
      </div>
    </section>

    <!-- Empty state for a filter combination with no entries (e.g. a reserved year) -->
    <p v-if="!visibleReleases.length" class="surface mt-8 px-6 py-16 text-center text-sm text-muted-foreground">
      {{ ui('emptyFilter') }}
    </p>
  </ResourcePage>
</template>

<style scoped>
/* Headings use the same weight as the other resource pages. */
:is(h2, h3) {
  font-weight: 500;
}

/* Timelines. Each label sits --rail to the right of its line; the dots are
   centred on the label's first text line. */
.month,
.days {
  --rail: 20px;
  --line: color-mix(in srgb, var(--foreground) 16%, transparent);
  position: relative;
  padding-left: var(--rail);
}
.month {
  padding-block: 40px;
}
.month::before,
.days::before {
  content: '';
  position: absolute;
  left: 4px;
  width: 1px;
  background: var(--line);
}
/* The month line joins up across sections, from the first dot to the last entry. */
.month::before {
  top: 0;
  bottom: 0;
}
.month:first-of-type::before {
  top: 54px;
}
.month:last-of-type::before {
  bottom: 40px;
}
/* The day line covers its own month only, which leaves a gap between months. */
.days::before {
  top: 10px;
  bottom: 0;
}
.days > article {
  position: relative;
}
.month-label::before,
.days > article::before {
  content: '';
  position: absolute;
  border-radius: 50%;
  /* The ring cuts the line around the dot. */
  box-shadow: 0 0 0 4px var(--background);
}
.month-label::before {
  top: 9.5px;
  left: calc(var(--rail) * -1);
  width: 9px;
  height: 9px;
  background: var(--foreground);
}
.days > article::before {
  top: 6.5px;
  left: calc(var(--rail) * -1 + 1px);
  width: 7px;
  height: 7px;
  background: color-mix(in srgb, var(--foreground) 45%, var(--background));
}
@media (min-width: 768px) {
  .month,
  .days {
    --rail: 28px;
  }
  .days::before {
    top: 14px;
  }
  .days > article::before {
    top: 10.5px;
  }
}
</style>
