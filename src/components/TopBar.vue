<script setup lang="ts">
import { ref, computed } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { onClickOutside } from '@vueuse/core'
import { Moon, Sun, Languages, ChevronDown, Check, Menu, X } from 'lucide-vue-next'
import { useI18n } from 'vue-i18n'
import { useThemePreference } from '../composables/useTheme'
import GitHubStarsLink from './GitHubStarsLink.vue'

const props = defineProps<{
  overlay?: boolean
  hideThemeToggle?: boolean
  lightSocialIcons?: boolean
}>()

const linkClass = computed(() =>
  props.overlay
    ? 'text-white/85 hover:text-white'
    : 'text-muted-foreground hover:text-foreground',
)

const iconBtnClass = computed(() =>
  props.overlay || props.lightSocialIcons
    ? 'text-white/85 hover:text-white'
    : 'text-muted-foreground hover:text-foreground',
)

const { isDark, toggle: toggleDark } = useThemePreference()

const route = useRoute()
const router = useRouter()

const navItemClass = 'font-medium text-sm rounded-md px-3 py-2 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 whitespace-nowrap'
const navActiveClass = computed(() => (props.overlay ? 'text-white' : 'text-foreground'))

// Pricing is a section on the home page, not a route: scroll there in place,
// or navigate home and let HomePage resolve the hash on mount.
const goToPricing = (event: MouseEvent) => {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
  event.preventDefault()
  if (route.path === '/') {
    document.getElementById('pricing')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    return
  }
  void router.push({ path: '/', hash: '#pricing' })
}

const menuItemClass = 'menu-item flex items-center w-full rounded-[8px] px-2.5 py-1.5 text-sm transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
const menuTransition = {
  enterActiveClass: 'transition ease-out duration-75',
  enterFromClass: 'opacity-0',
  enterToClass: 'opacity-100',
  leaveActiveClass: 'transition ease-in duration-75',
  leaveFromClass: 'opacity-100',
  leaveToClass: 'opacity-0',
}

const resourcePages = [
  { path: '/guides', label: 'nav.guides' },
  { path: '/blogs', label: 'nav.blogs' },
  { path: '/changelog', label: 'nav.changelog' },
  { path: '/help', label: 'nav.help' },
]
const isUnder = (path: string) => route.path === path || route.path.startsWith(`${path}/`)
const isResourcePage = computed(() => resourcePages.some((page) => isUnder(page.path)))

const isResourcesOpen = ref(false)
const resourcesRef = ref<HTMLElement | null>(null)
const resourcesButton = ref<HTMLButtonElement | null>(null)
onClickOutside(resourcesRef, () => {
  isResourcesOpen.value = false
})
const closeResources = () => {
  if (!isResourcesOpen.value) return
  isResourcesOpen.value = false
  resourcesButton.value?.focus()
}

// Below the md breakpoint the links move into one menu.
const isMenuOpen = ref(false)
const menuRef = ref<HTMLElement | null>(null)
onClickOutside(menuRef, () => {
  isMenuOpen.value = false
})

const { locale, t } = useI18n()

const languages = [
  { code: 'en', label: 'English' },
  { code: 'zh', label: '中文' },
  { code: 'ja', label: '日本語' },
] as const

const localeTag = computed(() => {
  const match = languages.find((lang) => lang.code === locale.value)
  return (match?.code ?? 'en').toUpperCase()
})

const isLangOpen = ref(false)
const langMenuRef = ref<HTMLElement | null>(null)

onClickOutside(langMenuRef, () => {
  isLangOpen.value = false
})

const toggleLangMenu = () => {
  isLangOpen.value = !isLangOpen.value
}

const selectLang = (lang: string) => {
  locale.value = lang
  localStorage.setItem('memoh-lang', lang)
  isLangOpen.value = false
}
</script>

