<script setup lang="ts">
// Guide detail.
// - A guide with an article renders as a long-form "101" walkthrough: centered
//   hero, intro, the full video, then one section per step with a still from
//   the video. Each still links to its timestamp in the video.
// - A guide with only a video plays it (poster frame, captions).
// - A guide with neither shows its cover and a "being written" notice.
// Unknown slugs show NotFound.
import { computed, ref, watch, nextTick } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { useSeoMeta } from '@unhead/vue'
import { useI18n } from 'vue-i18n'
import { ArrowLeft, ArrowRight, Check, Copy, Play } from 'lucide-vue-next'
import GuideCover from '../components/GuideCover.vue'
import NotFoundPage from './NotFoundPage.vue'
import { getGuide, getGuidesUi, type GuideLocale } from '../lib/guides'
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
  <main v-else class="w-full max-w-[760px] min-h-[calc(100vh-3.5rem)] mx-auto px-4 md:px-8 pt-[112px] md:pt-[148px] pb-[120px] relative z-10">
    <RouterLink
      :to="{ path: '/guides', query: { category: guide.category } }"
      class="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
    >
      <ArrowLeft class="h-4 w-4" />
      {{ ui('back') }}
    </RouterLink>

    <!-- Long-form article -->
    <template v-if="article">
      <header class="mt-10 flex flex-col items-center gap-5 text-center">
        <p class="text-sm text-muted-foreground">
          <time :datetime="article.date">{{ formattedDate }}</time>
          <span>
            · {{ ui('writtenBy') }}
            <a
              v-if="article.author.url"
              :href="article.author.url"
              target="_blank"
              rel="noopener noreferrer"
              class="hover:text-foreground hover:underline underline-offset-4 decoration-border"
            >{{ article.author.name }}</a>
            <template v-else>{{ article.author.name }}</template>
          </span>
        </p>
        <h1 class="text-4xl md:text-6xl font-semibold tracking-tight text-foreground leading-[1.05]">{{ guide.title }}</h1>
        <p class="max-w-[560px] text-base md:text-lg text-muted-foreground leading-relaxed">{{ guide.summary }}</p>
        <div class="mt-2 flex flex-wrap items-center justify-center gap-3">
          <RouterLink to="/download" class="btn-pill btn-pill-primary inline-flex h-10 items-center gap-1.5 px-5 text-sm font-medium">
            {{ ui('download') }}
          </RouterLink>
          <a
            href="https://app.memoh.net"
            target="_blank"
            rel="noopener noreferrer"
            class="btn-pill btn-pill-secondary inline-flex h-10 items-center gap-1.5 px-5 text-sm font-medium"
          >
            {{ ui('openWebApp') }}
          </a>
        </div>
      </header>

      <hr class="mt-14 border-border" />

      <article class="guide-article mt-12">
        <section v-for="section in article.sections" :id="section.id" :key="section.id" class="guide-section">
          <h2 v-if="section.heading">
            <a :href="`#${section.id}`">{{ t(section.heading) }}</a>
          </h2>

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
          — {{ ui('writtenBy') }}
          <a
            v-if="article.author.url"
            :href="article.author.url"
            target="_blank"
            rel="noopener noreferrer"
            class="hover:text-foreground hover:underline underline-offset-4 decoration-border"
          >{{ article.author.name }}</a>
          <template v-else>{{ article.author.name }}</template><br />
          <span>{{ t(article.author.role) }}</span>
        </p>
      </article>

      <section class="mt-20 flex flex-col items-center gap-3 rounded-[14px] border border-border px-6 py-14 text-center">
        <h2 class="text-2xl md:text-3xl font-semibold tracking-tight text-foreground">{{ ui('ctaTitle') }}</h2>
        <p class="text-sm md:text-base text-muted-foreground">{{ ui('ctaDesc') }}</p>
        <div class="mt-4 flex flex-wrap items-center justify-center gap-3">
          <a
            href="https://app.memoh.net"
            target="_blank"
            rel="noopener noreferrer"
            class="btn-pill btn-pill-primary inline-flex h-10 items-center gap-1.5 px-5 text-sm font-medium"
          >
            {{ ui('getStarted') }}
            <ArrowRight class="h-4 w-4" />
          </a>
          <RouterLink to="/download" class="btn-pill btn-pill-secondary inline-flex h-10 items-center px-5 text-sm font-medium">
            {{ ui('download') }}
          </RouterLink>
        </div>
      </section>
    </template>

    <!-- Video-only guide -->
    <template v-else>
      <header class="mt-8 flex flex-col gap-4">
        <span class="text-sm text-muted-foreground">{{ guide.categoryTitle }}</span>
        <h1 class="text-4xl md:text-5xl font-semibold tracking-tight text-foreground leading-[1.1]">{{ guide.title }}</h1>
        <p class="text-base md:text-lg text-muted-foreground leading-relaxed">{{ guide.summary }}</p>
      </header>

      <div v-if="guide.video" class="mt-10">
        <video
          ref="videoRef"
          :key="guide.slug"
          :src="guide.video.src"
          :poster="guide.video.poster"
          controls
          playsinline
          preload="metadata"
          @loadedmetadata="syncCaptions"
          class="w-full rounded-[14px] border border-border bg-black"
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

      <div v-else class="mt-10">
        <img v-if="guide.cover" :src="guide.cover" alt="" class="aspect-[19/10] w-full rounded-[14px] border border-border object-cover" />
        <GuideCover v-else :title="guide.coverTitle" />
      </div>

      <section v-if="!guide.video" class="mt-12 flex flex-col items-center gap-3 rounded-xl border border-dashed border-border px-6 py-14 text-center">
        <h2 class="text-base font-semibold text-foreground">{{ ui('draftTitle') }}</h2>
        <p class="max-w-[420px] text-sm text-muted-foreground leading-relaxed">{{ ui('draftDesc') }}</p>
        <a
          :href="docsUrl"
          target="_blank"
          rel="noopener noreferrer"
          class="btn-pill btn-pill-primary mt-3 inline-flex h-9 items-center gap-1.5 px-4 text-sm font-medium"
        >
          {{ ui('readDocs') }}
          <ArrowRight class="h-4 w-4" />
        </a>
      </section>
    </template>
  </main>
