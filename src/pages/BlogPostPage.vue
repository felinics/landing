<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { useSeoMeta } from '@unhead/vue'
import { useI18n } from 'vue-i18n'
import ArticleLayout from '../components/resources/ArticleLayout.vue'
import EmptyState from '../components/resources/EmptyState.vue'
import RelatedLinks from '../components/resources/RelatedLinks.vue'
import { formatBlogDate, getBlogPost, getBlogPosts, otherLanguage } from '../lib/blogs'

const route = useRoute()
const { t, locale } = useI18n()

const post = computed(() => getBlogPost(String(route.params.slug), locale.value))
const related = computed(() =>
  getBlogPosts(locale.value)
    .filter((candidate) => candidate.slug !== post.value?.slug)
    .slice(0, 3)
    .map((candidate) => ({
      to: `/blogs/${candidate.slug}`,
      title: candidate.title,
      meta: formatBlogDate(candidate.dateKey, locale.value),
    })),
)

const html = ref('')
const toc = ref<{ id: string; label: string }[]>([])
let renderToken = 0

watch(
  post,
  async (current) => {
    const token = ++renderToken
    html.value = ''
    toc.value = []
    if (!current) return
    const { renderMarkdown } = await import('../lib/markdown')
    const rendered = await renderMarkdown(current.body)
    if (token !== renderToken) return
    html.value = rendered
    const headings = new DOMParser().parseFromString(rendered, 'text/html').querySelectorAll('h2')
    toc.value = Array.from(headings, (heading) => ({ id: heading.id, label: heading.textContent ?? '' }))
  },
  { immediate: true },
)

const pageTitle = computed(() =>
  post.value ? t('blog.seoPostTitle', { title: post.value.title }) : t('blog.seoNotFoundTitle'),
)
const pageDescription = computed(() => post.value?.excerpt || t('blog.seoDescription'))

useSeoMeta({
  title: () => pageTitle.value,
  description: () => pageDescription.value,
  ogTitle: () => pageTitle.value,
  ogDescription: () => pageDescription.value,
  ogType: 'article',
  ogUrl: () => `https://memoh.ai${route.path}`,
  twitterCard: 'summary_large_image',
  twitterTitle: () => pageTitle.value,
  twitterDescription: () => pageDescription.value,
})

// Embedded demos (`![label](/blogs/<slug>/demo/index.html)`) post their content height,
// so the iframe grows to fit and never scrolls on its own.
const resizeEmbed = (event: MessageEvent) => {
  if (event.origin !== window.location.origin) return
  const data = event.data as { type?: unknown; height?: unknown } | null
  if (!data || data.type !== 'memoh-blog-embed' || typeof data.height !== 'number') return
  const height = Math.min(Math.max(Math.ceil(data.height), 120), 2400)

  for (const frame of document.querySelectorAll<HTMLIFrameElement>('.blog-body iframe')) {
    if (frame.contentWindow === event.source) frame.style.height = `${height}px`
  }
}

onMounted(() => window.addEventListener('message', resizeEmbed))
onBeforeUnmount(() => window.removeEventListener('message', resizeEmbed))
</script>

<template>
  <ArticleLayout
    v-if="post"
    :key="post.slug"
    :back="{ to: '/blogs', label: t('blog.back') }"
    :title="post.title"
    :lead="post.lead"
    :toc="toc"
  >
    <template #meta>
      <time :datetime="post.dateKey">{{ formatBlogDate(post.dateKey, locale) }}</time>
      <span aria-hidden="true">·</span>
      <a v-if="post.authorUrl" :href="post.authorUrl" target="_blank" rel="noopener noreferrer" class="hover:text-foreground">{{ post.author }}</a>
      <span v-else>{{ post.author }}</span>
      <span aria-hidden="true">·</span>
      <span>{{ t('blog.minRead', { n: post.readingMinutes }) }}</span>
      <template v-if="otherLanguage(post, locale)">
        <span aria-hidden="true">·</span>
        <span>{{ otherLanguage(post, locale) }}</span>
      </template>
    </template>

    <div class="blog-body prose min-h-[60vh]" :lang="post.locale" v-html="html" />

    <template #after>
      <RelatedLinks :heading="t('blog.more')" :items="related" />
    </template>
  </ArticleLayout>

  <main v-else class="page">
    <EmptyState :title="t('blog.notFoundTitle')" :description="t('blog.notFoundDescription')">
      <RouterLink to="/blogs" class="btn-pill btn-pill-primary inline-flex h-10 items-center px-5 text-sm font-medium">{{ t('blog.back') }}</RouterLink>
    </EmptyState>
  </main>
</template>
