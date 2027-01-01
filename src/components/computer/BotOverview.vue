<script setup lang="ts">
import { ChevronRight } from "lucide-vue-next";
import { useI18n } from "vue-i18n";
import { botAvatar, type BotKey } from "./bots";
defineProps<{ bot: BotKey; browsing?: boolean }>();
const { t } = useI18n();
</script>
<template>
  <div class="bot-overview">
    <img class="bot-overview-avatar" :src="botAvatar(bot)" alt="" />
    <strong>{{ t(`computerDemo.bots.${bot}.name`) }}</strong>
    <small class="bot-overview-state"><i />{{ t("computerDemo.active") }}</small>
    <h5>{{ t("computerDemo.status") }}</h5>
    <div class="memoh-card">
      <div class="bot-overview-desktop">
        <span class="memoh-card-label">{{ t("computerDemo.desktop") }}<small>{{ t("computerDemo.running") }}</small></span>
        <!-- A live thumbnail: the browser appears here as soon as the bot opens it. -->
        <span class="desktop-thumbnail"><i :class="{ visible: browsing }" /></span>
      </div>
      <div><span class="memoh-card-label">{{ t("computerDemo.usage") }}</span><em>599K tokens</em></div>
    </div>
    <h5>{{ t("computerDemo.quickSettings") }}</h5>
    <div class="memoh-card">
      <div><span class="memoh-card-label">{{ t("computerDemo.schedule") }}</span><ChevronRight /></div>
      <div><span class="memoh-card-label">{{ t("computerDemo.channels") }}</span><ChevronRight /></div>
      <div><span class="memoh-card-label">{{ t("computerDemo.specs") }}</span><em>2 vCPU 2 GiB</em><ChevronRight /></div>
    </div>
  </div>
</template>
