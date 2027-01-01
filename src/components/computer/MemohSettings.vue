<script setup lang="ts">
import {
  BookOpen,
  Box,
  Clock,
  Contrast,
  Cpu,
  Info,
  LayoutGrid,
  Link2,
  Lock,
  MessagesSquare,
  Monitor,
  NotebookText,
  Search,
  SlidersHorizontal,
  UserRound,
  X,
} from "lucide-vue-next";
import { useI18n } from "vue-i18n";
import { botAvatar, type BotKey } from "./bots";
// Account settings and one bot's settings share this modal; `bot` picks the second.
const props = defineProps<{ title: string; bot?: BotKey }>();
const { t } = useI18n();
const account = [
  [["providers", Box], ["computers", Monitor], ["supermarket", LayoutGrid]],
  [["account", UserRound], ["appearance", Contrast], ["about", Info]],
] as const;
const botSettings = [
  [["model", Cpu], ["channels", MessagesSquare]],
  [["mcp", Link2], ["agents", UserRound], ["skills", BookOpen]],
  [["apps", LayoutGrid], ["memory", NotebookText], ["computer", Monitor]],
  [["access", Lock], ["schedule", Clock], ["advanced", SlidersHorizontal]],
] as const;
const isCurrent = (key: string) => key === (props.bot ? "apps" : "supermarket");
</script>
<template>
  <div class="memoh-backdrop">
    <div class="settings-modal">
      <nav>
        <div v-if="bot" class="settings-bot">
          <img :src="botAvatar(bot)" alt="" />{{ t(`computerDemo.bots.${bot}.name`) }}
        </div>
        <div class="settings-search"><Search />{{ t("computerDemo.searchSettings") }}</div>
        <div v-for="(group, index) in bot ? botSettings : account" :key="index" class="settings-group">
          <span v-for="[key, icon] in group" :key="key" :class="{ active: isCurrent(key) }">
            <component :is="icon" />{{ t(`computerDemo.nav.${key}`) }}
          </span>
        </div>
      </nav>
      <section>
        <X class="memoh-modal-close" />
        <header><h4>{{ title }}</h4><slot name="action" /></header>
        <slot />
      </section>
    </div>
  </div>
</template>
