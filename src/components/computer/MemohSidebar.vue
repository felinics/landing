<script setup lang="ts">
import { PanelLeft, Plus, Search, SlidersHorizontal, SquarePen } from "lucide-vue-next";
import { useI18n } from "vue-i18n";
import { botAvatar, botKeys, type BotKey } from "./bots";
defineProps<{ active: BotKey }>();
const { t } = useI18n();
</script>
<template>
  <aside class="memoh-sidebar">
    <div class="memoh-sidebar-top"><PanelLeft /><Search /><Plus /></div>
    <div
      v-for="bot in botKeys"
      :key="bot"
      class="memoh-bot-row"
      :class="{ active: bot === active }"
    >
      <img :src="botAvatar(bot)" alt="" />
      <div>
        <strong>{{ t(`computerDemo.bots.${bot}.name`) }}</strong>
        <small>{{ t(`computerDemo.bots.${bot}.session`) }}</small>
      </div>
    </div>
    <div class="memoh-sessions-heading">
      <span>{{ t("computerDemo.sessions") }}</span><SlidersHorizontal /><SquarePen />
    </div>
    <div v-for="index in 3" :key="index" class="memoh-session-row">
      <span>{{ t(`computerDemo.recentSessions.${index}`) }}</span><i v-if="index === 1" />
    </div>
    <div class="memoh-account"><b>A</b>Alex Chen</div>
  </aside>
</template>
