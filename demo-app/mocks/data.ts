import installedSkillData from './installed-skills.json'
import { demoText as t } from './locale'
import scenario from './scenario.json'
import workspaceTemplate from './workspace-template.json'

const HOUR = 3_600_000
const startedAt = Date.now()
/** Relative timestamps keep the sidebar reading as a workspace in use today. */
export const hoursAgo = (hours: number) => new Date(startedAt - hours * HOUR).toISOString()
export const now = hoursAgo(0)
const installedOn = hoursAgo(24 * 21)

export const user = {
  id: 'demo-user', username: 'alex', display_name: 'Alex Chen', role: 'admin', is_active: true,
  timezone: 'Asia/Singapore', avatar_url: '', metadata: { onboarding_completed: true },
  created_at: installedOn, updated_at: now, last_login_at: now,
}

interface Avatar { shape: string; color: string; eyes: string; mouth: string; face: string; hw: string }

function bot(key: string, name: string, description: string, avatar: Avatar) {
  return {
    id: `bot-${key}`, name: key, display_name: name, metadata: { description, avatar }, avatar_url: '',
    owner_user_id: user.id, is_active: true, status: 'ready', check_state: 'ok', check_issue_count: 0,
    current_user_permissions: ['chat', 'manage', 'workspace_read', 'workspace_write'],
    timezone: 'Asia/Singapore', created_at: installedOn, updated_at: now,
  }
}

export const bots = [
  bot('memoh', 'Memoh', t({
    en: 'Your everyday companion. Plans, remembers, and follows up.',
    zh: '你的日常伙伴：安排计划、记住重点、主动跟进。',
    ja: '毎日の相棒。計画を立て、覚えておき、声をかけます。',
  }), { shape: 'memoh', color: 'purple', eyes: 'tilt', mouth: 'memoh', face: 'none', hw: 'ant-memoh' }),
  bot('research', t({ en: 'Research Assistant', zh: '研究助理', ja: 'リサーチアシスタント' }), t({
    en: 'Finds sources, connects ideas, and writes clear briefs.',
    zh: '查找资料、串联想法，写出清晰的研究简报。',
    ja: '出典を探し、アイデアをつなぎ、明快なブリーフを書きます。',
  }), { shape: 'cloud', color: 'blue', eyes: 'oval', mouth: 'smile', face: 'none', hw: 'none' }),
  bot('developer', t({ en: 'Dev Companion', zh: '开发搭档', ja: '開発コンパニオン' }), t({
    en: 'Builds and ships software in its own workspace.',
    zh: '在自己的工作区里编写并交付软件。',
    ja: '専用のワークスペースでソフトウェアを作ります。',
  }), { shape: 'hex', color: 'teal', eyes: 'dot', mouth: 'smile', face: 'none', hw: 'phones' }),
  bot('studio', t({ en: 'Creative Studio', zh: '创意工作室', ja: 'クリエイティブスタジオ' }), t({
    en: 'Turns ideas into stories, images, and presentations.',
    zh: '把想法变成故事、图片和演示文稿。',
    ja: 'アイデアを物語や画像、プレゼンテーションに。',
  }), { shape: 'clover', color: 'coral', eyes: 'happy', mouth: 'cat', face: 'blush', hw: 'none' }),
]
export const botIds = new Set(bots.map(({ id }) => id))

const providerRows = [
  ['OpenAI', 'openai', 'openai-responses'],
  ['Anthropic', 'anthropic', 'anthropic-messages'],
  ['DeepSeek', 'deepseek', 'openai-completions'],
  ['Z.ai', 'zai', 'openai-completions'],
  ['Moonshot', 'moonshot', 'openai-completions'],
] as const
export const providers = providerRows.map(([name, icon, client_type]) => ({
  id: `provider-${icon}`, name, icon, client_type, provider_template_id: icon, enable: true,
  config: { base_url: '' }, metadata: {}, created_at: installedOn, updated_at: installedOn,
}))

const modelRows = [
  ['deepseek-v4.1-flash', 'DeepSeek V4.1 Flash', 'deepseek'],
  ['gpt-5.6-sol', 'GPT 5.6 Sol', 'openai'],
  ['gpt-6-astra', 'GPT 6 Astra', 'openai'],
  ['gpt-5.6-luna', 'GPT 5.6 Luna', 'openai'],
  ['glm-5.3-flash', 'GLM 5.3 Flash', 'zai'],
  ['claude-sonnet-5', 'Claude Sonnet 5', 'anthropic'],
  ['kimi-k3', 'Kimi K3', 'moonshot'],
  ['claude-opus-5', 'Claude Opus 5', 'anthropic'],
] as const
/** Display names follow the product; ids are local to the demo. */
export const models = modelRows.map(([model_id, name, provider]) => ({
  id: `model-${model_id}`, model_id, name, provider_id: `provider-${provider}`, type: 'chat', enable: true,
  config: { context_window: 200_000, max_output_tokens: 16_384 },
  reasoning: { supported: true, can_disable: true, default_effort: 'high', efforts: ['low', 'medium', 'high'] },
}))
export const defaultModel = models[0]!