</template>

<style scoped>
.guide-article {
  color: var(--foreground);
  font-size: 1.0625rem;
  line-height: 1.75;
}
.guide-section {
  scroll-margin-top: 96px;
}
.guide-section + .guide-section {
  margin-top: 3.5rem;
}
.guide-article h2 {
  margin-bottom: 1rem;
  font-size: 1.625rem;
  font-weight: 600;
  letter-spacing: -0.01em;
  line-height: 1.3;
}
.guide-article h2 a:hover {
  color: var(--muted-foreground);
}
.guide-article p,
.guide-article ul {
  margin-top: 1.1rem;
}
.guide-article h2 + p {
  margin-top: 0;
}
.guide-article ul {
  list-style: disc;
  padding-left: 1.25rem;
}
.guide-article li + li {
  margin-top: 0.4rem;
}
.guide-article p :deep(a),
.guide-article li :deep(a) {
  text-decoration: underline;
  text-underline-offset: 3px;
  text-decoration-color: var(--border);
}
.guide-article p :deep(a:hover),
.guide-article li :deep(a:hover) {
  text-decoration-color: currentColor;
}

.guide-figure {
  margin: 2rem 0;
  overflow: hidden;
  border: 1px solid var(--border);
  border-radius: 14px;
  background: var(--muted);
}
.guide-figure img,
.guide-figure video {
  display: block;
}
.guide-figure figcaption {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.7rem 1rem;
  border-top: 1px solid var(--border);
  background: var(--background);
  color: var(--muted-foreground);
  font-size: 0.8125rem;
  line-height: 1.4;
}
.guide-seek {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  gap: 0.35rem;
  padding: 0.25rem 0.6rem;
  border: 1px solid var(--border);
  border-radius: 999px;
  color: var(--foreground);
  font-variant-numeric: tabular-nums;
  cursor: pointer;
}
.guide-seek:hover {
  background: var(--accent);
}

.guide-code {
  margin: 1.5rem 0;
  overflow: hidden;
  border: 1px solid var(--border);
  border-radius: 12px;
}
.guide-code-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.5rem 0.75rem 0.5rem 1rem;
  border-bottom: 1px solid var(--border);
  background: var(--muted);
  color: var(--muted-foreground);
  font-size: 0.8125rem;
}
.guide-code-head button {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.2rem 0.5rem;
  border-radius: 6px;
  cursor: pointer;
}
.guide-code-head button:hover {
  background: var(--accent);
  color: var(--foreground);
}
.guide-code pre {
  margin: 0;
  padding: 1rem;
  overflow-x: auto;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', monospace;
  font-size: 0.875rem;
  line-height: 1.65;
  white-space: pre-wrap;
}

.guide-byline {
  margin-top: 3.5rem !important;
  color: var(--foreground);
  font-size: 0.9375rem;
}
.guide-byline span {
  color: var(--muted-foreground);
}
</style>