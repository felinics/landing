import { defaultModel, now } from './data'
import { demoText as t } from './locale'

const MiB = 1024 * 1024
const DAY = 86_400_000
const dayAgo = (days: number) => new Date(Date.parse(now) - days * DAY).toISOString()

const limits = { cpu_millicores: 2000, memory_bytes: 2048 * MiB, storage_bytes: 10 * 1024 * MiB }
const limitSupport = { hard_limit_supported: true, soft_limit_supported: true }

// A gentle weekday rhythm reads as real use without implying a measured result.
const usage = Array.from({ length: 30 }, (_, i) => {
  const date = new Date(Date.parse(now) - (29 - i) * DAY)
  const scale = [0.35, 1, 1.25, 0.9, 1.15, 1.05, 0.4][date.getUTCDay()]! * (1 + (i % 5) * 0.06)
  return {
    day: date.toISOString().slice(0, 10), input_tokens: Math.round(16_000 * scale), output_tokens: Math.round(4_200 * scale),
    cache_read_tokens: Math.round(9_000 * scale), reasoning_tokens: Math.round(900 * scale),
  }
})
const usageTotal = (key: 'input_tokens' | 'output_tokens' | 'cache_read_tokens' | 'reasoning_tokens') =>
  usage.reduce((sum, day) => sum + day[key], 0)
const modelIdentity = {
  model_id: defaultModel.id, model_name: defaultModel.name, model_slug: defaultModel.model_id, provider_name: 'DeepSeek',
}

const memories = t({
  en: ['Mornings are for deep work.', 'The reading tracker is this week’s main project.', 'Prefers short paragraphs and clear trade-offs.', 'Likes a walk after lunch.', 'Keeps Friday afternoons open for review.'],
  zh: ['上午留给深度工作。', '阅读清单是这周的主要项目。', '喜欢简短的段落和清楚的取舍。', '午饭后喜欢散步。', '周五下午留给回顾。'],
  ja: ['午前中はディープワークにあてる。', '今週のメインは読書トラッカー。', '短い段落と、わかりやすい比較を好む。', '昼食後に散歩をする。', '金曜の午後はふりかえりのために空けておく。'],
}).map((memory, i) => ({ id: `memory-${i}`, memory, score: 0.95, created_at: dayAgo(i + 1), updated_at: dayAgo(i + 1), metadata: {} }))

const schedules = [
  {
    id: 'schedule-brief', pattern: '0 9 * * 1-5', current_calls: 14,
    name: t({ en: 'Morning brief', zh: '早间简报', ja: '朝のブリーフィング' }),
    command: t({ en: 'Summarize my priorities and recent notes.', zh: '总结我的重点事项和最近的笔记。', ja: '今日の優先事項と最近のノートをまとめて。' }),
  },
  {
    id: 'schedule-review', pattern: '0 16 * * 5', current_calls: 3,
    name: t({ en: 'Friday review', zh: '周五回顾', ja: '金曜のふりかえり' }),
    command: t({ en: 'Review the week with me and plan the next one.', zh: '和我一起回顾这周，并安排下周。', ja: '一週間をふりかえり、来週の予定を立てて。' }),
  },
].map((schedule) => ({
  ...schedule, description: '', enabled: true, runtime_type: 'native', run_target: 'new_session', model_id: defaultModel.id,
  max_calls: 0, created_at: dayAgo(21), updated_at: dayAgo(1),
}))

/** Read-only responses that are the same for every bot, keyed by path under `/bots/:bot`. */
export const botFixtures: Record<string, unknown> = {
  '/container': {
    container_id: 'demo-workspace', image: 'memoh/workspace:latest', status: 'running', task_running: true, container_path: '/data',
    runtime_backend: 'docker', workspace_backend: 'container', created_at: dayAgo(21), updated_at: now,
  },
  '/container/metrics': {
    backend: 'docker', supported: true, sampled_at: now, status: { exists: true, task_running: true },
    metrics: {
      cpu: { usage_percent: 12.4, usage_nanocores: 124_000_000 },
      memory: { usage_bytes: 384 * MiB, limit_bytes: limits.memory_bytes, usage_percent: 18.75 },
      storage: { used_bytes: 1280 * MiB, path: '/data' },
    },
    resource_limits: {
      desired: limits, applied: limits, status: 'applied', backend: 'docker', runtime_backend: 'docker', workspace_backend: 'container',
      capabilities: { cpu: limitSupport, memory: limitSupport, storage: limitSupport },
      observed: { cpu_usage_percent: 12.4, memory_usage_bytes: 384 * MiB, memory_limit_bytes: limits.memory_bytes, storage_used_bytes: 1280 * MiB },
    },
  },
  '/container/terminal': { available: true, shell: '/bin/bash' },
  '/container/display': { available: true, enabled: true, running: true, desktop_available: true, browser_available: true, encoder_available: true, toolkit_available: true, transport: 'webrtc' },
  '/container/snapshots': { items: [] },
  '/checks': { items: [] },
  '/channels': { items: [] },
  '/apps': { items: [], workspace_state: 'running' },
  '/connectors': { items: [] },
  '/mcp': { items: [] },
  '/user-access': { items: [] },
  '/hooks/events': { items: [] },
  '/schedule': { items: schedules },
  '/memory': { results: memories, relations: [] },
  '/token-usage': {
    chat: usage, discuss: [], schedule: [], acp_agent: [], memory: [],
    by_model: [{
      ...modelIdentity, input_tokens: usageTotal('input_tokens'), output_tokens: usageTotal('output_tokens'),
      cache_read_tokens: usageTotal('cache_read_tokens'), reasoning_tokens: usageTotal('reasoning_tokens'),
    }],
  },
  '/token-usage/records': {
    items: usage.slice(-12).reverse().map(({ day, ...tokens }, i) => ({
      ...modelIdentity, ...tokens, id: `usage-${i}`, created_at: `${day}T08:00:00Z`, session_type: 'chat', session_id: 'session-week',
    })),
    total: 12,
  },
}