export const settings = {
  chat_model_id: defaultModel.id, chat_runtime: 'native', default_bot_agent_id: '', reasoning_effort: 'high',
  timezone: 'Asia/Singapore', effective_timezone: 'Asia/Singapore', memory_enabled: true, display_enabled: true, acl_default_effect: 'allow', tool_approval_config: { mode: 'auto' },
}

// The landing page's product illustrations read the same scenario file.
const folderNames = t<Record<string, string>>({
  en: {},
  zh: { daily: '每日计划', research: '研究笔记', tracker: '阅读清单', studio: '设计工作室' },
  ja: { daily: 'デイリープランナー', research: 'リサーチノート', tracker: '読書トラッカー', studio: 'デザインスタジオ' },
})
const computerNames = t<Record<string, string>>({
  en: {},
  zh: { 'runtime-alex-mini': 'Alex的Mac mini' },
  ja: { 'runtime-alex-mini': 'Alex の Mac mini' },
})
export const folders = scenario.folders.map((folder) => ({ ...folder, name: folderNames[folder.key] ?? folder.name }))
export const workspaceTargets = scenario.computers.map((computer) => ({
  ...computer, name: computerNames[computer.target_id] ?? computer.name,
}))
export const remoteComputers = workspaceTargets.filter(({ kind }) => kind === 'remote').map(({ target_id, name, os, arch }) => ({
  id: target_id, name, hostname: 'alex-mac-mini', os, arch, online: true, workspace_base: '/Users/alex/Projects',
  capabilities: ['exec', 'fs'], client_version: '1.5.0', created_at: installedOn, updated_at: now,
}))
export const workdirsFor = (botId: string) => folders.map((folder) => ({
  ...folder, id: `${botId}-${folder.key}`, bot_id: botId, archived: false, created_at: installedOn, updated_at: installedOn,
}))
export const demoAgents = scenario.agents.filter(({ id }) => id).map(({ id, name, runtime }) => ({
  id, name, runtime, enabled: true, agent_credential_id: 'credential-demo',
  metadata: { provider: runtime, auth: 'workspace' }, created_at: installedOn, updated_at: installedOn,
}))

export interface DemoSession {
  id: string
  bot_id: string
  title: string
  type: string
  workdir_id: string
  updated_at: string
  [key: string]: unknown
}

function session(id: string, botKey: string, title: string, ageInHours: number, extra: Record<string, unknown> = {}): DemoSession {
  const at = hoursAgo(ageInHours)
  return {
    id, bot_id: `bot-${botKey}`, title, type: 'chat', session_mode: 'chat', runtime_type: 'native', bot_agent_id: '',
    workdir_id: '', channel_type: 'local', created_by_user_id: user.id, metadata: {}, runtime_metadata: {},
    preferred_chat_model_id: defaultModel.id, preferred_reasoning_effort: 'high', created_at: at, updated_at: at, ...extra,
  }
}

/** Each bot's ongoing conversation. The sidebar opens it from the bot row. */
export const mainSessionIds: Record<string, string> = {
  'bot-memoh': 'session-week', 'bot-research': 'session-assistants', 'bot-developer': 'session-tracker', 'bot-studio': 'session-journal',
}

export const sessions: DemoSession[] = [
  session('session-week', 'memoh', t({ en: 'Plan a productive week', zh: '安排充实的一周', ja: '充実した一週間を計画する' }), 0.1),
  session('session-assistants', 'research', t({ en: 'The future of personal AI', zh: '个人AI的未来', ja: 'パーソナル AI の未来' }), 2),
  session('session-tracker', 'developer', t({ en: 'Build a reading tracker', zh: '做一个阅读清单', ja: '読書トラッカーを作る' }), 3),
  session('session-journal', 'studio', t({ en: 'A little inspiration for today', zh: '今天的一点灵感', ja: '今日のちょっとしたインスピレーション' }), 5),
  session('session-brief', 'memoh', t({ en: 'Morning brief', zh: '早间简报', ja: '朝のブリーフィング' }), 1),
  session('session-import', 'developer', t({ en: 'Fix the CSV import', zh: '修复CSV导入', ja: 'CSV インポートを直す' }), 4, { workdir_id: 'bot-developer-tracker' }),
  session('session-hosting', 'research', t({ en: 'Cost of self-hosting', zh: '自托管成本对比', ja: 'セルフホストの費用' }), 7, { workdir_id: 'bot-research-research' }),
  session('session-notes', 'studio', t({ en: '整理我的项目笔记', zh: 'Poster ideas for the spring fair', ja: '整理我的项目笔记' }), 26, { workdir_id: 'bot-studio-studio' }),
  session('session-digest', 'research', t({ en: 'Weekly research digest', zh: '每周研究摘要', ja: '週間リサーチダイジェスト' }), 30),
]