<template>
  <header
    class="z-50 w-full flex justify-center shadow-none"
    :class="overlay
      ? 'absolute top-0 left-0 bg-transparent'
      : 'sticky top-0 backdrop-blur bg-background/80'"
  >
    <div
      class="max-w-[1080px] w-full h-14 px-4 md:px-8 flex items-center justify-between relative"
      :class="overlay ? '' : 'after:absolute after:bottom-0 after:left-4 after:right-4 md:after:left-8 md:after:right-8 after:h-px after:bg-border'"
    >
      <div class="flex items-center gap-4 sm:gap-6 md:gap-10">
        <RouterLink to="/" class="flex items-center shrink-0 gap-2">
          <img src="/logo.png" alt="Memoh Logo" class="w-6 h-6 object-contain brightness-0 dark:invert" />
          <span class="font-bold text-lg tracking-tight" :class="overlay ? 'text-white' : 'text-foreground'">
            Memoh
          </span>
        </RouterLink>
        <nav class="hidden md:flex items-center gap-1 sm:gap-2">
          <a href="/#pricing" :class="[navItemClass, linkClass]" @click="goToPricing">{{ $t('nav.pricing') }}</a>
          <div ref="resourcesRef" class="relative" @keydown.esc="closeResources">
            <button
              ref="resourcesButton"
              type="button"
              class="flex items-center gap-1"
              :class="[navItemClass, isResourcePage ? navActiveClass : linkClass]"
              :aria-expanded="isResourcesOpen"
              aria-controls="resources-menu"
              @click="isResourcesOpen = !isResourcesOpen"
            >
              {{ $t('nav.resources') }}
              <ChevronDown class="w-3 h-3 shrink-0 opacity-50 transition-transform duration-200" :class="{ 'rotate-180': isResourcesOpen }" />
            </button>
            <Transition v-bind="menuTransition">
              <div v-if="isResourcesOpen" id="resources-menu" class="menu absolute top-full left-0 mt-1.5 w-44 z-50 p-1.5 flex flex-col gap-0.5" @click="isResourcesOpen = false">
                <a href="https://docs.memoh.ai" target="_blank" rel="noopener noreferrer" :class="[menuItemClass, 'text-muted-foreground']">{{ $t('nav.docs') }}</a>
                <RouterLink
                  v-for="item in resourcePages"
                  :key="item.path"
                  :to="item.path"
                  :class="[menuItemClass, isUnder(item.path) ? 'text-foreground' : 'text-muted-foreground']"
                >{{ $t(item.label) }}</RouterLink>
              </div>
            </Transition>
          </div>
        </nav>
      </div>

      <div class="flex items-center ml-2 sm:ml-4 shrink-0 gap-2">
        <GitHubStarsLink :overlay="overlay" />
        <a href="https://t.me/memohai"
           target="_blank"
           rel="noopener noreferrer"
           aria-label="Telegram"
           class="hidden md:flex items-center justify-center w-9 h-9 min-w-[36px] min-h-[36px] rounded-md bg-transparent transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 shadow-none"
           :class="iconBtnClass">
          <span aria-hidden="true" class="telegram-icon h-4 w-4 shrink-0"></span>
        </a>

        <div class="relative flex items-center" ref="langMenuRef">
          <button @click="toggleLangMenu"
                  class="flex items-center justify-center gap-1.5 px-2 h-9 rounded-md bg-transparent transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 shadow-none"
                  :class="iconBtnClass"
                  :aria-label="t('nav.selectLanguage')">
            <Languages class="w-4 h-4 shrink-0" />
            <span class="text-[10px] font-bold tracking-tighter">{{ localeTag }}</span>
            <ChevronDown class="w-3 h-3 shrink-0 opacity-50 transition-transform duration-200" :class="{ 'rotate-180': isLangOpen }" />
          </button>

          <Transition v-bind="menuTransition">
            <div v-if="isLangOpen"
                 class="menu absolute top-full right-0 mt-1.5 w-36 z-50 p-1.5 flex flex-col gap-0.5">
              <button v-for="lang in languages"
                      :key="lang.code"
                      @click="selectLang(lang.code)"
                      class="justify-between gap-2 text-left"
                      :class="[menuItemClass, locale === lang.code ? 'text-foreground' : 'text-muted-foreground']">
                <span :lang="lang.code">{{ lang.label }}</span>
                <Check v-if="locale === lang.code" class="w-4 h-4 shrink-0" />
              </button>
            </div>
          </Transition>
        </div>

        <button v-if="!hideThemeToggle" @click="toggleDark()"
                class="flex items-center justify-center w-9 h-9 min-w-[36px] min-h-[36px] rounded-md bg-transparent transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 shadow-none"
                :class="iconBtnClass"
                :aria-label="t('nav.toggleTheme')">
          <Sun v-if="isDark" class="w-4 h-4 shrink-0" />
          <Moon v-else class="w-4 h-4 shrink-0" />
        </button>

        <div ref="menuRef" class="relative md:hidden" @keydown.esc="isMenuOpen = false">
          <button
            type="button"
            class="flex items-center justify-center w-9 h-9 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            :class="iconBtnClass"
            :aria-label="t('nav.menu')"
            :aria-expanded="isMenuOpen"
            aria-controls="mobile-menu"
            @click="isMenuOpen = !isMenuOpen"
          >
            <X v-if="isMenuOpen" class="w-5 h-5 shrink-0" />
            <Menu v-else class="w-5 h-5 shrink-0" />
          </button>
          <Transition v-bind="menuTransition">
            <nav v-if="isMenuOpen" id="mobile-menu" class="menu absolute top-full right-0 mt-1.5 w-52 z-50 p-1.5 flex flex-col" @click="isMenuOpen = false">
              <a href="/#pricing" :class="[menuItemClass, 'mobile-item']" @click="goToPricing">{{ $t('nav.pricing') }}</a>
              <p class="mx-2.5 mt-2 border-t border-border pt-3 pb-1 text-xs text-muted-foreground">{{ $t('nav.resources') }}</p>
              <a href="https://docs.memoh.ai" target="_blank" rel="noopener noreferrer" :class="[menuItemClass, 'mobile-item']">{{ $t('nav.docs') }}</a>
              <RouterLink v-for="item in resourcePages" :key="item.path" :to="item.path" :class="[menuItemClass, 'mobile-item']">{{ $t(item.label) }}</RouterLink>
            </nav>
          </Transition>
        </div>
      </div>
    </div>
  </header>
</template>

<style scoped>
.telegram-icon {
  background-color: currentColor;
  mask: url('/brands/telegram.svg') center / contain no-repeat;
  -webkit-mask: url('/brands/telegram.svg') center / contain no-repeat;
}

/* 下拉菜单：完全沿用 @memohai/ui Select 的表面（色/描边/阴影/圆角） */
.menu {
  background-color: var(--popover);
  color: var(--popover-foreground);
  border: 1px solid var(--border-menu);
  border-radius: 12px;
  box-shadow: var(--shadow-dropdown);
}
.menu-item:hover {
  color: var(--foreground);
}
.mobile-item {
  min-height: 42px;
  font-size: 15px;
}
</style>
