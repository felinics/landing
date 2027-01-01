<script setup lang="ts">
import { RouterLink } from 'vue-router'

defineProps<{ heading: string; items: { to: string; title: string; meta: string }[] }>()
</script>

<template>
  <section v-if="items.length" class="mt-20">
    <h2 class="text-xl font-medium tracking-tight">{{ heading }}</h2>
    <div class="mt-5 grid gap-4 md:grid-cols-3">
      <RouterLink v-for="item in items" :key="item.to" :to="item.to" class="surface flex flex-col gap-2 p-6">
        <h3 class="font-medium leading-snug text-balance">{{ item.title }}</h3>
        <p class="mt-auto pt-2 text-sm text-muted-foreground">{{ item.meta }}</p>
      </RouterLink>
    </div>
  </section>
</template>
