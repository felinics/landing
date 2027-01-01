<script setup lang="ts">
import { useI18n } from "vue-i18n";
import {
  Search,
  ArrowLeft,
  ArrowRight,
  ClipboardPaste,
  Maximize2,
  RotateCw,
  Plus,
  X,
  SlidersHorizontal,
} from "lucide-vue-next";
import BotOverview from "./BotOverview.vue";
import { botAvatar } from "./bots";
import DemoPlayer from "./DemoPlayer.vue";
import DemoCursor from "./DemoCursor.vue";
import MemohWindow from "./MemohWindow.vue";
import MemohComposer from "./MemohComposer.vue";
import ToolCallDemo from "./ToolCallDemo.vue";
import { useDemoCheckpoints } from "./useDemoCheckpoints";
const { holdAt, arrive, reset } = useDemoCheckpoints([
  { at: 1.4, target: ".memoh-input" },
  { at: 6, target: ".memoh-send" },
  { at: 9.6, target: ".desktop-thumbnail" },
  { at: 12, target: ".google-home .google-search" },
]);
const { t } = useI18n();
const typed = (text: string, time: number, start: number, duration: number) =>
  text.slice(
    0,
    Math.floor(
      Math.max(0, Math.min(1, (time - start) / duration)) * text.length,
    ),
  );
</script>
<template>
  <DemoPlayer
    :delay="2.2"
    :pace="0.94"
    :rest="3.4"
    :duration="21"
    :hold-at="holdAt"
    @reset="reset"
    :still="17"
    :label="t('computerDemo.desktopAlt')"
    v-slot="{ time, playing, cycle }"
  >
    <MemohWindow bot="research" :title="t('computerDemo.bots.research.name')" panel>
      <div class="memoh-chat">
        <p class="memoh-assistant-body">{{ t("computerDemo.researchGreeting") }}</p>
        <div v-if="time >= 6.5" class="memoh-user-message reveal">
          {{ t("computerDemo.youtubeRequest") }}
        </div>
        <div v-if="time >= 7" class="memoh-assistant-body">
          <p>{{ t("computerDemo.youtubeReply") }}</p>
          <ToolCallDemo
            v-if="time >= 7.6"
            kind="browser"
            :grouped="time >= 8.8"
            :active="time < 15"
            :step="
              time < 12.3
                ? t('computerDemo.toolFocusSearch')
                : time < 14.4
                  ? t('computerDemo.toolTypeYoutube')
                  : t('computerDemo.toolPressEnter')
            "
          />
        </div>
        <MemohComposer
          :text="
            time < 6.5 ? typed(t('computerDemo.youtubeRequest'), time, 2, 2.4) : ''
          "
          :focused="time >= 1.6 && time < 6.5"
          :busy="time >= 6.5 && time < 15"
        />
      </div>
      <template #tabs>
        <span class="memoh-panel-tab active">
          <img :src="botAvatar('research')" alt="" /><span>{{
            t("computerDemo.bots.research.name")
          }}</span>
        </span>
      </template>
      <template #panel><BotOverview bot="research" :browsing="time >= 8" /></template>
      <template #overlay>
        <div v-if="time >= 10" class="memoh-backdrop reveal">
          <div class="desktop-modal">
            <div class="desktop-toolbar"><RotateCw /><ClipboardPaste /><Maximize2 /></div>
            <X class="memoh-modal-close" />
            <div class="linux-desktop">
              <div class="linux-panel">
                <span>Applications</span><span>Chromium</span><span>12:30</span>
              </div>
              <div class="chromium">
                <div class="chromium-tabs">
                  <span
                    ><i /><em>{{
                      time >= 14.7 ? "youtube - Google Search" : "Google"
                    }}</em
                    ><X /></span
                  ><Plus />
                </div>
                <div class="chromium-address">
                  <ArrowLeft /><ArrowRight /><RotateCw /><span
                    ><SlidersHorizontal />google.com</span
                  >
                </div>
                <div v-if="time < 14.7" class="google-home">
                  <strong class="google-word"
                    ><b>G</b><b>o</b><b>o</b><b>g</b><b>l</b><b>e</b></strong
                  >
                  <div class="google-search" :class="{ focused: time >= 12.2 }">
                    <Search /><span
                      >{{ typed("youtube", time, 12.4, 1.7)
                      }}<i v-if="time >= 12.2" class="memoh-caret"
                    /></span>
                  </div>
                </div>
                <div v-else class="google-results reveal">
                  <div class="google-search"><Search />youtube</div>
                  <div class="google-search-tabs">
                    <b>All</b><span>Videos</span><span>Images</span>
                  </div>
                  <div class="google-result">
                    <div>
                      <span class="youtube-mark">▶</span
                      ><span>YouTube<small>https://www.youtube.com</small></span>
                    </div>
                    <h5>YouTube</h5>
                    <p>{{ t("computerDemo.youtubeResult") }}</p>
                    <span>Home · Music · Shorts</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </template>
    </MemohWindow>
    <DemoCursor
      :key="cycle"
      :playing="playing"
      @arrive="arrive"
      :target="
        time < 4.9
          ? '.memoh-input'
          : time < 7.8
            ? '.memoh-send'
            : time < 10.4
              ? '.desktop-thumbnail'
              : time < 14.7
                ? '.google-home .google-search'
                : ''
      "
      :x="12"
      :y="80"
      :click="
        (time >= 1.6 && time < 1.82) ||
        (time >= 6.2 && time < 6.42) ||
        (time >= 9.7 && time < 9.92) ||
        (time >= 12.1 && time < 12.32)
      "
    />
  </DemoPlayer>
</template>
