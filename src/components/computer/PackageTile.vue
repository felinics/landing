<script setup lang="ts">
import { ExternalLink, Github, MoreHorizontal } from "lucide-vue-next";
defineProps<{
  name: string;
  description: string;
  icon?: string;
  /** Installed apps are rows in one card and have a menu; the store shows separate cards. */
  installed?: boolean;
}>();
</script>
<template>
  <div class="package-tile">
    <span class="package-icon"
      ><img v-if="icon" :src="icon" alt="" /><Github v-else
    /></span>
    <div>
      <strong>{{ name }}<ExternalLink v-if="installed" /></strong>
      <small>{{ description }}</small>
    </div>
    <MoreHorizontal v-if="installed" /><ExternalLink v-else />
  </div>
</template>