export const initialPath = '/@memoh'

interface StarterPrompt { title: string; prompt: string }
export const starterPrompts: StarterPrompt[] = t({
  en: [
    { title: 'Plan my week', prompt: 'Help me plan a calm, productive week.' },
    { title: 'Research a topic', prompt: 'Research a topic for me and write a one-page brief.' },
    { title: 'Build a small tool', prompt: 'Build me a small web app to track what I read.' },
    { title: 'Set a reminder', prompt: 'Every weekday at 9, send me a short morning brief.' },
  ],
  zh: [
    { title: '安排这一周', prompt: '帮我安排从容又高效的一周。' },
    { title: '研究一个主题', prompt: '帮我研究一个主题，写一页简报。' },
    { title: '做个小工具', prompt: '帮我做一个记录阅读的小网页应用。' },
    { title: '设置提醒', prompt: '每个工作日早上9点，给我发一份简短的早间简报。' },
  ],
  ja: [
    { title: '一週間を計画', prompt: '落ち着いて進められる一週間を計画して。' },
    { title: 'テーマを調べる', prompt: 'あるテーマを調べて、1 ページのブリーフにまとめて。' },
    { title: '小さなツールを作る', prompt: '読んだ本を記録する小さな Web アプリを作って。' },
    { title: 'リマインダーを設定', prompt: '平日の朝 9 時に、短いブリーフィングを送って。' },
  ],
})

export const installedSkills = installedSkillData.skills

export const files: Record<string, string> = {
  ...workspaceTemplate,
  ...installedSkillData.files,
  ...t({
    en: {
      '/data/README.md': '# My workspace\n\nA little space for ideas, research, and things worth remembering.\n',
      '/data/weekly-plan.md': '# A thoughtful week\n\n- [ ] Finish the reading tracker prototype\n- [ ] Read three great articles\n- [x] Protect four mornings for deep work\n',
      '/data/research-notes.md': '# Personal AI\n\nUseful assistants remember context, work with your tools, and help you turn ideas into something real.\n',
      '/data/reading-list.csv': 'title,category,status\nDesigning with AI,Design,Reading\nBuilding reliable agents,Engineering,To read\n',
    },
    zh: {
      '/data/README.md': '# 我的工作区\n\n存放想法、研究和值得记住的事。\n',
      '/data/weekly-plan.md': '# 从容的一周\n\n- [ ]完成阅读清单原型\n- [ ]读三篇好文章\n- [x]留出四个上午做深度工作\n',
      '/data/research-notes.md': '# 个人AI\n\n有用的助手会记住上下文、使用你的工具，帮你把想法变成实际的东西。\n',
      '/data/reading-list.csv': 'title,category,status\n与AI一起设计,设计,在读\n构建可靠的智能体,工程,待读\n',
    },
    ja: {
      '/data/README.md': '# マイワークスペース\n\nアイデアやリサーチ、覚えておきたいことのための小さな場所。\n',
      '/data/weekly-plan.md': '# ていねいな一週間\n\n- [ ] 読書トラッカーの試作を仕上げる\n- [ ] 良い記事を 3 本読む\n- [x] 午前中 4 回をディープワークにあてる\n',
      '/data/research-notes.md': '# パーソナル AI\n\n役立つアシスタントは文脈を覚え、あなたのツールと連携し、アイデアを形にする手助けをします。\n',
      '/data/reading-list.csv': 'title,category,status\nAI とデザイン,デザイン,読書中\n信頼できるエージェントの作り方,エンジニアリング,これから読む\n',
    },
  }),
}
export const directories = new Set(['/data/skills', '/data/memory'])
for (const { path, name } of folders) {
  directories.add(path)
  files[`${path}/README.md`] = t({
    en: `# ${name}\n\nAn example project that lives in this browser tab.\n`,
    zh: `# ${name}\n\n只存在于这个浏览器标签页里的示例项目。\n`,
    ja: `# ${name}\n\nこのブラウザータブの中だけにあるサンプルプロジェクトです。\n`,
  })
}
files['/data/reading-tracker/src/import.ts'] = `import { parse } from './csv'
import type { ReadingItem } from './types'

export function importCsv(text: string): ReadingItem[] {
  return parse(text)
    .filter((row) => row.title?.trim())
    .map((row) => ({ ...row, status: row.status || 'to-read' }))
}
`
files['/data/reading-tracker/src/types.ts'] = `export interface ReadingItem {
  title: string
  category: string
  status: 'to-read' | 'reading' | 'finished'
}
`
