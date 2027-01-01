<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import {
  Box,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  Github,
  LoaderCircle,
  Search,
  X,
} from "lucide-vue-next";
import { botAvatar } from "./bots";
import DemoPlayer from "./DemoPlayer.vue";
import DemoCursor from "./DemoCursor.vue";
import MemohComposer from "./MemohComposer.vue";
import MemohSettings from "./MemohSettings.vue";
import MemohWindow from "./MemohWindow.vue";
import PackageTile from "./PackageTile.vue";
import { useDemoCheckpoints } from "./useDemoCheckpoints";
const { holdAt, arrive, reset } = useDemoCheckpoints([
  { at: 2.6, target: ".package-open" },
  { at: 5.2, target: ".package-install" },
  { at: 8, target: ".package-confirm" },
  { at: 12.2, target: ".package-view" },
  { at: 17, target: ".connector-authorize" },
]);
const { t } = useI18n();
const packages = computed(() => [
  { name: "Node.js", icon: "/demo/node.svg", description: t("computerDemo.nodeDescription") },
  { name: "Python", icon: "/demo/python.svg", description: t("computerDemo.pythonDescription") },
  { name: "uv", icon: "/demo/uv.svg", description: t("computerDemo.uvDescription") },
]);
const github = computed(() => ({ name: "GitHub", description: t("computerDemo.githubDescription") }));
const cursorTarget = (time: number) => {
  if (time < 3) return ".package-open";
  if (time < 5.6) return ".package-install";
  if (time < 8.4) return ".package-confirm";
  if (time < 11) return "";
  if (time < 12.6) return ".package-view";
  if (time < 14) return "";
  return time < 17.4 ? ".connector-authorize" : ".package-switch";
};
const clicks = [2.7, 5.3, 8.1, 12.3, 17.1];
</script>
<template>
  <DemoPlayer
    :delay="1.1"
    :pace="0.88"
    :rest="2.1"
    :duration="21"
    :hold-at="holdAt"
    @reset="reset"
    :still="1"
    :label="t('computerDemo.packagesAlt')"
    v-slot="{ time, playing }"
  >
    <MemohWindow bot="developer" sidebar>
      <div class="memoh-chat"><MemohComposer /></div>
      <template #overlay>
        <MemohSettings v-if="time < 12.6" :title="t('computerDemo.nav.supermarket')">
          <template v-if="time < 3">
            <div class="package-search-row">
              <span><Search />{{ t("computerDemo.searchPackages") }}</span>
              <span class="ui-button">{{ t("computerDemo.submitApp") }}<ExternalLink /></span>
            </div>
            <h5>{{ t("computerDemo.runtimes") }}</h5>
            <div class="package-grid">
              <PackageTile
                v-for="item in packages"
                :key="item.name"
                v-bind="item"
                :class="{ 'package-open': item.name === 'uv' }"
              />
              <PackageTile v-bind="github" />
            </div>
            <h5>{{ t("computerDemo.codingAgents") }}</h5>
            <div class="package-grid">
              <PackageTile
                name="Claude Code"
                icon="/brands/claude-code-color.svg"
                :description="t('computerDemo.claudeDescription')"
              />
              <PackageTile
                name="Codex"
                icon="/brands/codex-blob.svg"
                :description="t('computerDemo.codexDescription')"
              />
            </div>
          </template>
          <template v-else>
            <div class="package-back"><ChevronLeft />{{ t("computerDemo.nav.supermarket") }}</div>
            <div class="memoh-card package-detail">
              <div>
                <span class="package-icon"><img src="/demo/uv.svg" alt="" /></span>
                <span class="memoh-card-label">uv<small>Memoh</small></span>
                <span class="ui-button primary package-install"
                  ><Download />{{ t("computerDemo.installToBot") }}</span
                >
              </div>
              <p>{{ t("computerDemo.uvDescription") }}</p>
            </div>
            <h5>{{ t("computerDemo.information") }}</h5>
            <div class="memoh-card">
              <div><span class="memoh-card-label">{{ t("computerDemo.version") }}</span><em>0.8.15</em></div>
              <div><span class="memoh-card-label">{{ t("computerDemo.category") }}</span><em>{{ t("computerDemo.runtimes") }}</em></div>
              <div><span class="memoh-card-label">{{ t("computerDemo.source") }}</span><em>Memoh</em></div>
            </div>
          </template>
        </MemohSettings>
        <MemohSettings v-else bot="developer" class="reveal" :title="t('computerDemo.apps')">
          <template #action>
            <span class="ui-button">{{ t("computerDemo.browseSupermarket") }}<ChevronRight /></span>
          </template>
          <h5>{{ t("computerDemo.installed") }}</h5>
          <div class="memoh-card">
            <PackageTile v-for="item in packages" :key="item.name" v-bind="item" installed />
            <PackageTile v-bind="github" installed />
          </div>
          <h5>{{ t("computerDemo.connectors") }}</h5>
          <div class="memoh-card">
            <div class="package-connector">
              <span class="package-icon"><Github /></span>
              <span class="memoh-card-label"
                >GitHub<small>{{
                  t(time < 17.4 ? "computerDemo.needsConnection" : "computerDemo.connected")
                }}</small></span
              >
              <span v-if="time < 17.4" class="ui-button connector-authorize">{{
                t("computerDemo.authorize")
              }}</span>
              <span v-else class="package-switch"><i /></span>
            </div>
          </div>
        </MemohSettings>
        <div v-if="time >= 5.6 && time < 12.6" class="memoh-backdrop package-dialog reveal">
          <div v-if="time < 8.4">
            <X class="memoh-modal-close" />
            <h4>{{ t("computerDemo.installPackage") }}</h4>
            <small>uv <code>v0.8.15</code></small>
            <label>{{ t("computerDemo.selectBot") }}</label>
            <div class="package-select">
              <img :src="botAvatar('developer')" alt="" />{{
                t("computerDemo.bots.developer.name")
              }}<ChevronDown />
            </div>
            <div class="package-note">
              {{ t("computerDemo.installWill") }}
              <span><Box /><b>uv</b>{{ t("computerDemo.installUv") }}</span>
            </div>
            <footer>
              <span class="ui-button">{{ t("computerDemo.cancel") }}</span>
              <span class="ui-button primary package-confirm">{{ t("computerDemo.install") }}</span>
            </footer>
          </div>
          <div v-else>
            <h4>uv</h4>
            <div class="package-step">
              <Check v-if="time >= 11" /><LoaderCircle v-else class="spinning" />{{
                t(time >= 11 ? "computerDemo.installed" : "computerDemo.installing")
              }}
            </div>
            <div class="package-log">
              <div>{{ t("computerDemo.operationLog") }}<span><Copy />{{ t("computerDemo.copy") }}</span></div>
              <code>$ uv --version<br /><template v-if="time >= 10.4">uv 0.8.15</template></code>
            </div>
            <footer>
              <span v-if="time < 11" class="ui-button">{{ t("computerDemo.runInBackground") }}</span>
              <span v-else class="ui-button primary package-view">{{ t("computerDemo.viewBotApps") }}</span>
            </footer>
          </div>
        </div>
      </template>
    </MemohWindow>
    <DemoCursor
      :playing="playing"
      :target="cursorTarget(time)"
      :x="70"
      :y="88"
      :click="clicks.some((at) => time >= at && time < at + 0.25)"
      @arrive="arrive"
    />
  </DemoPlayer>
</template>
