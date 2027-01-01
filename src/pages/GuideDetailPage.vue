<script setup lang="ts">
// Guide detail.
// - A guide with an article renders as a long-form "101" walkthrough: intro,
//   the full video, then one section per step with a still from the video.
//   Each still links to its timestamp in the video.
// - A guide with only a video plays it (poster frame, captions).
// - A guide with neither shows its cover and a "being written" notice.
// Unknown slugs show NotFound.
import { computed, ref, watch, nextTick } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { useSeoMeta } from '@unhead/vue'
import { useI18n } from 'vue-i18n'
import { ArrowRight, Check, Copy, Play } from 'lucide-vue-next'
import GuideCover from '../components/GuideCover.vue'
import ArticleLayout from '../components/resources/ArticleLayout.vue'
import EmptyState from '../components/resources/EmptyState.vue'
import RelatedLinks from '../components/resources/RelatedLinks.vue'
import NotFoundPage from './NotFoundPage.vue'
import { getGuide, getGuides, getGuidesUi, type GuideLocale } from '../lib/guides'
import { getGuideArticle } from '../lib/guide-articles'

const { locale } = useI18n()
const route = useRoute()

const ui = computed(() => getGuidesUi(locale.value))
const guide = computed(() => getGuide(String(route.params.slug), locale.value))
const article = computed(() => getGuideArticle(String(route.params.slug)))
const lang = computed<GuideLocale>(() =>
  locale.value === 'zh' || locale.value === 'ja' ? locale.value : 'en',
)
const t = (value: Record<GuideLocale, string>) => value[lang.value]

const toc = computed(() =>
  (article.value?.sections ?? []).flatMap((section) =>
    section.heading ? [{ id: section.id, label: t(section.heading) }] : [],
  ),
)

const related = computed(() =>
  getGuides(locale.value)
    .filter((candidate) => candidate.slug !== guide.value?.slug)
    .slice(0, 3)
    .map((candidate) => ({ to: `/guides/${candidate.slug}`, title: candidate.title, meta: candidate.author ?? candidate.categoryTitle })),
)

const formattedDate = computed(() => {
  if (!article.value) return ''
  const tag = lang.value === 'zh' ? 'zh-CN' : lang.value === 'ja' ? 'ja-JP' : 'en-US'
  return new Intl.DateTimeFormat(tag, { year: 'numeric', month: 'short', day: 'numeric' }).format(
    new Date(`${article.value.date}T00:00:00`),
  )
})

// Captions: Chinese for the zh site, English everywhere else.
const captionTracks = computed(() => {
  const captions = guide.value?.video?.captions ?? {}
  const preferred = locale.value === 'zh' ? 'zh' : 'en'
  return (['en', 'zh'] as const)
    .filter((l) => captions[l])
    .map((l) => ({
      lang: l,
      src: captions[l] as string,
      label: l === 'zh' ? '中文' : 'English',
      default: l === preferred,
    }))
})

// <track default> is only read when the video first loads, so switching the
// site language has to switch the showing caption track by hand.
const videoRef = ref<HTMLVideoElement | null>(null)
// The article's video sits inside v-for, where a plain template ref becomes an array.
const setVideoRef = (el: unknown) => {
  videoRef.value = (el as HTMLVideoElement | null) ?? null
}
const syncCaptions = () => {
  const tracks = videoRef.value?.textTracks
  if (!tracks) return
  const preferred = captionTracks.value.find((tr) => tr.default)?.lang
  for (const track of Array.from(tracks)) {
    track.mode = track.language === preferred ? 'showing' : 'disabled'
  }
}
watch(captionTracks, () => nextTick(syncCaptions))

const formatTime = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

// Jump from a figure to its moment in the walkthrough.
const seek = (time: number) => {
  const video = videoRef.value
  if (!video) return
  video.scrollIntoView({ behavior: 'smooth', block: 'center' })
  video.currentTime = time
  void video.play().catch(() => {})
}

const copiedKey = ref<string | null>(null)
const copy = async (key: string, text: string) => {
  try {
    await navigator.clipboard.writeText(text)
    copiedKey.value = key
    setTimeout(() => {
      if (copiedKey.value === key) copiedKey.value = null
    }, 1600)
  } catch {
    /* clipboard unavailable */
  }
}

