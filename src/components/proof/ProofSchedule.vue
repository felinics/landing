<script setup lang="ts">
// S2-1 定时：复刻 Memoh 1.5 Bot 设置里的「定时任务」——一张分组卡片，首行新建，其余每行一个任务和开关。
import { reactive } from 'vue'
import { Plus } from 'lucide-vue-next'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()

const tasks = reactive([
  { key: 't1', time: '09:00', on: true },
  { key: 't2', time: '18:00', on: false },
  { key: 't3', time: '21:00', on: true },
])
</script>

<template>
  <div class="proof-surface proof-dark h-full w-full overflow-hidden rounded-xl border border-border bg-background px-3 py-4">
    <p class="px-3 text-[15px] font-semibold text-foreground">{{ t('proof.schedule.title') }}</p>
    <div class="mt-3 divide-y divide-border rounded-[14px] bg-muted px-3">
      <div class="flex items-center gap-2 py-3 text-[13px] text-foreground">
        <Plus :size="15" :stroke-width="1.7" />{{ t('proof.schedule.create') }}
      </div>
      <div v-for="task in tasks" :key="task.key" class="flex items-center gap-3 py-3">
        <div class="min-w-0 flex-1">
          <p class="truncate text-[13px] leading-snug text-foreground">{{ t(`proof.schedule.${task.key}.name`) }}</p>
          <p class="mt-0.5 truncate text-[11px] leading-snug tabular-nums text-muted-foreground">{{ t(`proof.schedule.${task.key}.desc`) }} {{ task.time }}</p>
        </div>
        <button
          type="button"
          role="switch"
          :aria-checked="task.on"
          :aria-label="t(`proof.schedule.${task.key}.name`)"
          class="relative flex h-[18px] w-[31px] shrink-0 cursor-pointer items-center rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
          :class="task.on ? 'bg-[#4a82de]' : 'bg-white/15'"
          @click="task.on = !task.on"
        >
          <span
            class="absolute size-[14px] rounded-full bg-white shadow-sm transition-transform"
            :class="task.on ? 'translate-x-[15px]' : 'translate-x-[2px]'"
          />
        </button>
      </div>
    </div>
  </div>
</template>
