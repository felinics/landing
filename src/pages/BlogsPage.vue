<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { useSeoMeta } from '@unhead/vue'
import { useI18n } from 'vue-i18n'
import ResourcePage from '../components/resources/ResourcePage.vue'
import { formatBlogDate, getBlogPosts, otherLanguage } from '../lib/blogs'

const { t, locale } = useI18n()
const posts = computed(() => getBlogPosts(locale.value))
const latest = computed(() => posts.value[0])

useSeoMeta({
  title: () => t('blog.seoTitle'),
  description: () => t('blog.seoDescription'),
  ogTitle: () => t('blog.seoTitle'),
  ogDescription: () => t('blog.seoDescription'),
  ogUrl: 'https://memoh.ai/blogs',
  twitterCard: 'summary_large_image',
  twitterTitle: () => t('blog.seoTitle'),
  twitterDescription: () => t('blog.seoDescription'),
})
</script>

<template>
  <ResourcePage :title="t('blog.title')" :description="t('blog.indexDescription')">
    <RouterLink
      v-if="latest"
      :to="`/blogs/${latest.slug}`"
      class="surface mt-12 grid items-center gap-2 p-3 md:grid-cols-2"
      :class="{ 'md:grid-cols-1': !latest.cover }"
    >
      <img v-if="latest.cover" :src="latest.cover" alt="" class="aspect-[16/10] w-full rounded-[14px] object-cover" />
      <div class="flex flex-col gap-3 p-4 md:p-8">
        <p class="text-sm text-muted-foreground">{{ t('blog.latest') }} · {{ formatBlogDate(latest.dateKey, locale) }}</p>
        <h2 class="text-2xl font-medium leading-tight tracking-[-0.03em] text-balance md:text-[30px]">{{ latest.title }}</h2>
        <p class="leading-relaxed text-pretty text-muted-foreground">{{ latest.excerpt }}</p>
        <p class="text-sm text-muted-foreground">{{ latest.author }} · {{ t('blog.minRead', { n: latest.readingMinutes }) }}</p>
      </div>
    </RouterLink>

    <ul class="mt-10 divide-y divide-border">
      <li v-for="post in posts.slice(1)" :key="post.slug">
        <RouterLink :to="`/blogs/${post.slug}`" class="group grid gap-x-10 gap-y-2 py-7 md:grid-cols-[150px_minmax(0,1fr)]">
          <p class="text-sm leading-7 text-muted-foreground">{{ formatBlogDate(post.dateKey, locale) }}</p>
          <div class="flex flex-col gap-2">
            <h2 class="text-lg font-medium leading-7 tracking-tight underline-offset-4 decoration-muted-foreground/50 group-hover:underline" :lang="post.locale">{{ post.title }}</h2>
            <p class="line-clamp-2 max-w-[680px] text-[15px] leading-relaxed text-muted-foreground" :lang="post.locale">{{ post.excerpt }}</p>
            <p class="text-sm text-muted-foreground">
              {{ post.author }} · {{ t('blog.minRead', { n: post.readingMinutes }) }}<template v-if="otherLanguage(post, locale)"> · {{ otherLanguage(post, locale) }}</template>
            </p>
          </div>
        </RouterLink>
      </li>
    </ul>
  </ResourcePage>
</template>
