<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { useSeoMeta } from '@unhead/vue'
import { useI18n } from 'vue-i18n'
import { ArrowLeft, ChevronDown } from 'lucide-vue-next'
import { getHelpArticle, getHelpCollection, getHelpCollections, getHelpUi } from '../lib/help'
import { helpIcons } from '../components/help/helpIcons'
import HelpContactCard from '../components/help/HelpContactCard.vue'
import EmptyState from '../components/resources/EmptyState.vue'

const route = useRoute()
const { locale } = useI18n()

const collectionId = computed(() => {
  const value = route.params.collectionId
  return typeof value === 'string' ? value : ''
})

const ui = computed(() => getHelpUi(locale.value))
const collection = computed(() => getHelpCollection(collectionId.value, locale.value))
const collections = computed(() => getHelpCollections(locale.value))

// Answers expand in place (accordion) instead of navigating to a page.
const expandedIds = ref<string[]>([])
const renderedById = ref<Record<string, string>>({})

const isExpanded = (articleId: string) => expandedIds.value.includes(articleId)

const renderAnswer = async (articleId: string) => {
  if (renderedById.value[articleId]) return
  const article = getHelpArticle(collectionId.value, articleId, locale.value)
  if (!article) return
  const { renderMarkdown } = await import('../lib/markdown')
  const html = await renderMarkdown(article.answer)
  renderedById.value = { ...renderedById.value, [articleId]: html }
}

const toggleArticle = (articleId: string) => {
  if (isExpanded(articleId)) {
    expandedIds.value = expandedIds.value.filter((id) => id !== articleId)
    return
  }
  expandedIds.value = [...expandedIds.value, articleId]
  void renderAnswer(articleId)
  // Keep the address shareable without a navigation that would move the page.
  history.replaceState(history.state, '', `#${articleId}`)
}

const scrollToItem = (articleId: string) =>
  document.getElementById(`help-item-${articleId}`)?.scrollIntoView({ block: 'start' })

// Deep links: /help/:collectionId#article-id — used by search results and the
// redirect that keeps old /help/:collectionId/:articleId URLs working.
const expandFromHash = async () => {
  const id = route.hash.slice(1)
  if (!id || !collection.value?.articles.some((candidate) => candidate.id === id)) return
  if (!isExpanded(id)) toggleArticle(id)
  await nextTick()
  scrollToItem(id)
}

onMounted(expandFromHash)
watch(() => route.hash, expandFromHash)

watch(collectionId, () => {
  expandedIds.value = []
  renderedById.value = {}
  void expandFromHash()
})

// Rendered markdown is locale-specific — re-render open answers on switch.
watch(locale, () => {
  renderedById.value = {}
  for (const id of expandedIds.value) void renderAnswer(id)
})

useSeoMeta({
  title: () =>
    collection.value ? `${collection.value.title} | ${ui.value('seoTitle')}` : ui.value('notFoundTitle'),
  description: () => collection.value?.description ?? ui.value('seoDescription'),
  robots: () => (collection.value ? undefined : 'noindex, follow'),
})
</script>

<template>
  <main class="page">
    <div v-if="collection" class="grid gap-x-16 gap-y-10 lg:grid-cols-[220px_minmax(0,1fr)]">
      <aside>
        <div class="lg:sticky lg:top-[88px]">
          <RouterLink to="/help" class="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft class="h-4 w-4" />
            {{ ui('breadcrumbRoot') }}
          </RouterLink>
          <nav class="mt-7 hidden flex-col gap-1 lg:flex" :aria-label="ui('collectionsTitle')">
            <RouterLink
              v-for="item in collections"
              :key="item.id"
              :to="`/help/${item.id}`"
              class="-ml-3 flex items-start gap-2.5 rounded-xl px-3 py-2 text-sm leading-5"
              :class="item.id === collection.id ? 'bg-surface text-foreground' : 'text-muted-foreground hover:text-foreground'"
              active-class=""
            >
              <component :is="helpIcons[item.icon]" class="mt-0.5 h-4 w-4 shrink-0" />
              {{ item.title }}
            </RouterLink>
          </nav>
        </div>
      </aside>

      <div class="min-w-0">
        <header class="flex flex-col gap-3">
          <h1 class="page-title collection-title">{{ collection.title }}</h1>
          <p class="text-base leading-relaxed text-pretty text-muted-foreground md:text-[17px]">{{ collection.description }}</p>
        </header>

        <section class="surface mt-9 divide-y divide-border overflow-hidden">
          <div v-for="article in collection.articles" :id="`help-item-${article.id}`" :key="article.id" class="scroll-mt-[88px]">
            <h2>
              <button
                type="button"
                class="question flex w-full cursor-pointer items-center justify-between gap-4 px-6 py-[18px] text-left font-medium leading-snug"
                :aria-expanded="isExpanded(article.id)"
                :aria-controls="`help-answer-${article.id}`"
                @click="toggleArticle(article.id)"
              >
                {{ article.question }}
                <ChevronDown class="h-4 w-4 shrink-0 text-muted-foreground" :class="{ 'rotate-180': isExpanded(article.id) }" />
              </button>
            </h2>
            <div v-if="isExpanded(article.id)" :id="`help-answer-${article.id}`" class="px-6 pb-7 pt-1">
              <div v-if="renderedById[article.id]" class="help-body prose" v-html="renderedById[article.id]"></div>
              <p v-else class="text-sm text-muted-foreground">{{ ui('loadingAnswer') }}</p>
            </div>
          </div>
        </section>

        <section class="mt-10 lg:hidden">
          <h2 class="text-sm text-muted-foreground">{{ ui('moreCollections') }}</h2>
          <div class="mt-4 flex flex-wrap gap-2">
            <RouterLink v-for="other in collections.filter((item) => item.id !== collectionId)" :key="other.id" :to="`/help/${other.id}`" class="chip">
              <component :is="helpIcons[other.icon]" class="h-3.5 w-3.5" />
              {{ other.title }}
            </RouterLink>
          </div>
        </section>

        <HelpContactCard class="mt-5 max-lg:mt-10" />
      </div>
    </div>

    <EmptyState v-else :title="ui('notFoundTitle')" :description="ui('notFoundDesc')">
      <RouterLink to="/help" class="btn-pill btn-pill-primary inline-flex h-10 items-center px-5 text-sm font-medium">{{ ui('backToHelp') }}</RouterLink>
    </EmptyState>
  </main>
</template>

<style scoped>
.collection-title {
  font-size: clamp(30px, 3.8vw, 44px);
}
.question:hover {
  background: var(--surface-hover);
}
.question:focus-visible {
  outline-offset: -3px;
}
.help-body {
  font-size: 0.9375rem;
  /* Panels inside an answer sit on the card, so they use the next shade. */
  --surface: var(--surface-hover);
}
</style>