// Article text is authored in-repo; the only markup allowed is [label](url).
const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const inline = (s: string) =>
  escapeHtml(s).replace(
    /\[([^\]]+)\]\((https?:\/\/[^)\s]+|\/[^)\s]*)\)/g,
    (_m, label: string, href: string) =>
      href.startsWith('/')
        ? `<a href="${href}">${label}</a>`
        : `<a href="${href}" target="_blank" rel="noopener noreferrer">${label}</a>`,
  )

const docsUrl = computed(() =>
  locale.value === 'zh' || locale.value === 'ja' ? `https://docs.memoh.ai/${locale.value}/` : 'https://docs.memoh.ai/',
)

useSeoMeta({
  title: () => (guide.value ? `${guide.value.title} | ${ui.value('seoTitle')}` : ui.value('seoTitle')),
  description: () => guide.value?.summary ?? ui.value('seoDescription'),
  ogTitle: () => guide.value?.title ?? ui.value('seoTitle'),
  ogDescription: () => guide.value?.summary ?? ui.value('seoDescription'),
  ogUrl: () => `https://memoh.ai/guides/${String(route.params.slug)}`,
  ogImage: () => (guide.value?.cover ? `https://memoh.ai${guide.value.cover}` : 'https://memoh.ai/og.jpg'),
})
</script>

<template>
  <NotFoundPage v-if="!guide" />
  <ArticleLayout
    v-else
    :key="guide.slug"
    :back="{ to: '/guides', label: ui('back') }"
    :title="guide.title"
    :lead="guide.summary"
    :toc="toc"
  >
    <template #meta>
      <template v-if="article">
        <time :datetime="article.date">{{ formattedDate }}</time>
        <span aria-hidden="true">·</span>
        <a v-if="article.author.url" :href="article.author.url" target="_blank" rel="noopener noreferrer" class="hover:text-foreground">{{ article.author.name }}</a>
        <span v-else>{{ article.author.name }}</span>
      </template>
      <span v-else>{{ guide.categoryTitle }}</span>
    </template>

    <!-- Long-form article -->
    <template v-if="article">
      <div class="prose">
        <section v-for="section in article.sections" :id="section.id" :key="section.id" class="guide-section">
          <h2 v-if="section.heading">{{ t(section.heading) }}</h2>

          <template v-for="(block, i) in section.blocks" :key="`${section.id}-${i}`">
            <p v-if="block.type === 'p'" v-html="inline(t(block.text))" />

            <ul v-else-if="block.type === 'list'">
              <li v-for="(item, j) in block.items" :key="j" v-html="inline(t(item))" />
            </ul>

            <figure v-else-if="block.type === 'video' && guide.video" id="walkthrough" class="guide-figure">
              <video
                :ref="setVideoRef"
                :key="guide.slug"
                :src="guide.video.src"
                :poster="guide.video.poster"
                controls
                playsinline
                preload="metadata"
                @loadedmetadata="syncCaptions"
                class="w-full bg-black"
              >
                <track
                  v-for="track in captionTracks"
                  :key="track.lang"
                  kind="captions"
                  :src="track.src"
                  :srclang="track.lang"
                  :label="track.label"
                  :default="track.default"
                />
              </video>
              <figcaption>
                <span>{{ ui('walkthrough') }}</span>
              </figcaption>
            </figure>

            <figure v-else-if="block.type === 'figure'" class="guide-figure">
              <button
                v-if="block.time !== undefined && guide.video"
                type="button"
                class="block w-full cursor-pointer"
                :aria-label="`${ui('watchStep')} ${formatTime(block.time)}`"
                @click="seek(block.time)"
              >
                <img :src="block.src" :alt="t(block.alt)" loading="lazy" class="w-full" />
              </button>
              <img v-else :src="block.src" :alt="t(block.alt)" loading="lazy" class="w-full" />
              <figcaption>
                <span>{{ t(block.caption) }}</span>
                <button
                  v-if="block.time !== undefined && guide.video"
                  type="button"
                  class="guide-seek"
                  @click="seek(block.time)"
                >
                  <Play class="h-3 w-3" />
                  {{ ui('watchStep') }} · {{ formatTime(block.time) }}
                </button>
              </figcaption>
            </figure>

            <figure v-else-if="block.type === 'code'" class="guide-code">
              <div class="guide-code-head">
                <span>{{ t(block.label) }}</span>
                <button type="button" @click="copy(`${section.id}-${i}`, t(block.text))">
                  <Check v-if="copiedKey === `${section.id}-${i}`" class="h-3.5 w-3.5" />
                  <Copy v-else class="h-3.5 w-3.5" />
                  {{ copiedKey === `${section.id}-${i}` ? ui('copied') : ui('copy') }}
                </button>
              </div>
              <pre><code>{{ t(block.text) }}</code></pre>
            </figure>
          </template>
        </section>

        <p class="guide-byline">
          {{ article.author.name }}<br />
          <span>{{ t(article.author.role) }}</span>
        </p>
      </div>
    </template>

    <!-- Video-only guide -->
    <template v-else>
      <div v-if="guide.video">
        <video
          ref="videoRef"
          :key="guide.slug"
          :src="guide.video.src"
          :poster="guide.video.poster"
          controls
          playsinline
          preload="metadata"
          @loadedmetadata="syncCaptions"
          class="w-full rounded-2xl bg-black"
        >
          <track
            v-for="track in captionTracks"
            :key="track.lang"
            kind="captions"
            :src="track.src"
            :srclang="track.lang"
            :label="track.label"
            :default="track.default"
          />
        </video>
      </div>

      <div v-else class="overflow-hidden rounded-2xl">
        <img v-if="guide.cover" :src="guide.cover" alt="" class="aspect-[19/10] w-full object-cover" />
        <GuideCover v-else :title="guide.coverTitle" />
      </div>

      <EmptyState v-if="!guide.video" class="mt-6" :title="ui('draftTitle')" :description="ui('draftDesc')">
        <a :href="docsUrl" target="_blank" rel="noopener noreferrer" class="btn-pill btn-pill-primary inline-flex h-10 items-center gap-1.5 px-5 text-sm font-medium">
          {{ ui('readDocs') }}
          <ArrowRight class="h-4 w-4" />
        </a>
      </EmptyState>
    </template>

    <template #after>
      <section class="surface mt-20 flex flex-col gap-6 p-8 md:flex-row md:items-center md:justify-between md:p-10">
        <div>
          <h2 class="text-2xl font-medium tracking-[-0.03em] text-balance">{{ ui('ctaTitle') }}</h2>
          <p class="mt-2 text-muted-foreground">{{ ui('ctaDesc') }}</p>
        </div>
        <div class="flex flex-wrap gap-3">
          <a href="https://app.memoh.net" target="_blank" rel="noopener noreferrer" class="btn-pill btn-pill-primary inline-flex h-10 items-center gap-1.5 px-5 text-sm font-medium">
            {{ ui('getStarted') }}
            <ArrowRight class="h-4 w-4" />
          </a>
          <RouterLink to="/download" class="btn-pill btn-pill-secondary inline-flex h-10 items-center px-5 text-sm font-medium">{{ ui('download') }}</RouterLink>
        </div>
      </section>
      <RelatedLinks :heading="ui('more')" :items="related" />
    </template>
  </ArticleLayout>
