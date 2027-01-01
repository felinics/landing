<script setup lang="ts">
defineProps<{ title: string; description: string }>()
</script>

<template>
  <section class="surface flex flex-col items-center gap-2 px-6 py-16 text-center">
    <h2 class="font-medium">{{ title }}</h2>
    <p class="max-w-[420px] text-sm leading-relaxed text-muted-foreground">{{ description }}</p>
    <div v-if="$slots.default" class="mt-4 flex flex-wrap items-center justify-center gap-3"><slot /></div>
  </section>
</template>
