import { files, hoursAgo, sessions, user } from './data'
import { demoText as t } from './locale'

interface Message { id: number; type: string; [key: string]: unknown }
export interface Turn {
  id: string
  turn_id: string
  turn_position: number
  role: 'user' | 'assistant'
  timestamp: string
  text?: string
  messages?: Message[]
  [key: string]: unknown
}

type Step = Omit<Message, 'id'>
type Exchange = readonly [prompt: string, ...steps: Step[]]

const text = (content: string): Step => ({ type: 'text', content })
const tool = (name: string, input: unknown, output: unknown, extra: object = {}): Step => ({
  type: 'tool', name, tool_call_id: `${name}-demo`, input, output, running: false, ...extra,
})

/** A generated interface: the product renders a fenced `spec` block of JSON patches. */
function spec(root: string, state: Record<string, unknown>, elements: Record<string, object>): string {
  const patches = [
    { op: 'add', path: '/root', value: root },
    ...Object.entries(state).map(([key, value]) => ({ op: 'add', path: `/state/${key}`, value })),
    ...Object.entries(elements).map(([key, value]) => ({ op: 'add', path: `/elements/${key}`, value: { children: [], ...value } })),
  ]
  return `\`\`\`spec\n${patches.map((patch) => JSON.stringify(patch)).join('\n')}\n\`\`\``
}

const state = (path: string) => ({ $state: `/${path}` })
const bind = (path: string) => ({ $bindState: `/${path}` })
const math = (op: string, a: unknown, b: unknown) => ({ $math: op, a, b })
const number = (value: unknown, digits = 0) => ({ $format: 'number', value, options: { maximumFractionDigits: digits } })
const usd = (value: unknown) => ({
  $format: 'currency', locale: 'en-US', currency: 'USD', value, options: { maximumFractionDigits: 0 },
})

const hoursUnit = t({ en: ' h', zh: '小时', ja: '時間' })
const deepHours = math('multiply', state('days'), state('hours'))
const weekPlanner = spec('card', { days: '4', hours: 3 }, {
  card: {
    type: 'Card',
    props: {
      title: t({ en: 'This week’s time budget', zh: '本周时间预算', ja: '今週の時間配分' }),
      badge: t({ en: 'Draft', zh: '草稿', ja: '下書き' }), badgeTone: 'neutral',
    },
    children: ['controls', 'line', 'result'],
  },
  controls: { type: 'Stack', props: { gap: 'md' }, children: ['days', 'hours'] },
  days: {
    type: 'Segmented',
    props: {
      label: t({ en: 'Protected mornings', zh: '留给专注的上午', ja: '集中にあてる午前' }), value: bind('days'),
      options: ['3', '4', '5'].map((value) => ({ value, label: t({ en: `${value} days`, zh: `${value}天`, ja: `${value} 日` }) })),
    },
  },
  hours: {
    type: 'Slider',
    props: { label: t({ en: 'Hours each morning', zh: '每个上午的时长', ja: '1 回あたりの時間' }), value: bind('hours'), min: 1, max: 4, step: 0.5, unit: hoursUnit.trim() },
  },
  line: { type: 'Separator', props: {} },
  result: { type: 'Grid', props: { columns: '2' }, children: ['deep', 'rest'] },
  deep: {
    type: 'Metric',
    props: {
      label: t({ en: 'Deep work', zh: '深度工作', ja: 'ディープワーク' }), value: { $concat: [number(deepHours, 1), hoursUnit] },
      sub: t({ en: 'Reading tracker first', zh: '优先完成阅读清单', ja: '読書トラッカーを優先' }),
    },
  },
  rest: {
    type: 'Metric',
    props: {
      label: t({ en: 'Everything else', zh: '其余安排', ja: 'それ以外' }), value: { $concat: [number(math('subtract', 40, deepHours), 1), hoursUnit] },
      sub: t({ en: 'In a 40-hour week', zh: '按每周40小时计', ja: '週 40 時間のうち' }),
    },
  },
})