</template>

<style scoped>
.guide-section {
  scroll-margin-top: 88px;
}
.guide-section > h2 {
  margin-top: 0;
}
.guide-section + .guide-section {
  margin-top: 3.5rem;
}
.guide-figure figcaption {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.75rem 1.1rem;
  color: var(--muted-foreground);
  font-size: 0.875rem;
  line-height: 1.45;
}
.guide-seek {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  gap: 0.35rem;
  color: var(--foreground);
  font-variant-numeric: tabular-nums;
  cursor: pointer;
}
.guide-seek:hover {
  text-decoration: underline;
  text-underline-offset: 3px;
}
.guide-code-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.6rem 0.75rem 0.6rem 1.1rem;
  color: var(--muted-foreground);
  font-size: 0.875rem;
}
.guide-code-head button {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.2rem 0.5rem;
  border-radius: 8px;
  cursor: pointer;
}
.guide-code-head button:hover {
  background: var(--surface-hover);
  color: var(--foreground);
}
.guide-code pre {
  margin: 0;
  border-radius: 0;
  background: none !important;
  padding: 0.2rem 1.1rem 1.1rem;
  color: var(--foreground);
  white-space: pre-wrap;
}
.guide-byline {
  margin-top: 3.5rem;
  color: var(--foreground);
  font-size: 0.9375rem;
}
.guide-byline span {
  color: var(--muted-foreground);
}
</style>
