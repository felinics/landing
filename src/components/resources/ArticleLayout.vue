<script setup lang="ts">
// Frame shared by blog posts and guides: header, text column and a table of
// contents that follows the reader (folded above the text on small screens).
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { RouterLink, useRoute, type RouteLocationRaw } from 'vue-router'
import { ArrowLeft, ChevronDown } from 'lucide-vue-next'

const props = defineProps<{
  back: { to: RouteLocationRaw; label: string }
  title: string
  lead?: string
  toc: { id: string; label: string }[]
}>()

const route = useRoute()
const activeId = ref('')

const updateActive = () => {
  const passed = props.toc.filter(({ id }) => (document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) < 120)
  activeId.value = (passed.at(-1) ?? props.toc[0])?.id ?? ''
}

// The text may render after the page opens, so a linked heading is resolved
// once the headings exist.
let pendingHash = route.hash.slice(1)
const onTocReady = async () => {
  await nextTick()
  if (pendingHash && props.toc.length) {
    document.getElementById(pendingHash)?.scrollIntoView({ behavior: 'instant' })
    pendingHash = ''
  }
  updateActive()
}

watch(() => props.toc, onTocReady)
onMounted(() => {
  void onTocReady()
  window.addEventListener('scroll', updateActive, { passive: true })
})
onBeforeUnmount(() => window.removeEventListener('scroll', updateActive))
</script>

<template>
  <main class="page">
    <RouterLink :to="back.to" class="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
      <ArrowLeft class="h-4 w-4" />
      {{ back.label }}
    </RouterLink>

    <div class="mt-8 grid gap-x-20 lg:grid-cols-[minmax(0,720px)_minmax(0,1fr)]">
      <article class="min-w-0">
        <header class="flex flex-col gap-5">
          <h1 class="page-title article-title">{{ title }}</h1>
          <p v-if="lead" class="text-base leading-relaxed text-pretty text-muted-foreground md:text-lg">{{ lead }}</p>
          <div class="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground"><slot name="meta" /></div>
        </header>

        <details v-if="toc.length > 2" class="surface group mt-8 px-5 py-4 text-sm lg:hidden">
          <summary class="flex cursor-pointer list-none items-center justify-between font-medium">
            {{ $t('blog.onThisPage') }}
            <ChevronDown class="h-4 w-4 text-muted-foreground group-open:rotate-180" />
          </summary>
          <nav class="mt-3 flex flex-col" :aria-label="$t('blog.onThisPage')">
            <RouterLink v-for="item in toc" :key="item.id" :to="{ hash: `#${item.id}` }" class="py-1.5 text-muted-foreground hover:text-foreground">{{ item.label }}</RouterLink>
          </nav>
        </details>

        <div class="mt-10 md:mt-12"><slot /></div>
      </article>

      <aside v-if="toc.length > 2" class="hidden lg:block">
        <nav class="toc" :aria-label="$t('blog.onThisPage')">
          <p class="mb-3 font-medium text-foreground">{{ $t('blog.onThisPage') }}</p>
          <RouterLink
            v-for="item in toc"
            :key="item.id"
            :to="{ hash: `#${item.id}` }"
            :aria-current="item.id === activeId ? 'location' : undefined"
            class="block py-1.5 leading-snug"
            :class="item.id === activeId ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'"
          >{{ item.label }}</RouterLink>
        </nav>
      </aside>
    </div>

    <slot name="after" />
  </main>
</template>

<style scoped>
.article-title {
  font-size: clamp(30px, 3.8vw, 44px);
}
.toc {
  position: sticky;
  top: 88px;
  max-height: calc(100vh - 120px);
  overflow-y: auto;
  font-size: 13.5px;
  scrollbar-width: none;
}
summary::-webkit-details-marker {
  display: none;
}
</style>