const hostingCalculator = spec('card', { server: '12', months: 12 }, {
  card: {
    type: 'Card',
    props: {
      title: t({ en: 'Hosting estimate', zh: '托管费用估算', ja: 'ホスティング費用の目安' }),
      description: t({ en: 'Example prices · USD', zh: '示例价格 · 美元', ja: '例としての価格 · USD' }),
      badge: t({ en: 'Estimate', zh: '估算', ja: '目安' }), badgeTone: 'info',
    },
    children: ['server', 'months', 'line', 'result'],
  },
  server: {
    type: 'Segmented',
    props: {
      label: t({ en: 'Server size', zh: '服务器规格', ja: 'サーバーの規模' }), value: bind('server'),
      options: [['12', '2 vCPU'], ['24', '4 vCPU'], ['48', '8 vCPU']].map(([value, label]) => ({ value, label })),
    },
  },
  months: {
    type: 'Slider',
    props: { label: t({ en: 'Period', zh: '时长', ja: '期間' }), value: bind('months'), min: 1, max: 24, step: 1, unit: t({ en: 'months', zh: '个月', ja: 'か月' }) },
  },
  line: { type: 'Separator', props: {} },
  result: { type: 'Grid', props: { columns: '2' }, children: ['monthly', 'total'] },
  monthly: { type: 'Metric', props: { label: t({ en: 'Per month', zh: '每月', ja: '月額' }), value: usd(math('multiply', state('server'), 1)), sub: t({ en: 'Server only', zh: '仅服务器', ja: 'サーバーのみ' }) } },
  total: { type: 'Metric', props: { label: t({ en: 'Total', zh: '合计', ja: '合計' }), value: usd(math('multiply', state('months'), state('server'))), sub: t({ en: 'Model usage billed separately', zh: '模型用量另计', ja: 'モデル利用料は別途' }) } },
})

const importDiff = `--- a/src/import.ts
+++ b/src/import.ts
@@ -2,5 +2,7 @@
 import type { ReadingItem } from './types'
 
 export function importCsv(text: string): ReadingItem[] {
   return parse(text)
+    .filter((row) => row.title?.trim())
+    .map((row) => ({ ...row, status: row.status || 'to-read' }))
 }
`

const typeBlock = "```typescript\ninterface ReadingItem {\n  title: string\n  category: string\n  status: 'to-read' | 'reading' | 'finished'\n}\n```"

const memoryResults = (rows: string[]) => ({ results: rows.map((memory, i) => ({ id: `memory-${i}`, memory, score: 0.94 - i * 0.05 })) })

const notesInChinese: Exchange = [
  '帮我整理一下项目笔记，列出下一步。',
  tool('read', { path: '/data/research-notes.md' }, { content: files['/data/research-notes.md'] }),
  text('目前有三个值得推进的方向：\n\n1. **阅读清单**：先完成标题、分类和阅读状态。\n2. **研究笔记**：把参考资料与结论放在一起。\n3. **每周回顾**：保留进展、问题和下一步。\n\n建议今天先做一个能用的阅读清单原型。笔记已经放进工作区，可以在右侧面板的「文件」里查看。'),
]
const posterIdeas: Exchange = [
  'Three poster ideas for the spring fair, please. Keep them simple.',
  text('1. **One big tulip.** A single flower fills the page, with the date set along its stem.\n2. **The long table.** A top-down view of one shared table. Each plate is a stall.\n3. **Paper windows.** Cut-paper shapes that open to show music, food, and crafts.\n\nI’d start with the long table. It explains the fair at a glance and still works as a small flyer.'),
]

