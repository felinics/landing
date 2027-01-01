<script setup lang="ts">
import { PanelLeft, PanelRight, Plus } from "lucide-vue-next";
import { botAvatar, type BotKey } from "./bots";
import MacTrafficLights from "./MacTrafficLights.vue";
import MemohSidebar from "./MemohSidebar.vue";
// Slots follow the app shell: the conversation, the right panel, and modals above both.
withDefaults(
  defineProps<{ bot: BotKey; title?: string; sidebar?: boolean; panel?: boolean }>(),
  { title: "", sidebar: false, panel: false },
);
</script>
<template>
  <div class="memoh-window" :data-bot="bot">
    <MemohSidebar v-if="sidebar" :active="bot" />
    <PanelLeft v-else class="memoh-sidebar-toggle" />
    <div class="memoh-main">
      <div v-if="title" class="memoh-title reveal">
        <img :src="botAvatar(bot)" alt="" /><span>{{ title }}</span>
      </div>
      <PanelRight v-if="title && !panel" class="memoh-panel-toggle" />
      <slot />
    </div>
    <div v-if="panel" class="memoh-panel reveal">
      <div class="memoh-panel-tabs">
        <slot name="tabs" /><Plus /><PanelRight class="memoh-panel-toggle" />
      </div>
      <slot name="panel" />
    </div>
    <slot name="overlay" />
    <MacTrafficLights />
  </div>
</template>
