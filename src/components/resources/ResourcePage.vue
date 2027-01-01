<script setup lang="ts">
// Frame shared by the guides, blog, changelog and help index pages.
defineProps<{ title: string; description: string }>()
</script>

<template>
  <main class="page">
    <header class="flex flex-col gap-4">
      <h1 class="page-title">{{ title }}</h1>
      <p class="max-w-[600px] text-base leading-relaxed text-pretty text-muted-foreground md:text-[17px]">{{ description }}</p>
      <slot name="header" />
    </header>
    <slot />
  </main>
</template>
