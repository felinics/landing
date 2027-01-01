<script setup lang="ts">
import { ArrowUp, ChevronDown, Folder, Monitor, Plus, Square } from "lucide-vue-next";
import { useI18n } from "vue-i18n";
import AgentMark from "./AgentMark.vue";
import { botAvatar, type BotKey } from "./bots";
withDefaults(
  defineProps<{
    text?: string;
    model?: string;
    agent?: string;
    agentIcon?: string;
    folder?: string;
    computer?: string;
    /** Shows the controls of a session that has not started yet. */
    draft?: BotKey;
    focused?: boolean;
    busy?: boolean;
  }>(),
  {
    text: "",
    model: "DeepSeek V4.1 Flash",
    agent: "Memoh",
    agentIcon: "/demo/memoh.svg",
    folder: "",
    computer: "",
    draft: undefined,
    focused: false,
    busy: false,
  },
);
const { t } = useI18n();
</script>
<template>
  <div class="memoh-composer-dock">
    <div class="memoh-composer">
      <div class="memoh-input" :class="{ filled: text, focused }">
        <span v-if="focused">{{ text }}<i class="memoh-caret" /></span>
        <span v-else>{{ text || t("computerDemo.askAnything") }}</span>
      </div>
      <div class="memoh-composer-actions">
        <Plus class="memoh-add" />
        <span v-if="draft" class="memoh-composer-bot">
          <img :src="botAvatar(draft)" alt="" /><ChevronDown />
        </span>
        <span class="memoh-model">
          {{ model }}<em>{{ t("computerDemo.effortHigh") }}</em><ChevronDown />
        </span>
        <span class="memoh-send" :class="{ inactive: !text && !busy }">
          <Square v-if="busy" class="memoh-stop" /><ArrowUp v-else />
        </span>
      </div>
    </div>
    <div class="memoh-composer-context">
      <span class="memoh-context-item">
        <Monitor /><span>{{ computer || t("computerDemo.cloudComputer") }}</span><ChevronDown />
      </span>
      <span v-if="folder" class="memoh-context-item">
        <Folder /><span>{{ folder }}</span><ChevronDown />
      </span>
      <span v-if="draft" class="memoh-agent-picker memoh-context-item">
        <AgentMark :icon="agentIcon" /><span>{{ agent }}</span><ChevronDown />
        <slot />
      </span>
      <span v-else class="memoh-context-usage"><i />9%</span>
    </div>
  </div>
</template>