const scripts: Record<string, Exchange[]> = {
  'session-week': [[
    t({
      en: 'Help me make space for what matters this week.',
      zh: '帮我安排一下，把这周的时间留给重要的事。',
      ja: '今週は、大事なことに時間を使えるようにしたい。',
    }),
    tool('search_memory', { query: t({ en: 'priorities this week', zh: '本周重点', ja: '今週の優先事項' }) }, memoryResults(t({
      en: ['Mornings are for deep work', 'The reading tracker is this week’s main project', 'Likes a walk after lunch'],
      zh: ['上午留给深度工作', '阅读清单是这周的主要项目', '午饭后喜欢散步'],
      ja: ['午前中はディープワークにあてる', '今週のメインは読書トラッカー', '昼食後に散歩をする'],
    }))),
    tool('write', { path: '/data/weekly-plan.md', content: files['/data/weekly-plan.md'] }, { summary: '/data/weekly-plan.md' }),
    text(`${t({
      en: 'I kept four mornings free for **deep work** on the reading tracker. Adjust it until it fits:',
      zh: '我留出四个上午做**深度工作**，优先推进阅读清单。可以直接调整：',
      ja: '読書トラッカーの**ディープワーク**に、午前を 4 回分あけました。自由に調整してください。',
    })}\n\n${weekPlanner}\n\n${t({
      en: 'I saved the plan to [weekly-plan.md](/data/weekly-plan.md) and will check in with you on Friday.',
      zh: '计划已保存到[weekly-plan.md](/data/weekly-plan.md)，周五我会再来和你回顾。',
      ja: '計画は [weekly-plan.md](/data/weekly-plan.md) に保存しました。金曜日にまた声をかけます。',
    })}`),
  ]],
  'session-assistants': [[
    t({
      en: 'What makes a personal AI assistant useful over time?',
      zh: '个人AI助手要怎样才能越用越有用？',
      ja: 'パーソナル AI アシスタントが長く役立つ条件って何だろう？',
    }),
    tool('web_search', { query: t({ en: 'personal AI assistant long-term memory', zh: '个人AI助手 长期记忆', ja: 'パーソナル AI 長期記憶' }) }, {
      results: t({
        en: [['Designing assistants that remember', 'Why continuity matters more than one clever answer.'], ['Small workflows people trust', 'Notes on inspectable, reversible automation.']],
        zh: [['设计会记住你的助手', '为什么连续性比一次聪明的回答更重要。'], ['让人放心的小型工作流', '关于可检查、可撤销的自动化。']],
        ja: [['覚えていてくれるアシスタントの設計', '一度の名回答より、継続性が大切な理由。'], ['信頼できる小さなワークフロー', '確認でき、やり直せる自動化について。']],
      }).map(([title, description], i) => ({ title, description, url: `https://example.com/notes/${i + 1}` })),
    }),
    tool('write', { path: '/data/research-notes.md', content: files['/data/research-notes.md'] }, { summary: '/data/research-notes.md' }),
    text(t({
      en: 'Three things matter more than raw model quality:\n\n| What | Why it compounds |\n| --- | --- |\n| **Memory** | Past decisions don’t need explaining twice |\n| **Tools** | Advice turns into finished work |\n| **A workspace** | Every project keeps its files and history |\n\nThe common thread is continuity. I saved an outline to [research-notes.md](/data/research-notes.md), ready for more sources.',
      zh: '有三件事比模型本身更重要：\n\n| 要素 | 为什么会越用越好 |\n| --- | --- |\n| **记忆** | 做过的决定不用再解释一遍 |\n| **工具** | 建议能直接变成完成的工作 |\n| **工作区** | 每个项目都留有文件和历史 |\n\n它们的共同点是连续性。提纲已保存到[research-notes.md](/data/research-notes.md)，可以继续补充资料。',
      ja: 'モデルの性能より大切なことが 3 つあります。\n\n| 要素 | 積み重なる理由 |\n| --- | --- |\n| **メモリ** | 決めたことを二度説明しなくていい |\n| **ツール** | アドバイスがそのまま成果になる |\n| **ワークスペース** | プロジェクトごとにファイルと履歴が残る |\n\n共通点は継続性です。アウトラインは [research-notes.md](/data/research-notes.md) に保存しました。',
    })),
  ]],
  'session-tracker': [[
    t({
      en: 'Help me sketch a simple reading tracker.',
      zh: '帮我设计一个简单的阅读清单。',
      ja: 'シンプルな読書トラッカーの設計を手伝って。',
    }),
    tool('write', { path: '/data/reading-tracker/src/types.ts', content: files['/data/reading-tracker/src/types.ts'] }, { summary: '/data/reading-tracker/src/types.ts' }),
    tool('exec', { command: 'pnpm test', description: t({ en: 'Run the tests', zh: '运行测试', ja: 'テストを実行' }) }, { stdout: ' ✓ src/import.test.ts (4 tests)\n\n Test Files  1 passed (1)\n      Tests  4 passed (4)\n', exit_code: 0 }),
    text(t({
      en: `Three fields are enough to start:\n\n${typeBlock}\n\nI added a sample list in [reading-list.csv](/data/reading-list.csv), and the tests pass. Next I’d build the list view.`,
      zh: `先用三个字段就够了：\n\n${typeBlock}\n\n示例清单放在[reading-list.csv](/data/reading-list.csv)，测试已通过。下一步建议做列表页面。`,
      ja: `まずは 3 つのフィールドで十分です。\n\n${typeBlock}\n\nサンプルは [reading-list.csv](/data/reading-list.csv) に入れ、テストも通りました。次は一覧画面を作りましょう。`,
    })),
  ]],
  'session-journal': [[
    t({
      en: 'Give me an idea for a small creative project.',
      zh: '给我一个小型创意项目的点子。',
      ja: '小さなクリエイティブプロジェクトのアイデアがほしい。',
    }),
    text(t({
      en: 'Try a **seven-day observation journal**. Each day, take one ordinary detail, like a shadow, a line of conversation, or a train window, and write three sentences about it.\n\n> Today’s prompt: what did you almost walk past without noticing?\n\nKeep the entries here. At the end of the week we’ll shape them into a short story.',
      zh: '试试**七天观察日记**。每天选一个平常的细节，比如一道影子、一句对话、一扇车窗，写三句话。\n\n> 今天的题目：有什么是你差点没注意到就走过去的？\n\n把日记写在这里，周末我们一起把它整理成一个小故事。',
      ja: '**7 日間の観察日記**はどうでしょう。毎日ひとつ、影や会話のひとこと、電車の窓など、何気ないものを選んで 3 文で書きます。\n\n> 今日のお題：気づかずに通り過ぎそうになったものは？\n\nここに書きためて、週末に短い物語へまとめましょう。',
    })),
  ]],
  'session-brief': [[
    t({
      en: 'Every weekday at 9, send me a short brief.',
      zh: '每个工作日早上9点，给我发一份简短的简报。',
      ja: '平日の朝 9 時に、短いブリーフィングを送って。',
    }),
    tool('create_schedule', { name: t({ en: 'Morning brief', zh: '早间简报', ja: '朝のブリーフィング' }), pattern: '0 9 * * 1-5' }, { id: 'schedule-brief', enabled: true }),
    text(t({
      en: 'Done. Here’s today’s:\n\n- **Focus:** finish the reading tracker prototype before lunch.\n- **Waiting on you:** approve the outline in [research-notes.md](/data/research-notes.md).\n- **Later:** one free hour at 16:00, good for reading.\n\nThe next one arrives tomorrow at 9:00.',
      zh: '设置好了。这是今天的：\n\n- **重点：**午饭前完成阅读清单原型。\n- **等你处理：**确认[research-notes.md](/data/research-notes.md)里的提纲。\n- **晚些时候：**16:00有一小时空闲，适合阅读。\n\n下一份明天9:00送达。',
      ja: '設定しました。今日の分はこちらです。\n\n- **集中：**昼までに読書トラッカーの試作を仕上げる。\n- **確認待ち：**[research-notes.md](/data/research-notes.md) のアウトライン。\n- **あとで：**16:00 に 1 時間の空き。読書にどうぞ。\n\n次は明日の 9:00 に届きます。',
    })),
  ]],
  'session-import': [[
    t({
      en: 'The import keeps creating rows with no title. Can you fix it?',
      zh: '导入时总会多出没有标题的行，能修一下吗？',
      ja: 'インポートするとタイトルのない行ができてしまう。直せる？',
    }),
    tool('read', { path: '/data/reading-tracker/src/import.ts' }, { content: files['/data/reading-tracker/src/import.ts'] }),
    tool('edit', { path: '/data/reading-tracker/src/import.ts' }, { summary: '/data/reading-tracker/src/import.ts' }, { diff: importDiff }),
    tool('exec', { command: 'pnpm test', description: t({ en: 'Run the tests', zh: '运行测试', ja: 'テストを実行' }) }, { stdout: ' ✓ src/import.test.ts (6 tests)\n\n Test Files  1 passed (1)\n      Tests  6 passed (6)\n', exit_code: 0 }),
    text(t({
      en: 'Fixed. Blank lines at the end of the file were parsed as rows. The import now skips any row without a title, and a missing status becomes `to-read`. I added two tests, and all six pass.',
      zh: '修好了。文件末尾的空行之前会被当成数据。现在没有标题的行会被跳过，缺少状态时默认为`to-read`。新增了两个测试，六个全部通过。',
      ja: '直しました。ファイル末尾の空行が行として読み込まれていました。タイトルのない行は読み飛ばし、状態がなければ `to-read` になります。テストを 2 件追加し、6 件すべて通っています。',
    })),
  ]],
  'session-hosting': [[
    t({
      en: 'Roughly what would it cost to host this myself for a year?',
      zh: '如果自己托管，一年大概要花多少钱？',
      ja: '自分でホスティングすると、1 年でだいたいいくらかかる？',
    }),
    text(`${t({
      en: 'It depends mostly on server size. These are example prices, so swap in your provider’s:',
      zh: '主要取决于服务器规格。下面用的是示例价格，可以换成你的服务商报价：',
      ja: 'おもにサーバーの規模で決まります。例としての価格なので、契約先の料金に置き換えてください。',
    })}\n\n${hostingCalculator}`),
  ]],
  'session-notes': [t({ en: notesInChinese, zh: posterIdeas, ja: notesInChinese })],
  'session-digest': [[
    t({
      en: 'Can you prepare a weekly research digest?',
      zh: '能整理一份每周研究摘要吗？',
      ja: '週間リサーチダイジェストをまとめてくれる？',
    }),
    tool('read', { path: '/data/research-notes.md' }, { content: files['/data/research-notes.md'] }),
    text(t({
      en: '**Worth keeping**\n- Useful assistants connect memory with action.\n- Small, inspectable workflows are easier to trust.\n- A shared workspace keeps research next to the work.\n\n**Next week**\n- Pick one idea and build a tiny prototype.\n- Write down what you learn.',
      zh: '**值得记下**\n- 有用的助手能把记忆和行动连起来。\n- 小而可检查的工作流更让人放心。\n- 共用工作区让研究紧挨着实际工作。\n\n**下周**\n- 选一个想法，做个小原型。\n- 写下学到的东西。',
      ja: '**残しておきたい気づき**\n- 役立つアシスタントは、メモリと行動をつなげている。\n- 小さくて中身の見えるワークフローは信頼しやすい。\n- 共有ワークスペースがあると、リサーチが仕事のすぐそばにある。\n\n**来週**\n- アイデアをひとつ選び、小さな試作を作る。\n- 学んだことを書き留める。',
    })),
  ]],
}

const histories = new Map<string, Turn[]>()

export function conversation(sessionId: string): Turn[] {
  const known = histories.get(sessionId)
  if (known) return known
  const at = sessions.find(({ id }) => id === sessionId)?.updated_at ?? hoursAgo(0)
  const turns = (scripts[sessionId] ?? []).flatMap(([prompt, ...steps], index): Turn[] => {
    const base = { turn_id: `${sessionId}-t${index}`, timestamp: at }
    return [
      { ...base, id: `${sessionId}-u${index}`, turn_position: index * 2 + 1, role: 'user', text: prompt, platform: 'local', sender_user_id: user.id, sender_display_name: user.display_name },
      { ...base, id: `${sessionId}-a${index}`, turn_position: index * 2 + 2, role: 'assistant', messages: steps.map((step, i) => ({ ...step, id: i + 1, ...(step.tool_call_id ? { tool_call_id: `${sessionId}-${index}-${i}` } : {}) }) as Message) },
    ]
  })
  histories.set(sessionId, turns)
  return turns
}
