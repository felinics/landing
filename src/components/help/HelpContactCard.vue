<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { Mail } from 'lucide-vue-next'
import { getHelpUi } from '../../lib/help'

const { locale } = useI18n()
const ui = computed(() => getHelpUi(locale.value))
</script>

<template>
  <section class="surface flex flex-col gap-6 p-6 md:flex-row md:items-center md:justify-between md:p-8">
    <div>
      <h2 class="text-xl font-medium tracking-tight">{{ ui('contactTitle') }}</h2>
      <p class="mt-1.5 text-[15px] leading-relaxed text-muted-foreground">{{ ui('contactDesc') }}</p>
    </div>
    <div class="flex shrink-0 flex-wrap gap-3">
      <a href="mailto:support@memoh.net" class="btn-pill btn-pill-primary inline-flex h-10 items-center gap-2 px-5 text-sm font-medium">
        <Mail :size="15" />
        {{ ui('contactEmail') }}
      </a>
      <a href="https://t.me/memohai" target="_blank" rel="noopener noreferrer" class="btn-pill btn-pill-secondary inline-flex h-10 items-center gap-2 px-5 text-sm font-medium">
        <span aria-hidden="true" class="telegram-icon h-4 w-4 shrink-0"></span>
        {{ ui('contactTelegram') }}
      </a>
    </div>
  </section>
</template>

<style scoped>
/* Telegram's own mark (same technique as the site footer): the brand SVG as a
   mask filled with currentColor, so it follows light/dark theme. */
.telegram-icon {
  background-color: currentColor;
  mask: url('/brands/telegram.svg') center / contain no-repeat;
  -webkit-mask: url('/brands/telegram.svg') center / contain no-repeat;
}
</style>
