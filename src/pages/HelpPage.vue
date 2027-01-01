<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { useSeoMeta } from '@unhead/vue'
import { useI18n } from 'vue-i18n'
import { ArrowRight, Search, X } from 'lucide-vue-next'
import { getHelpCollections, getHelpUi, searchHelpArticles } from '../lib/help'
import { helpIcons } from '../components/help/helpIcons'
import HelpContactCard from '../components/help/HelpContactCard.vue'
import EmptyState from '../components/resources/EmptyState.vue'
import ResourcePage from '../components/resources/ResourcePage.vue'

const { locale } = useI18n()
const ui = computed(() => getHelpUi(locale.value))
const collections = computed(() => getHelpCollections(locale.value))

const query = ref('')
const trimmedQuery = computed(() => query.value.trim())
const isSearching = computed(() => trimmedQuery.value.length > 0)
const results = computed(() => searchHelpArticles(trimmedQuery.value, locale.value))

useSeoMeta({
  title: () => ui.value('seoTitle'),
  description: () => ui.value('seoDescription'),
  ogTitle: () => ui.value('seoTitle'),
  ogDescription: () => ui.value('seoDescription'),
  ogUrl: 'https://memoh.ai/help',
})
</script>

<template>
  <ResourcePage :title="ui('title')" :description="ui('subtitle')">
    <template #header>
      <div class="relative mt-2 w-full max-w-[560px]">
        <Search class="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <input
          v-model="query"
          type="search"
          :placeholder="ui('searchPlaceholder')"
          :aria-label="ui('searchPlaceholder')"
          class="help-search h-12 w-full rounded-full bg-surface pl-11 pr-12 text-base text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          @keydown.esc="query = ''"
        />
        <button
          v-if="isSearching"
          type="button"
          :aria-label="ui('clearSearch')"
          class="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1.5 text-muted-foreground hover:text-foreground"
          @click="query = ''"
        >
          <X class="h-4 w-4" />
        </button>
      </div>
    </template>

    <!-- Search results: link into the collection page with the answer expanded -->
    <section v-if="isSearching" class="mt-12">
      <p class="mb-4 text-sm text-muted-foreground" aria-live="polite">
        {{ ui('searchResults', { n: results.length, q: trimmedQuery }) }}
      </p>

      <ul v-if="results.length" class="surface divide-y divide-border overflow-hidden">
        <li v-for="result in results" :key="`${result.collectionId}/${result.id}`">
          <RouterLink :to="`/help/${result.collectionId}#${result.id}`" class="result flex items-center gap-4 px-6 py-5">
            <div class="flex min-w-0 flex-1 flex-col gap-1">
              <h2 class="font-medium leading-snug">{{ result.question }}</h2>
              <p class="truncate text-sm text-muted-foreground">{{ result.snippet }}</p>
              <p class="text-sm text-muted-foreground">{{ result.collectionTitle }}</p>
            </div>
            <ArrowRight class="h-4 w-4 shrink-0 text-muted-foreground" />
          </RouterLink>
        </li>
      </ul>

      <EmptyState v-else :title="ui('searchEmptyTitle')" :description="ui('searchEmptyDesc')" />
    </section>

    <section v-else class="mt-12 grid gap-3 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4" :aria-label="ui('collectionsTitle')">
      <RouterLink
        v-for="collection in collections"
        :key="collection.id"
        :to="`/help/${collection.id}`"
        class="surface flex gap-4 p-5 sm:flex-col sm:p-6"
      >
        <component :is="helpIcons[collection.icon]" class="mt-0.5 h-5 w-5 shrink-0" />
        <div class="flex flex-1 flex-col gap-1.5">
          <h2 class="font-medium leading-snug text-balance">{{ collection.title }}</h2>
          <p class="text-sm leading-relaxed text-pretty text-muted-foreground">{{ collection.description }}</p>
          <p class="mt-auto pt-2 text-sm text-muted-foreground">{{ ui('articleCount', { n: collection.articleCount }) }}</p>
        </div>
      </RouterLink>
    </section>

    <HelpContactCard class="mt-5" />
  </ResourcePage>
</template>

<style scoped>
/* The field has its own clear button. */
.help-search::-webkit-search-cancel-button {
  display: none;
}
.result:hover {
  background: var(--surface-hover);
}
</style>
