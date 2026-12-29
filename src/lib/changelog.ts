// Changelog content for /changelog — what shipped in Memoh, entry by entry.
//
// Self-contained like src/lib/guides.ts: UI strings and entries live here
// (keyed by locale) so the changelog never conflicts with in-flight locale-file
// work and can be moved out as a unit later.
//
// Instabox-style granularity: one entry per user-visible feature, several
// entries may share a release date. Distilled from the release notes of
// github.com/felinics/Memoh (v0.1.0 … v1.0.3) plus launches announced on the
// blog. Newest first.

export const changelogLocales = ['en', 'zh', 'ja'] as const
export type ChangelogLocale = (typeof changelogLocales)[number]

type Localized = Record<ChangelogLocale, string>

const resolveLocale = (locale: string): ChangelogLocale =>
  (changelogLocales as readonly string[]).includes(locale) ? (locale as ChangelogLocale) : 'en'

// ---------------------------------------------------------------------------
// UI strings
// ---------------------------------------------------------------------------

const ui = {
  seoTitle: { en: 'Memoh Changelog', zh: 'Memoh 更新日志', ja: 'Memoh 更新履歴' },
  seoDescription: {
    en: 'Everything that shipped in Memoh since January 2026: new channels, the desktop app, cloud computers, and the road to 1.0.',
    zh: 'Memoh 自 2026 年 1 月以来的所有更新：新渠道、桌面应用、云电脑，以及走到 1.0 的路。',
    ja: '2026 年 1 月以降の Memoh のすべての更新：新しいチャンネル、デスクトップアプリ、クラウドコンピューター、そして 1.0 への道のり。',
  },
  title: { en: 'Changelog', zh: '更新日志', ja: '更新履歴' },
  subtitle: {
    en: 'What shipped in Memoh, from the first commit to now.',
    zh: '从第一条提交到现在，Memoh 发布过的每一步。',
    ja: '最初のコミットから現在まで、Memoh がリリースしてきたすべて。',
  },
  categoriesLabel: { en: 'Filter by area', zh: '按领域筛选', ja: 'カテゴリで絞り込む' },
  allCategories: { en: 'All', zh: '全部', ja: 'すべて' },
  timeLabel: { en: 'Filter by time', zh: '按时间筛选', ja: '期間で絞り込む' },
  allTime: { en: 'All time', zh: '全部时间', ja: 'すべての期間' },
  emptyFilter: {
    en: 'No entries match this filter yet.',
    zh: '这个筛选下还没有条目。',
    ja: 'この条件に一致する項目はまだありません。',
  },
  release: { en: 'Release notes', zh: '发布说明', ja: 'リリースノート' },
  readPost: { en: 'Read the post', zh: '阅读博客', ja: 'ブログを読む' },
  followOnGitHub: {
    en: 'Full release notes live on GitHub.',
    zh: '完整的发布说明在 GitHub 上。',
    ja: '完全なリリースノートは GitHub にあります。',
  },
  viewReleases: { en: 'View all releases', zh: '查看全部版本', ja: 'すべてのリリースを見る' },
} satisfies Record<string, Localized>

export type ChangelogUiKey = keyof typeof ui

export const getChangelogUi = (locale: string) => {
  const resolved = resolveLocale(locale)
  return (key: ChangelogUiKey) => ui[key][resolved]
}

// ---------------------------------------------------------------------------
// Tags — product areas, instabox-style
// ---------------------------------------------------------------------------

const tags = {
  milestone: { en: 'Milestone', zh: '里程碑', ja: 'マイルストーン' },
  cloud: { en: 'Cloud', zh: '云端', ja: 'クラウド' },
  desktop: { en: 'Desktop', zh: '桌面端', ja: 'デスクトップ' },
  web: { en: 'Web', zh: '网页端', ja: 'Web' },
  channels: { en: 'Channels', zh: '渠道', ja: 'チャンネル' },
  agents: { en: 'Agents', zh: 'Agent', ja: 'エージェント' },
  workspace: { en: 'Workspace', zh: '工作区', ja: 'ワークスペース' },
  models: { en: 'Models', zh: '模型', ja: 'モデル' },
} satisfies Record<string, Localized>

export type ChangelogTagId = keyof typeof tags

const tagIds = Object.keys(tags) as ChangelogTagId[]

export const isChangelogTagId = (value: unknown): value is ChangelogTagId =>
  typeof value === 'string' && (tagIds as string[]).includes(value)

export const getChangelogTags = (locale: string): { id: ChangelogTagId; label: string }[] => {
  const resolved = resolveLocale(locale)
  return tagIds.map((id) => ({ id, label: tags[id][resolved] }))
}

// ---------------------------------------------------------------------------
// Time filter — years come from the entries; 2027 is reserved so the chip is
// already there when January lands
// ---------------------------------------------------------------------------

const reservedYears = [2027]

export const getChangelogYears = (): number[] => {
  const years = new Set<number>(reservedYears)
  for (const entry of entries) years.add(Number(entry.date.slice(0, 4)))
  return [...years].sort((a, b) => b - a)
}

/** Months (1-12) that have entries in the given year, ascending. */
export const getChangelogMonths = (year: number): number[] => {
  const months = new Set<number>()
  for (const entry of entries) {
    if (Number(entry.date.slice(0, 4)) === year) months.add(Number(entry.date.slice(5, 7)))
  }
  return [...months].sort((a, b) => a - b)
}

// ---------------------------------------------------------------------------
// Entries — one per user-visible change; several may share a release date
// ---------------------------------------------------------------------------

type ChangelogEntrySource = {
  /** Anchor id, stable once published. */
  id: string
  /** ISO date (YYYY-MM-DD) the change shipped. */
  date: string
  tags: readonly ChangelogTagId[]
  /** GitHub release tag; renders a release-notes link. */
  version?: string
  /** Internal blog path; renders a read-the-post link. */
  blog?: string
  title: Localized
  summary: Localized
  highlights?: readonly Localized[]
}

const entries: readonly ChangelogEntrySource[] = [
  // --- 2026-12-22 · Memoh 1.5 -------------------------------------------
  {
    id: 'memoh-1-5',
    date: '2026-12-22',
    tags: ['milestone', 'web'],
    blog: '/blogs/memoh-1-5',
    title: { en: 'Memoh 1.5', zh: 'Memoh 1.5', ja: 'Memoh 1.5' },
    summary: {
      en: 'The first major release since 1.0. Bots can now answer with interfaces you can use, every Bot has a face of its own, and your teammates can join you.',
      zh: '1.0 之后的第一个大版本。Bot 现在可以用可操作的界面来回答问题，每个 Bot 都有了自己的形象，你的队友也可以加入进来。',
      ja: '1.0 以来初のメジャーリリース。Bot は操作できるインターフェースで答えられるようになり、各 Bot が自分の顔を持ち、チームメイトも参加できます。',
    },
    highlights: [
      {
        en: 'Answers you can work in: sliders, forms and live calculators rendered right inside the conversation.',
        zh: '可以直接操作的回答：滑块、表单和实时计算器直接渲染在对话里。',
        ja: '操作できる回答：スライダー、フォーム、ライブ計算機が会話の中にそのまま表示されます。',
      },
      {
        en: 'A face for every Bot, so a sidebar full of agents stays legible.',
        zh: '每个 Bot 都有自己的形象，一侧栏的 Agent 一眼就能认出来。',
        ja: 'すべての Bot に顔が付き、サイドバーに並ぶエージェントがひと目で分かります。',
      },
      {
        en: 'Room for your team: teammates can join and work with the same Bots.',
        zh: '为团队留出位置：队友可以加入，与同一批 Bot 协作。',
        ja: 'チームのための空間：チームメイトが参加し、同じ Bot と一緒に働けます。',
      },
    ],
  },

  // --- 2026-12-08 · v1.0.3 ----------------------------------------------
  {
    id: 'generative-answers',
    date: '2026-12-08',
    tags: ['web', 'agents'],
    version: 'v1.0.3',
    title: {
      en: 'Answers become interfaces',
      zh: '回答变成界面',
      ja: '回答がインターフェースに',
    },
    summary: {
      en: 'Conversations gain inline generative UI: the agent can build small interfaces and draw on a declarative SVG canvas right inside its reply.',
      zh: '对话里有了行内生成式界面：Agent 可以在回复里直接搭出小界面，或在声明式 SVG 画板上作图。',
      ja: '会話にインライン生成 UI が登場：エージェントが返信の中に小さなインターフェースを組み立てたり、宣言的 SVG キャンバスに描画したりできます。',
    },
  },
  {
    id: 'document-previews',
    date: '2026-12-08',
    tags: ['workspace', 'web'],
    version: 'v1.0.3',
    title: {
      en: 'PDF and DOCX previews',
      zh: 'PDF 与 DOCX 预览',
      ja: 'PDF・DOCX プレビュー',
    },
    summary: {
      en: 'The workspace file viewer and the attachment panel preview PDF and DOCX documents in place — no download needed.',
      zh: '工作区文件查看器与附件面板可以原地预览 PDF 和 DOCX 文档，不用再下载。',
      ja: 'ワークスペースのファイルビューアーと添付パネルで、PDF と DOCX をその場でプレビュー。ダウンロード不要です。',
    },
  },
  {
    id: 'new-launch-screen',
    date: '2026-12-08',
    tags: ['web'],
    version: 'v1.0.3',
    title: {
      en: 'A launch screen that tells the truth',
      zh: '说实话的启动画面',
      ja: '正直なローディング画面',
    },
    summary: {
      en: 'The loading screen is rebuilt with a progress line, a hint when things are slow, and a proper failure state instead of an endless spinner.',
      zh: '启动加载画面重做：有进度线、加载慢时的提示，失败时也有明确状态，不再是转不完的圈。',
      ja: 'ローディング画面を刷新：進捗ライン、遅いときのヒント、そして明確な失敗状態。終わらないスピナーはもうありません。',
    },
  },
  {
    id: 'faster-first-paint',
    date: '2026-12-08',
    tags: ['web'],
    version: 'v1.0.3',
    title: {
      en: 'Faster first paint',
      zh: '更快的首屏',
      ja: '初期表示の高速化',
    },
    summary: {
      en: 'The login page no longer waits for the chat code to download, and panels and language packs load on demand.',
      zh: '登录页不再等待聊天界面代码下载完成，面板与语言包改为按需加载。',
      ja: 'ログインページはチャットコードのダウンロードを待たず、パネルと言語パックはオンデマンドで読み込まれます。',
    },
  },
  {
    id: 'provider-errors-verbatim',
    date: '2026-12-08',
    tags: ['models'],
    version: 'v1.0.3',
    title: {
      en: 'Provider errors, verbatim',
      zh: '服务商报错原样可见',
      ja: 'プロバイダーエラーをそのまま表示',
    },
    summary: {
      en: 'When a model provider fails, Memoh passes the upstream error through and shows it — so you can tell a bad key from a rate limit at a glance.',
      zh: '模型服务商出错时，上游报错原样透传并展示：是密钥错了还是被限流，一眼就能分辨。',
      ja: 'モデルプロバイダーの障害時、上流のエラーをそのまま表示。キーの問題かレート制限か、ひと目で分かります。',
    },
  },

  // --- 2026-11-08 · v1.0.2 ----------------------------------------------
  {
    id: 'schedule-reminders',
    date: '2026-11-08',
    tags: ['agents', 'channels'],
    version: 'v1.0.2',
    title: {
      en: 'Scheduled tasks can remind you',
      zh: '定时任务会提醒你了',
      ja: '定期タスクのリマインダー',
    },
    summary: {
      en: 'Each scheduled task can notify you when it runs — in the app, or through the IM channels you have connected.',
      zh: '每个定时任务都可以在运行时提醒你：走应用内通知，或你已接入的 IM 渠道。',
      ja: '各定期タスクが実行時に通知できます。アプリ内でも、接続済みの IM チャンネル経由でも。',
    },
  },
  {
    id: 'claude-code-quota',
    date: '2026-11-08',
    tags: ['agents'],
    version: 'v1.0.2',
    title: {
      en: 'Claude Code signs in, quota visible',
      zh: 'Claude Code 登录可见额度',
      ja: 'Claude Code ログインと残り枠の表示',
    },
    summary: {
      en: 'Claude Code accounts sign in inside the workspace, and the remaining quota shows right there.',
      zh: 'Claude Code 账号在工作区内完成登录，剩余额度就显示在旁边。',
      ja: 'Claude Code アカウントはワークスペース内でログインし、残り枠がその場に表示されます。',
    },
  },
  {
    id: 'edit-in-place',
    date: '2026-11-08',
    tags: ['web'],
    version: 'v1.0.2',
    title: {
      en: 'Edit your messages in place',
      zh: '消息原位编辑',
      ja: 'メッセージをその場で編集',
    },
    summary: {
      en: 'Edit a sent message where it sits, with smooth repositioning on save and retry. The composer also lets you pick which key sends.',
      zh: '已发送的消息可以原地编辑，保存与重试时平滑定位。输入框还支持自己选发送键。',
      ja: '送信済みメッセージをその場で編集でき、保存とリトライ時はスムーズに位置調整。送信キーも選べます。',
    },
  },

  // --- 2026-11-01 · v1.0.1 — Memoh 1.0 -----------------------------------
  {
    id: 'memoh-1-0',
    date: '2026-11-01',
    tags: ['milestone'],
    version: 'v1.0.1',
    title: { en: 'Memoh 1.0', zh: 'Memoh 1.0', ja: 'Memoh 1.0' },
    summary: {
      en: 'The first stable major release — ten months after the first commit.',
      zh: '第一个正式大版本，距第一条提交十个月。',
      ja: '最初の安定版メジャーリリース。最初のコミットから 10 か月。',
    },
  },
  {
    id: 'unread-and-notifications',
    date: '2026-11-01',
    tags: ['web'],
    version: 'v1.0.1',
    title: {
      en: 'Unread sessions and system notifications',
      zh: '会话未读与系统通知',
      ja: 'セッションの未読とシステム通知',
    },
    summary: {
      en: 'Sessions track an unread state, and finished work can raise a system notification so you do not have to keep the tab open.',
      zh: '会话有了未读状态，完成的工作可以弹系统通知 —— 不用一直盯着标签页。',
      ja: 'セッションが未読状態を持ち、完了した作業はシステム通知でお知らせ。タブを開きっぱなしにする必要はありません。',
    },
  },
  {
    id: 'add-to-home-screen',
    date: '2026-11-01',
    tags: ['web'],
    version: 'v1.0.1',
    title: {
      en: 'Add Memoh to your home screen',
      zh: '添加到手机主屏幕',
      ja: 'ホーム画面に追加',
    },
    summary: {
      en: 'With a PWA manifest and icons, Memoh installs to your phone home screen and opens like a native app.',
      zh: '有了 PWA manifest 与图标，Memoh 可以装到手机主屏幕，像原生应用一样打开。',
      ja: 'PWA マニフェストとアイコンにより、Memoh をスマートフォンのホーム画面に追加して、ネイティブアプリのように開けます。',
    },
  },
  {
    id: 'models-dev-import',
    date: '2026-11-01',
    tags: ['models'],
    version: 'v1.0.1',
    title: {
      en: 'Import models from models.dev',
      zh: '从 models.dev 导入模型',
      ja: 'models.dev からモデルをインポート',
    },
    summary: {
      en: 'The server manages a models.dev catalog, so adding a model is picking it from a list instead of typing its parameters by hand.',
      zh: '服务端托管 models.dev 目录：加模型变成从列表里挑，而不是手填参数。',
      ja: 'サーバーが models.dev カタログを管理。モデルの追加はパラメータの手入力ではなく、リストから選ぶだけに。',
    },
  },
  {
    id: 'in-run-compaction',
    date: '2026-11-01',
    tags: ['agents'],
    version: 'v1.0.1',
    title: {
      en: 'Long sessions, compacted in place',
      zh: '长会话原位压缩',
      ja: '長いセッションをその場で圧縮',
    },
    summary: {
      en: 'Compaction now happens inside a run at step boundaries, with history checkpoints instead of overlays — and it reuses the provider prefix cache, so it is cheap.',
      zh: '压缩改在 run 内的步骤边界进行，用 history checkpoint 取代覆盖层，还能复用服务商的前缀缓存，又快又省。',
      ja: '圧縮は実行中のステップ境界で行われ、オーバーレイの代わりに履歴チェックポイントを使用。プロバイダーのプレフィックスキャッシュも再利用するため低コストです。',
    },
  },
  {
    id: 'markdown-publishing',
    date: '2026-11-01',
    tags: ['agents', 'web'],
    version: 'v1.0.1',
    title: {
      en: 'Publish files straight from Markdown',
      zh: '用 Markdown 引用直接发布文件',
      ja: 'Markdown からファイルを直接配信',
    },
    summary: {
      en: 'Agents publish images and files by referencing them in Markdown — the file lands in the chat, not in a path you have to go find.',
      zh: 'Agent 在 Markdown 里引用图片和文件就能发布出来，文件直接出现在聊天里，而不是一个要你自己去找的路径。',
      ja: 'エージェントは Markdown で参照するだけで画像やファイルを配信。ファイルは探しに行くパスではなく、チャットに直接届きます。',
    },
  },
  {
    id: 'telegram-topics',
    date: '2026-11-01',
    tags: ['channels'],
    version: 'v1.0.1',
    title: {
      en: 'Telegram topic groups',
      zh: 'Telegram 话题群',
      ja: 'Telegram トピックグループ',
    },
    summary: {
      en: 'Topic groups keep each topic as its own session, and replies are delivered back to the topic they came from.',
      zh: '话题群按话题区分会话，回复会投递回它来自的那个话题。',
      ja: 'トピックグループではトピックごとにセッションを分離し、返信は元のトピックに届けられます。',
    },
  },

  // --- 2026-10-19 · v0.22.0 ----------------------------------------------
  {
    id: 'memoh-help-skill',
    date: '2026-10-19',
    tags: ['agents'],
    version: 'v0.22.0',
    title: {
      en: 'A built-in help skill',
      zh: '内置帮助 skill',
      ja: '組み込みヘルプスキル',
    },
    summary: {
      en: 'Every agent ships with a memoh-help skill: ask it how Memoh works and it answers from the official docs.',
      zh: '每个 Agent 自带 memoh-help skill：问它 Memoh 怎么用，它会依据官方文档回答。',
      ja: 'すべてのエージェントに memoh-help スキルが同梱。Memoh の使い方を聞けば、公式ドキュメントに基づいて答えます。',
    },
  },
  {
    id: 'context-inspector',
    date: '2026-10-19',
    tags: ['web'],
    version: 'v0.22.0',
    title: {
      en: 'The Context Inspector',
      zh: 'Context Inspector',
      ja: 'コンテキストインスペクター',
    },
    summary: {
      en: 'Context usage is redrawn as a grid, and a full inspector shows exactly what fills the model’s context window.',
      zh: '上下文用量改成方格图，配套的 Inspector 能看清模型上下文窗口里到底装了什么。',
      ja: 'コンテキスト使用量をグリッドで再描画。インスペクターでモデルのコンテキストウィンドウの中身を正確に確認できます。',
    },
  },
  {
    id: 'grok-runtime',
    date: '2026-10-19',
    tags: ['agents'],
    version: 'v0.22.0',
    title: {
      en: 'Grok Build joins as a runtime',
      zh: 'Grok Build 直连运行时',
      ja: 'Grok Build ランタイムが参加',
    },
    summary: {
      en: 'Grok Build runs as a direct runtime alongside Codex and Claude Code.',
      zh: 'Grok Build 作为直连运行时接入，和 Codex、Claude Code 并列。',
      ja: 'Grok Build が Codex や Claude Code と並ぶ直接ランタイムとして動作します。',
    },
  },
  {
    id: 'schedule-run-history',
    date: '2026-10-19',
    tags: ['web', 'agents'],
    version: 'v0.22.0',
    title: {
      en: 'Every run of a scheduled task',
      zh: '定时任务的每次运行',
      ja: '定期タスクの実行履歴',
    },
    summary: {
      en: 'Scheduled-task cards expand to show the session of each run, so you can see what the task actually did last night.',
      zh: '定时任务卡片展开能看到每次运行的会话：昨晚它到底干了什么，点开就知道。',
      ja: '定期タスクのカードを展開すると各実行のセッションが見られます。昨夜タスクが何をしたのか、開けば分かります。',
    },
  },
  {
    id: 'feishu-cardkit',
    date: '2026-10-19',
    tags: ['channels'],
    version: 'v0.22.0',
    title: {
      en: 'Feishu replies stream as cards',
      zh: '飞书流式卡片回复',
      ja: 'Feishu のカードストリーミング返信',
    },
    summary: {
      en: 'Feishu replies move to JSON 2.0 Markdown card components, streaming through CardKit.',
      zh: '飞书回复改用 JSON 2.0 Markdown 卡片组件，流式输出走 CardKit。',
      ja: 'Feishu の返信は JSON 2.0 Markdown カードコンポーネントに移行し、CardKit 経由でストリーミングされます。',
    },
  },
  {
    id: 'batch-sessions',
    date: '2026-10-19',
    tags: ['web'],
    version: 'v0.22.0',
    title: {
      en: 'Clean up sessions in batches',
      zh: '批量清理会话',
      ja: 'セッションの一括整理',
    },
    summary: {
      en: 'The session menu supports multi-select and batch delete.',
      zh: '会话菜单支持多选与批量删除。',
      ja: 'セッションメニューが複数選択と一括削除に対応しました。',
    },
  },
  {
    id: 'im-new-agent',
    date: '2026-10-19',
    tags: ['channels'],
    version: 'v0.22.0',
    title: {
      en: '/new picks an agent by name',
      zh: '/new 按名字指定 Agent',
      ja: '/new で名前からエージェントを指定',
    },
    summary: {
      en: 'In IM channels, /new can name the agent the fresh session should use.',
      zh: '在 IM 渠道里，/new 可以直接写上新会话要用的 Agent 名字。',
      ja: 'IM チャンネルの /new で、新しいセッションが使うエージェントを名前で指定できます。',
    },
  },

  // --- 2026-10-05 · v0.21.0 ----------------------------------------------
  {
    id: 'otel-tracing',
    date: '2026-10-05',
    tags: ['workspace'],
    version: 'v0.21.0',
    title: {
      en: 'Tracing, from turn to tool call',
      zh: '从 turn 到工具调用的链路追踪',
      ja: 'ターンからツール呼び出しまでのトレーシング',
    },
    summary: {
      en: 'OpenTelemetry tracing spans every turn, model call and tool call, with HTTP metrics and Go runtime stats alongside. Off by default.',
      zh: 'OpenTelemetry 链路覆盖每个 turn、模型调用与工具调用，并配套 HTTP 指标与 Go 运行时指标。默认关闭。',
      ja: 'OpenTelemetry トレースがすべてのターン・モデル呼び出し・ツール呼び出しをカバー。HTTP メトリクスと Go ランタイム統計も。デフォルトはオフです。',
    },
  },
  {
    id: 'execution-budgets',
    date: '2026-10-05',
    tags: ['agents'],
    version: 'v0.21.0',
    title: {
      en: 'Execution budgets',
      zh: '执行预算',
      ja: '実行予算',
    },
    summary: {
      en: 'Set configurable budgets on agent runs, so a loop that got carried away stops before your bill does.',
      zh: '可以给 Agent 的运行设预算，失控的循环会先于账单停下来。',
      ja: 'エージェントの実行に予算を設定可能。暴走したループは請求額より先に止まります。',
    },
  },
  {
    id: 'graceful-resume',
    date: '2026-10-05',
    tags: ['agents'],
    version: 'v0.21.0',
    title: {
      en: 'Runs survive restarts',
      zh: '重启不丢运行',
      ja: '再起動に耐える実行',
    },
    summary: {
      en: 'Interrupted sessions resume after a graceful shutdown — a server upgrade no longer kills the work in flight.',
      zh: '优雅停机后，被打断的会话可以续跑，服务器升级不再弄丢手头的活。',
      ja: 'グレースフルシャットダウン後に中断されたセッションが再開。サーバーのアップグレードで進行中の作業が失われることはありません。',
    },
  },
  {
    id: 'custom-memory-models',
    date: '2026-10-05',
    tags: ['models', 'agents'],
    version: 'v0.21.0',
    title: {
      en: 'Pick the model that writes memory',
      zh: '自定义记忆模型',
      ja: 'メモリー用モデルの選択',
    },
    summary: {
      en: 'Choose which model forms long-term memory, and see memory usage recorded like any other usage.',
      zh: '长期记忆用哪个模型生成由你选，记忆的用量也像其他用量一样被记录。',
      ja: '長期メモリーを生成するモデルを選べるようになり、メモリーの使用量も他と同様に記録されます。',
    },
  },
  {
    id: 'codex-quota',
    date: '2026-10-05',
    tags: ['models'],
    version: 'v0.21.0',
    title: {
      en: 'Codex quota at a glance',
      zh: 'Codex 额度一目了然',
      ja: 'Codex の残り枠をひと目で',
    },
    summary: {
      en: 'ChatGPT accounts show their Codex quota and when it resets.',
      zh: 'ChatGPT 账户显示 Codex 额度与重置时间。',
      ja: 'ChatGPT アカウントに Codex の残量とリセット時刻が表示されます。',
    },
  },
  {
    id: 'opencode-provider',
    date: '2026-10-05',
    tags: ['models'],
    version: 'v0.21.0',
    title: {
      en: 'OpenCode as a provider',
      zh: '支持 OpenCode Provider',
      ja: 'OpenCode プロバイダー対応',
    },
    summary: {
      en: 'OpenCode Go models join the provider lineup, and new models can declare which reasoning efforts they support.',
      zh: 'OpenCode Go 模型加入服务商阵容；添加模型时可以声明它支持哪些推理强度。',
      ja: 'OpenCode Go モデルがプロバイダーに加わり、モデル追加時に対応する推論強度を宣言できます。',
    },
  },
  {
    id: 'qq-streaming',
    date: '2026-10-05',
    tags: ['channels'],
    version: 'v0.21.0',
    title: {
      en: 'QQ streams officially',
      zh: 'QQ 官方流式消息',
      ja: 'QQ の公式ストリーミング',
    },
    summary: {
      en: 'QQ direct messages stream through the official stream_messages API instead of edit tricks.',
      zh: 'QQ 单聊改走官方 stream_messages 接口做流式输出，不再靠编辑消息模拟。',
      ja: 'QQ の DM は編集によるトリックではなく、公式の stream_messages API でストリーミングされます。',
    },
  },
  {
    id: 'remote-folder-browse',
    date: '2026-10-05',
    tags: ['workspace'],
    version: 'v0.21.0',
    title: {
      en: 'Browse remote folders',
      zh: '浏览远程目录',
      ja: 'リモートフォルダーの参照',
    },
    summary: {
      en: 'Creating a Folder lets you browse the remote device and pick a directory, instead of typing a path from memory.',
      zh: '新建 Folder 时可以直接浏览远程设备选目录，不用凭记忆手敲路径。',
      ja: 'フォルダー作成時にリモートデバイスを参照してディレクトリを選択。記憶を頼りにパスを打つ必要はありません。',
    },
  },

  // --- 2026-09-15 · v0.20.0 ----------------------------------------------
  {
    id: 'everything-is-an-app',
    date: '2026-09-15',
    tags: ['workspace'],
    version: 'v0.20.0',
    title: {
      en: 'Everything is an App',
      zh: '一切皆应用（App）',
      ja: 'すべてがアプリに',
    },
    summary: {
      en: 'Connectors, MCP servers and skills unify into one App model. Install them from the chat sidebar, and authorize them right at install time.',
      zh: '连接器、MCP 与技能统一为「应用」模型：聊天侧栏直接安装，安装时顺手完成授权。',
      ja: 'コネクタ・MCP・スキルがひとつのアプリモデルに統合。チャットのサイドバーからインストールでき、その場で認可も完了します。',
    },
  },
  {
    id: 'voice-input',
    date: '2026-09-15',
    tags: ['web'],
    version: 'v0.20.0',
    title: {
      en: 'Talk to the composer',
      zh: '对着输入框说话',
      ja: '音声でメッセージ入力',
    },
    summary: {
      en: 'Voice input lands with Qwen ASR transcription — the recording bar replaces the composer line in place.',
      zh: '语音输入上线，转写走 Qwen ASR，录音条就地替换输入行。',
      ja: 'Qwen ASR の文字起こしによる音声入力が登場。録音バーが入力行をその場で置き換えます。',
    },
  },
  {
    id: 'desktop-auto-update',
    date: '2026-09-15',
    tags: ['desktop'],
    version: 'v0.20.0',
    title: {
      en: 'The desktop updates itself',
      zh: '桌面端自动更新',
      ja: 'デスクトップの自動アップデート',
    },
    summary: {
      en: 'The desktop app updates in the background, with an update entry in the sidebar when a new version is ready.',
      zh: '桌面应用在后台自动更新，新版本就绪时侧栏出现更新入口。',
      ja: 'デスクトップアプリはバックグラウンドで更新され、新バージョンの準備ができるとサイドバーに更新の入口が現れます。',
    },
  },
  {
    id: 'steer-and-queue',
    date: '2026-09-15',
    tags: ['agents'],
    version: 'v0.20.0',
    title: {
      en: 'Steer a running session',
      zh: '实时引导运行中的会话',
      ja: '実行中のセッションを誘導',
    },
    summary: {
      en: 'Send live steering input to a session that is already working, or queue a follow-up that runs the moment it finishes — no interrupting either way.',
      zh: '给正在干活的会话发实时引导，或排队一条等它干完就接着跑的追加消息，两种都不打断它。',
      ja: '作業中のセッションにリアルタイムの誘導を送るか、完了した瞬間に走るフォローアップをキューに。どちらも中断しません。',
    },
  },
  {
    id: 'encrypted-credentials',
    date: '2026-09-15',
    tags: ['agents'],
    version: 'v0.20.0',
    title: {
      en: 'An encrypted credential store',
      zh: '加密的凭据存储',
      ja: '暗号化された資格情報ストア',
    },
    summary: {
      en: 'Agent credentials persist in an encrypted store instead of plain files.',
      zh: 'Agent 的凭据改存加密存储，而不是明文文件。',
      ja: 'エージェントの資格情報は平文ファイルではなく、暗号化ストアに保存されます。',
    },
  },
  {
    id: 'codex-direct-runtime',
    date: '2026-09-15',
    tags: ['agents'],
    version: 'v0.20.0',
    title: {
      en: 'A direct Codex runtime',
      zh: 'Codex 直连运行时',
      ja: 'Codex 直接ランタイム',
    },
    summary: {
      en: 'Codex gains a direct runtime, with no ACP bridge in between.',
      zh: 'Codex 增加直连运行时，中间不再隔一层 ACP 桥。',
      ja: 'Codex に直接ランタイムが追加。間に ACP ブリッジを挟みません。',
    },
  },
  {
    id: 'stickers-visible',
    date: '2026-09-15',
    tags: ['channels'],
    version: 'v0.20.0',
    title: {
      en: 'Stickers your model can see',
      zh: '模型看得见的贴纸',
      ja: 'モデルが見えるステッカー',
    },
    summary: {
      en: 'Telegram animated stickers render in a WASM sandbox, so the model actually sees what the sticker shows.',
      zh: 'Telegram 动画贴纸经 WASM 沙箱渲染，模型真的能看到贴纸画的是什么。',
      ja: 'Telegram のアニメーションステッカーが WASM サンドボックスでレンダリングされ、モデルがステッカーの内容を実際に見られます。',
    },
  },
  {
    id: 'instant-reopen',
    date: '2026-09-15',
    tags: ['web'],
    version: 'v0.20.0',
    title: {
      en: 'Sessions reopen instantly',
      zh: '会话秒开',
      ja: 'セッションが一瞬で開く',
    },
    summary: {
      en: 'Revisiting a session shows the cached conversation immediately when nothing changed — no spinner for something you just read.',
      zh: '重访会话时，内容没变就直接展示缓存，刚读过的东西不用再等圈圈。',
      ja: 'セッションの再訪時、変更がなければキャッシュされた会話を即座に表示。読んだばかりの内容にスピナーは出ません。',
    },
  },

  // --- 2026-09-11 · Memoh Cloud ------------------------------------------
  {
    id: 'memoh-cloud',
    date: '2026-09-11',
    tags: ['milestone', 'cloud'],
    blog: '/blogs/cloud-computer-for-every-agent',
    title: {
      en: 'Memoh Cloud: a cloud computer for every agent',
      zh: 'Memoh Cloud：给每个 Agent 一台云电脑',
      ja: 'Memoh Cloud：すべてのエージェントにクラウドコンピューターを',
    },
    summary: {
      en: 'Memoh Cloud launches: hosted computers for your agents with a desktop, filesystem and network, always on even with your laptop closed. Plans start at $5 a month.',
      zh: 'Memoh Cloud 上线：为 Agent 托管的云电脑，带桌面、文件系统和网络，合上笔记本也一直在线。每月 5 美元起。',
      ja: 'Memoh Cloud が登場：デスクトップ・ファイルシステム・ネットワークを備えた、エージェントのためのホスト型コンピューター。ノート PC を閉じても常時稼働。月額 5 ドルから。',
    },
  },

  // --- 2026-08-30 · v0.19.0 ----------------------------------------------
  {
    id: 'bot-agents',
    date: '2026-08-30',
    tags: ['agents'],
    version: 'v0.19.0',
    title: {
      en: 'Agents, configured per bot',
      zh: '按 Bot 配置 Agent',
      ja: 'Bot ごとのエージェント設定',
    },
    summary: {
      en: 'Each bot carries its own configurable set of agents, instead of one global lineup.',
      zh: '每个 Bot 带上自己可配置的一组 Agent，而不是全局一套。',
      ja: '各 Bot がグローバル共通ではなく、独自に設定できるエージェント群を持ちます。',
    },
  },
  {
    id: 'connector-logos',
    date: '2026-08-30',
    tags: ['web'],
    version: 'v0.19.0',
    title: {
      en: 'Tool calls wear their logo',
      zh: '工具调用标上来源 logo',
      ja: 'ツール呼び出しにロゴを表示',
    },
    summary: {
      en: 'Connector tool calls are marked with the connector’s logo, so you can see at a glance which service the agent just touched.',
      zh: '连接器的工具调用标上了连接器 logo：Agent 刚碰了哪个服务，一眼看清。',
      ja: 'コネクタのツール呼び出しにコネクタのロゴが付き、エージェントがどのサービスに触れたかひと目で分かります。',
    },
  },
  {
    id: 'drag-and-drop',
    date: '2026-08-30',
    tags: ['web'],
    version: 'v0.19.0',
    title: {
      en: 'Drag files in',
      zh: '拖拽上传',
      ja: 'ドラッグ＆ドロップでアップロード',
    },
    summary: {
      en: 'Drop files onto the chat or the workspace file tree to upload them.',
      zh: '把文件拖进聊天或工作区文件树就能上传。',
      ja: 'チャットやワークスペースのファイルツリーにファイルをドロップするだけでアップロードできます。',
    },
  },
  {
    id: 'stream-catch-up',
    date: '2026-08-30',
    tags: ['web'],
    version: 'v0.19.0',
    title: {
      en: 'Instant catch-up on tab return',
      zh: '切回标签页瞬间追帧',
      ja: 'タブに戻った瞬間に追いつく',
    },
    summary: {
      en: 'Come back to a tab and the stream catches up instantly, instead of replaying what you missed.',
      zh: '切回标签页时流式输出瞬间追到最新，而不是慢慢重放你错过的部分。',
      ja: 'タブに戻るとストリームが即座に最新へ。見逃した分をゆっくり再生し直すことはありません。',
    },
  },

  // --- 2026-08-17 · v0.18.0 ----------------------------------------------
  {
    id: 'computer-access',
    date: '2026-08-17',
    tags: ['workspace'],
    version: 'v0.18.0',
    title: {
      en: 'Continue on your computer',
      zh: '在你的电脑上继续',
      ja: 'あなたのコンピューターで続行',
    },
    summary: {
      en: 'Computer Access arrives with a Continue-on picker: hand the task to one of your own machines and the agent keeps working there.',
      zh: 'Computer Access 上线，配 Continue-on 选择器：把任务交给你自己的某台电脑，Agent 在那儿接着干。',
      ja: 'Continue-on セレクター付きのコンピューターアクセスが登場。タスクを自分のマシンに渡せば、エージェントはそこで作業を続けます。',
    },
  },
  {
    id: 'mobile-shell',
    date: '2026-08-17',
    tags: ['web'],
    version: 'v0.18.0',
    title: {
      en: 'Memoh on your phone',
      zh: '手机上的 Memoh',
      ja: 'スマートフォンでの Memoh',
    },
    summary: {
      en: 'A real mobile shell: a route-depth navigation model, stacked settings pages and touch-sized controls.',
      zh: '真正的移动端壳层：按路由层级的导航模型、堆叠式设置页和为触控准备的控件。',
      ja: '本格的なモバイルシェル：ルート階層のナビゲーション、スタック式設定ページ、タッチ向けのコントロール。',
    },
  },
  {
    id: 'live-subagents',
    date: '2026-08-17',
    tags: ['agents'],
    version: 'v0.18.0',
    title: {
      en: 'Subagents go live',
      zh: '子代理实时可见',
      ja: 'サブエージェントがライブに',
    },
    summary: {
      en: 'Subagent sessions persist incrementally and stream in real time — watch one work, or open it and talk to it directly.',
      zh: '子代理会话增量持久化、实时流式呈现 —— 可以旁观它干活，也可以点开直接和它说话。',
      ja: 'サブエージェントのセッションが増分永続化され、リアルタイムにストリーミング。作業を眺めることも、開いて直接話すこともできます。',
    },
  },
  {
    id: 'per-schedule-params',
    date: '2026-08-17',
    tags: ['agents'],
    version: 'v0.18.0',
    title: {
      en: 'Schedules with their own settings',
      zh: '定时任务各有各的设置',
      ja: 'スケジュールごとの設定',
    },
    summary: {
      en: 'Each scheduled task picks its own session, model or agent, reasoning effort and working directory.',
      zh: '每个定时任务都能单独选会话、模型或 Agent、推理强度和工作目录。',
      ja: '各定期タスクが独自にセッション、モデルまたはエージェント、推論強度、作業ディレクトリを選べます。',
    },
  },
  {
    id: 'per-bot-workdirs',
    date: '2026-08-17',
    tags: ['workspace'],
    version: 'v0.18.0',
    title: {
      en: 'Per-bot working directories',
      zh: '每个 Bot 自己的工作目录',
      ja: 'Bot ごとの作業ディレクトリ',
    },
    summary: {
      en: 'Bots get their own working directories, with sessions bound immutably to the directory they started in.',
      zh: 'Bot 有了自己的工作目录，会话与它开始时的目录绑定不变。',
      ja: 'Bot が独自の作業ディレクトリを持ち、セッションは開始時のディレクトリに不変に束縛されます。',
    },
  },
  {
    id: 'settings-autosave',
    date: '2026-08-17',
    tags: ['web'],
    version: 'v0.18.0',
    title: {
      en: 'Settings save themselves',
      zh: '设置自动保存',
      ja: '設定の自動保存',
    },
    summary: {
      en: 'Settings surfaces autosave as you change them — the manual save buttons are gone.',
      zh: '设置页改了就存，手动保存按钮退休了。',
      ja: '設定は変更するそばから自動保存。手動の保存ボタンは引退しました。',
    },
  },
  {
    id: 'native-pdfs',
    date: '2026-08-17',
    tags: ['models'],
    version: 'v0.18.0',
    title: {
      en: 'PDFs go to the model natively',
      zh: 'PDF 原生交给模型',
      ja: 'PDF をモデルへネイティブに',
    },
    summary: {
      en: 'PDF attachments route natively to models with file input, so the model reads the document itself rather than an extraction.',
      zh: 'PDF 附件原生路由给支持文件输入的模型 —— 模型读的是文档本身，不是抽取后的残缺文本。',
      ja: 'PDF 添付はファイル入力対応モデルへネイティブにルーティング。モデルは抽出物ではなく文書そのものを読みます。',
    },
  },
  {
    id: 'zero-config-compaction',
    date: '2026-08-17',
    tags: ['agents'],
    version: 'v0.18.0',
    title: {
      en: 'Compaction with zero config',
      zh: '零配置的上下文压缩',
      ja: 'ゼロ設定のコンテキスト圧縮',
    },
    summary: {
      en: 'Context compaction works dependably out of the box; the manual knobs fold into one model-relative controller.',
      zh: '上下文压缩开箱即用、表现可靠；手动参数收敛成一个随模型自适应的控制器。',
      ja: 'コンテキスト圧縮は設定なしで確実に動作。手動の調整項目はモデル相対のコントローラーひとつに集約されました。',
    },
  },
  {
    id: 'registry-skills',
    date: '2026-08-17',
    tags: ['workspace'],
    version: 'v0.18.0',
    title: {
      en: 'Skill packages from the Registry',
      zh: '来自 Registry 的技能包',
      ja: 'レジストリのスキルパッケージ',
    },
    summary: {
      en: 'Install and manage Registry skill packages straight from the Supermarket.',
      zh: '在 Supermarket 里直接安装和管理 Registry 技能包。',
      ja: 'Supermarket からレジストリのスキルパッケージを直接インストール・管理できます。',
    },
  },
  {
    id: 'desktop-by-default',
    date: '2026-08-17',
    tags: ['workspace'],
    version: 'v0.18.0',
    title: {
      en: 'A desktop for every new bot',
      zh: '新 Bot 默认带桌面',
      ja: '新しい Bot にデフォルトでデスクトップ',
    },
    summary: {
      en: 'New bots come with their workspace desktop enabled by default.',
      zh: '新创建的 Bot 默认启用工作区桌面。',
      ja: '新規作成の Bot はワークスペースのデスクトップがデフォルトで有効です。',
    },
  },

  // --- 2026-07-29 · v0.17.0 ----------------------------------------------
  {
    id: 'side-by-side-chats',
    date: '2026-07-29',
    tags: ['web'],
    version: 'v0.17.0',
    title: {
      en: 'Chats, side by side',
      zh: '并排开聊',
      ja: 'チャットを並べて表示',
    },
    summary: {
      en: 'Run several chat session panels at once in one window.',
      zh: '一个窗口里同时开多个会话面板。',
      ja: 'ひとつのウィンドウで複数のチャットパネルを同時に開けます。',
    },
  },
  {
    id: 'remote-computers',
    date: '2026-07-29',
    tags: ['workspace'],
    version: 'v0.17.0',
    title: {
      en: 'Reach computers beyond the container',
      zh: '触达容器之外的电脑',
      ja: 'コンテナの外のコンピューターへ',
    },
    summary: {
      en: 'The remote runtime gives agents host-level access to other computers, with per-request execution targets.',
      zh: '远程运行时让 Agent 能主机级接入其他电脑，每次请求都可指定执行目标。',
      ja: 'リモートランタイムにより、エージェントが他のコンピューターへホストレベルでアクセス。リクエストごとに実行先を指定できます。',
    },
  },
  {
    id: 'codex-copilot-oauth',
    date: '2026-07-29',
    tags: ['models'],
    version: 'v0.17.0',
    title: {
      en: 'Codex and Copilot, signed in properly',
      zh: 'Codex 与 Copilot 正经登录',
      ja: 'Codex と Copilot の正式サインイン',
    },
    summary: {
      en: 'OpenAI Codex gets device authorization and GitHub Copilot shares the same OAuth flow, both with managed model catalogs.',
      zh: 'OpenAI Codex 支持设备授权，GitHub Copilot 共用同一套 OAuth 流程，模型目录统一托管。',
      ja: 'OpenAI Codex がデバイス認可に対応し、GitHub Copilot も同じ OAuth フローを共有。モデルカタログはどちらもマネージドです。',
    },
  },
  {
    id: 'ask-user-everywhere',
    date: '2026-07-29',
    tags: ['channels'],
    version: 'v0.17.0',
    title: {
      en: 'Questions that fit every channel',
      zh: '在哪个渠道都能提问',
      ja: 'どのチャンネルでも質問できる',
    },
    summary: {
      en: 'When an agent needs your decision, the ask_user interaction adapts to whatever channel you are on — web, Telegram or anywhere else.',
      zh: 'Agent 需要你拿主意时，ask_user 交互会适配你所在的渠道 —— 网页、Telegram，哪儿都行。',
      ja: 'エージェントがあなたの判断を必要とするとき、ask_user の対話は Web でも Telegram でも、いるチャンネルに合わせて表示されます。',
    },
  },
  {
    id: 'composer-dock',
    date: '2026-07-29',
    tags: ['web'],
    version: 'v0.17.0',
    title: {
      en: 'The composer dock',
      zh: '输入框 Dock',
      ja: 'コンポーザードック',
    },
    summary: {
      en: 'Approvals, command results and errors unify into one dock above the composer, instead of scattering across the page.',
      zh: '审批、命令结果与报错统一收进输入框上方的 dock，不再散落在页面各处。',
      ja: '承認・コマンド結果・エラーが入力欄上のドックに統合され、ページのあちこちに散らばらなくなりました。',
    },
  },

  // --- 2026-07-11 · v0.16.0 ----------------------------------------------
  {
    id: 'desktop-remote-server',
    date: '2026-07-11',
    tags: ['desktop'],
    version: 'v0.16.0',
    title: {
      en: 'Point the desktop at any server',
      zh: '桌面端连接任意服务器',
      ja: 'デスクトップから任意のサーバーへ',
    },
    summary: {
      en: 'The desktop app gains a remote server connection flow — run the server wherever you like and bring the app along.',
      zh: '桌面应用有了远程服务器连接流程 —— 服务器爱放哪放哪，应用跟着你走。',
      ja: 'デスクトップアプリにリモートサーバー接続フローが追加。サーバーは好きな場所で動かし、アプリを持ち歩けます。',
    },
  },
  {
    id: 'new-sign-in',
    date: '2026-07-11',
    tags: ['web'],
    version: 'v0.16.0',
    title: {
      en: 'A new sign-in',
      zh: '新的登录界面',
      ja: '新しいサインイン画面',
    },
    summary: {
      en: 'Signing in gets a bare form with an animated dot matrix behind it, ported from the SaaS login language.',
      zh: '登录页换新：极简表单配动态点阵背景，与 SaaS 版登录语言对齐。',
      ja: 'サインインが刷新：SaaS 版のログイン言語から移植した、アニメーションドットマトリクス背景のシンプルなフォームに。',
    },
  },

  // --- 2026-07-08 · v0.15.0 ----------------------------------------------
  {
    id: 'fork-edit-retry',
    date: '2026-07-08',
    tags: ['web', 'agents'],
    version: 'v0.15.0',
    title: {
      en: 'Fork, edit and retry',
      zh: '分叉、编辑与重试',
      ja: 'フォーク・編集・リトライ',
    },
    summary: {
      en: 'Conversation history becomes a DAG of turns: fork a thread, edit a message, retry an answer — nothing is lost.',
      zh: '会话历史变成 turn 的有向图：分叉线程、编辑消息、重试回答，什么都不会丢。',
      ja: '会話履歴がターンの DAG に：スレッドをフォークし、メッセージを編集し、回答をリトライ。何も失われません。',
    },
  },
  {
    id: 'hermes-acp',
    date: '2026-07-08',
    tags: ['agents'],
    version: 'v0.15.0',
    title: {
      en: 'Hermes joins over ACP',
      zh: 'Hermes 经 ACP 加入',
      ja: 'Hermes が ACP 経由で参加',
    },
    summary: {
      en: 'The Hermes agent runs in Memoh over ACP, and Codex gains device-code sign-in.',
      zh: 'Hermes Agent 经 ACP 跑进 Memoh；Codex 支持设备码登录。',
      ja: 'Hermes エージェントが ACP 経由で Memoh 上で動作。Codex はデバイスコードでのサインインに対応。',
    },
  },
  {
    id: 'provider-templates',
    date: '2026-07-08',
    tags: ['models'],
    version: 'v0.15.0',
    title: {
      en: 'Provider templates',
      zh: 'Provider 模板',
      ja: 'プロバイダーテンプレート',
    },
    summary: {
      en: 'Add a provider from a template instead of filling in endpoints by hand; Zhipu AI joins as a preset.',
      zh: '加服务商改为从模板起步，不用手填 endpoint；智谱 AI 加入预设。',
      ja: 'プロバイダーの追加はテンプレートから。エンドポイントの手入力は不要です。Zhipu AI がプリセットに加わりました。',
    },
  },
  {
    id: 'group-members',
    date: '2026-07-08',
    tags: ['channels'],
    version: 'v0.15.0',
    title: {
      en: 'Group chats as members',
      zh: '群聊作为访问成员',
      ja: 'グループチャットをメンバーに',
    },
    summary: {
      en: 'A whole group chat can be granted bot access as a member, instead of linking each person one by one.',
      zh: '整个群聊可以作为成员获得 Bot 访问权，不用一个人一个人地关联。',
      ja: 'グループチャット全体をメンバーとして Bot にアクセス許可。ひとりずつリンクする必要はありません。',
    },
  },
  {
    id: 'styled-dmg',
    date: '2026-07-08',
    tags: ['desktop'],
    version: 'v0.15.0',
    title: {
      en: 'A proper macOS installer',
      zh: '像样的 macOS 安装器',
      ja: 'ちゃんとした macOS インストーラー',
    },
    summary: {
      en: 'The macOS DMG gets a styled layout with double-click self-install.',
      zh: 'macOS DMG 有了设计过的布局，双击即可自助安装。',
      ja: 'macOS の DMG がデザインされたレイアウトになり、ダブルクリックでセルフインストールできます。',
    },
  },
  {
    id: 'python-toolkit',
    date: '2026-07-08',
    tags: ['workspace'],
    version: 'v0.15.0',
    title: {
      en: 'Python in the toolkit',
      zh: '工具箱里有了 Python',
      ja: 'ツールキットに Python',
    },
    summary: {
      en: 'The workspace toolkit ships with a Python runtime, so agents can run scripts without setting anything up.',
      zh: '工作区工具箱自带 Python 运行时，Agent 跑脚本不用再装环境。',
      ja: 'ワークスペースツールキットに Python ランタイムが同梱。エージェントはセットアップなしでスクリプトを実行できます。',
    },
  },
  {
    id: 'slash-quick-actions',
    date: '2026-07-08',
    tags: ['channels', 'web'],
    version: 'v0.15.0',
    title: {
      en: 'Slash quick actions',
      zh: '斜杠快捷操作',
      ja: 'スラッシュクイックアクション',
    },
    summary: {
      en: 'Slash quick actions and skill activation become backend-authoritative, so every client offers the same commands.',
      zh: '斜杠快捷操作与技能激活改由后端统一下发，各端命令保持一致。',
      ja: 'スラッシュクイックアクションとスキル起動がバックエンド主導になり、どのクライアントでも同じコマンドが使えます。',
    },
  },

  // --- 2026-06-24 · v0.14.0 ----------------------------------------------
  {
    id: 'line-channel',
    date: '2026-06-24',
    tags: ['channels'],
    version: 'v0.14.0',
    title: {
      en: 'LINE support',
      zh: '支持 LINE',
      ja: 'LINE 対応',
    },
    summary: {
      en: 'LINE joins the channel lineup.',
      zh: 'LINE 加入渠道阵容。',
      ja: 'チャンネルのラインナップに LINE が加わりました。',
    },
  },
  {
    id: 'rich-im-replies',
    date: '2026-06-24',
    tags: ['channels'],
    version: 'v0.14.0',
    title: {
      en: 'Richer IM replies',
      zh: '更丰富的 IM 回复',
      ja: 'よりリッチな IM 返信',
    },
    summary: {
      en: 'An outbound rich-message renderer formats replies properly on each IM platform instead of sending plain text everywhere.',
      zh: '出站富消息渲染器按各 IM 平台的格式排版回复，不再一律发纯文本。',
      ja: '送信用リッチメッセージレンダラーが各 IM プラットフォームに合わせて返信を整形。どこでもプレーンテキスト、は卒業です。',
    },
  },
  {
    id: 'video-generation',
    date: '2026-06-24',
    tags: ['models'],
    version: 'v0.14.0',
    title: {
      en: 'Video generation',
      zh: '视频生成',
      ja: '動画生成',
    },
    summary: {
      en: 'Video generation providers join image generation — agents can produce short videos too.',
      zh: '视频生成服务商加入图像生成的行列，Agent 也能出片了。',
      ja: '画像生成に続き動画生成プロバイダーが登場。エージェントがクリップも作れるようになりました。',
    },
  },
  {
    id: 'preview-tabs',
    date: '2026-06-24',
    tags: ['web'],
    version: 'v0.14.0',
    title: {
      en: 'Preview tabs, like your editor',
      zh: '编辑器同款预览标签页',
      ja: 'エディター風プレビュータブ',
    },
    summary: {
      en: 'VS Code-style ephemeral preview tabs, and localhost links from Markdown or the terminal open in an in-workspace browser tab.',
      zh: 'VS Code 式的临时预览标签页；Markdown 和终端里的 localhost 链接直接在工作区内置浏览器标签中打开。',
      ja: 'VS Code 風の一時プレビュータブ。Markdown やターミナルの localhost リンクはワークスペース内のブラウザタブで開きます。',
    },
  },
  {
    id: 'subagent-panel',
    date: '2026-06-24',
    tags: ['web'],
    version: 'v0.14.0',
    title: {
      en: 'See who is working',
      zh: '看清谁在干活',
      ja: '誰が作業中か見える',
    },
    summary: {
      en: 'The session info panel lists the subagents that are currently running.',
      zh: '会话信息面板列出当前正在运行的子代理。',
      ja: 'セッション情報パネルに実行中のサブエージェントが一覧表示されます。',
    },
  },

  // --- 2026-06-17 · v0.13.0 ----------------------------------------------
  {
    id: 'japanese-ui',
    date: '2026-06-17',
    tags: ['web'],
    version: 'v0.13.0',
    title: {
      en: 'Memoh speaks Japanese',
      zh: 'Memoh 会说日语了',
      ja: 'Memoh が日本語に対応',
    },
    summary: {
      en: 'The whole interface gains a Japanese locale.',
      zh: '整个界面支持日语。',
      ja: 'インターフェース全体が日本語ロケールに対応しました。',
    },
  },
  {
    id: 'bot-hooks',
    date: '2026-06-17',
    tags: ['agents'],
    version: 'v0.13.0',
    title: {
      en: 'Bot hooks',
      zh: 'Bot Hooks',
      ja: 'Bot フック',
    },
    summary: {
      en: 'Hooks let you run your own logic at points in a bot’s lifecycle.',
      zh: 'Hooks 让你在 Bot 生命周期的关键点挂上自己的逻辑。',
      ja: 'フックを使って、Bot のライフサイクルの要所に独自ロジックを差し込めます。',
    },
  },
  {
    id: 'apply-patch',
    date: '2026-06-17',
    tags: ['agents'],
    version: 'v0.13.0',
    title: {
      en: 'A real patch tool',
      zh: '正经的补丁工具',
      ja: '本格的なパッチツール',
    },
    summary: {
      en: 'The apply_patch tool lets agents edit files as diffs instead of rewriting them whole.',
      zh: 'apply_patch 工具让 Agent 以 diff 的方式改文件，而不是整个重写。',
      ja: 'apply_patch ツールにより、エージェントはファイルを丸ごと書き直すのではなく diff で編集できます。',
    },
  },
  {
    id: 'semantic-memory-compact',
    date: '2026-06-17',
    tags: ['agents'],
    version: 'v0.13.0',
    title: {
      en: 'Semantic memory compaction',
      zh: '语义化记忆压缩',
      ja: 'セマンティックなメモリー圧縮',
    },
    summary: {
      en: 'Long-term memory compacts semantically, merging what belongs together instead of trimming by age.',
      zh: '长期记忆按语义压缩：该合并的合并，而不是单纯按时间裁剪。',
      ja: '長期メモリーは意味に基づいて圧縮され、古い順に削るのではなく、関連するものを統合します。',
    },
  },
  {
    id: 'web-fetch-providers',
    date: '2026-06-17',
    tags: ['models'],
    version: 'v0.13.0',
    title: {
      en: 'Web fetch providers',
      zh: '网页抓取服务商',
      ja: 'Web フェッチプロバイダー',
    },
    summary: {
      en: 'Pluggable web-fetch providers decide how agents read pages, same as search providers do for search.',
      zh: '可插拔的网页抓取服务商决定 Agent 怎么读网页，就像搜索服务商之于搜索。',
      ja: 'プラグイン式の Web フェッチプロバイダーが、検索プロバイダーと同様に、エージェントのページ読み取り方法を決めます。',
    },
  },
  {
    id: 'plugin-bundles',
    date: '2026-06-17',
    tags: ['workspace'],
    version: 'v0.13.0',
    title: {
      en: 'Trusted plugin bundles',
      zh: '受信任的插件包',
      ja: '信頼済みプラグインバンドル',
    },
    summary: {
      en: 'Supermarket plugins can ship as trusted bundles with install scripts that run on setup.',
      zh: 'Supermarket 插件可以打成受信任的 bundle，安装时自动跑安装脚本。',
      ja: 'Supermarket プラグインを信頼済みバンドルとして配布でき、セットアップ時にインストールスクリプトが実行されます。',
    },
  },
  {
    id: 'shortcuts-and-fonts',
    date: '2026-06-17',
    tags: ['web'],
    version: 'v0.13.0',
    title: {
      en: 'Shortcuts and fonts, your way',
      zh: '快捷键与字体随你调',
      ja: 'ショートカットとフォントを自分好みに',
    },
    summary: {
      en: 'A keyboard-shortcuts settings page, font family and size preferences, and a Shiki/Mermaid theme choice.',
      zh: '快捷键设置页、字体与字号偏好，以及 Shiki/Mermaid 主题选择。',
      ja: 'キーボードショートカット設定ページ、フォントとサイズの設定、Shiki/Mermaid テーマの選択。',
    },
  },
  {
    id: 'conversation-minimap',
    date: '2026-06-17',
    tags: ['web'],
    version: 'v0.13.0',
    title: {
      en: 'A minimap for long conversations',
      zh: '长对话的 minimap',
      ja: '長い会話のミニマップ',
    },
    summary: {
      en: 'The scroll rail gains a minimap outline of the conversation, so you can jump straight to the part you remember.',
      zh: '滚动条上多了对话的 minimap 大纲，记得哪段就直接跳哪段。',
      ja: 'スクロールレールに会話のミニマップアウトラインが付き、覚えている箇所へ直接ジャンプできます。',
    },
  },

  // --- 2026-06-09 · v0.12.0 ----------------------------------------------
  {
    id: 'plugin-marketplace',
    date: '2026-06-09',
    tags: ['workspace'],
    version: 'v0.12.0',
    title: {
      en: 'The plugin marketplace',
      zh: '插件市场',
      ja: 'プラグインマーケットプレイス',
    },
    summary: {
      en: 'A marketplace for plugins opens, with live progress streamed while a bot is being created.',
      zh: '插件市场开张；创建 Bot 时还能实时看到进度流。',
      ja: 'プラグインのマーケットプレイスがオープン。Bot 作成中は進捗がライブ配信されます。',
    },
  },
  {
    id: 'resource-limits',
    date: '2026-06-09',
    tags: ['workspace'],
    version: 'v0.12.0',
    title: {
      en: 'Workspace resource limits',
      zh: '工作区资源限制',
      ja: 'ワークスペースのリソース制限',
    },
    summary: {
      en: 'Cap CPU and memory per workspace, with containerd Kata runtime support for stronger isolation.',
      zh: '按工作区限制 CPU 和内存，并支持 containerd Kata 运行时以获得更强隔离。',
      ja: 'ワークスペースごとに CPU とメモリを制限。より強い分離のために containerd Kata ランタイムにも対応。',
    },
  },
  {
    id: 'byok-onboarding',
    date: '2026-06-09',
    tags: ['agents'],
    version: 'v0.12.0',
    title: {
      en: 'Bring your own key, from day one',
      zh: '第一天就能自带密钥',
      ja: '初日から BYOK',
    },
    summary: {
      en: 'Onboarding integrates Codex and Claude Code with bring-your-own-key, so a fresh install is useful in minutes.',
      zh: 'Onboarding 集成 Codex 与 Claude Code 的自带密钥流程，新装好的 Memoh 几分钟就能干活。',
      ja: 'オンボーディングに Codex と Claude Code の BYOK が統合され、インストール直後から数分で使い始められます。',
    },
  },

  // --- 2026-06-03 · v0.11.0 ----------------------------------------------
  {
    id: 'claude-code-acp',
    date: '2026-06-03',
    tags: ['agents'],
    version: 'v0.11.0',
    title: {
      en: 'Claude Code joins via ACP',
      zh: 'Claude Code 经 ACP 加入',
      ja: 'Claude Code が ACP 経由で参加',
    },
    summary: {
      en: 'Claude Code runs inside Memoh over the Agent Client Protocol.',
      zh: 'Claude Code 通过 Agent Client Protocol 跑进 Memoh。',
      ja: 'Claude Code が Agent Client Protocol 経由で Memoh 内で動作します。',
    },
  },
  {
    id: 'workspace-browser',
    date: '2026-06-03',
    tags: ['workspace'],
    version: 'v0.11.0',
    title: {
      en: 'A browser in the workspace',
      zh: '工作区里的浏览器',
      ja: 'ワークスペース内のブラウザ',
    },
    summary: {
      en: 'The workspace gains a browser tab, so you can watch what the agent is looking at.',
      zh: '工作区多了浏览器标签页，Agent 在看什么你也能看。',
      ja: 'ワークスペースにブラウザタブが追加。エージェントが見ているものをあなたも見られます。',
    },
  },
  {
    id: 'ask-and-wait',
    date: '2026-06-03',
    tags: ['agents'],
    version: 'v0.11.0',
    title: {
      en: 'Agents can ask and wait',
      zh: 'Agent 会问，也会等',
      ja: 'エージェントが質問して待てる',
    },
    summary: {
      en: 'The ask_user flow pauses the run until you answer, then resumes where it left off.',
      zh: 'ask_user 流程会暂停运行等你回答，答完从原地继续。',
      ja: 'ask_user フローは回答があるまで実行を一時停止し、答えると途中から再開します。',
    },
  },

  // --- 2026-05-31 · v0.10.0 ----------------------------------------------
  {
    id: 'computer-use',
    date: '2026-05-31',
    tags: ['agents'],
    version: 'v0.10.0',
    title: {
      en: 'Computer Use',
      zh: 'Computer Use',
      ja: 'コンピューター操作',
    },
    summary: {
      en: 'Agents see and operate their desktop through accessibility-based computer_observe and computer_action tools.',
      zh: 'Agent 通过基于无障碍接口的 computer_observe 与 computer_action 工具，看屏幕、动鼠标。',
      ja: 'エージェントがアクセシビリティベースの computer_observe / computer_action ツールでデスクトップを見て操作します。',
    },
  },
  {
    id: 'codex-acp',
    date: '2026-05-31',
    tags: ['agents'],
    version: 'v0.10.0',
    title: {
      en: 'Codex as an ACP agent',
      zh: 'Codex 作为 ACP Agent',
      ja: 'ACP エージェントとしての Codex',
    },
    summary: {
      en: 'Codex joins as an ACP agent, bridged to Memoh’s own tools.',
      zh: 'Codex 以 ACP Agent 身份加入，并桥接 Memoh 自己的工具。',
      ja: 'Codex が ACP エージェントとして参加し、Memoh 自身のツールにブリッジされます。',
    },
  },
  {
    id: 'bot-backups',
    date: '2026-05-31',
    tags: ['workspace'],
    version: 'v0.10.0',
    title: {
      en: 'Bot backups',
      zh: 'Bot 备份',
      ja: 'Bot バックアップ',
    },
    summary: {
      en: 'Export a whole bot and restore it selectively, section by section.',
      zh: '整个 Bot 可以导出，恢复时按模块选择性导入。',
      ja: 'Bot 全体をエクスポートし、セクション単位で選択的にリストアできます。',
    },
  },
  {
    id: 'onboarding-and-people',
    date: '2026-05-31',
    tags: ['web'],
    version: 'v0.10.0',
    title: {
      en: 'Onboarding and people management',
      zh: 'Onboarding 与人员管理',
      ja: 'オンボーディングとメンバー管理',
    },
    summary: {
      en: 'A guided onboarding flow for new installs, and workspace people management for everyone after that.',
      zh: '新装有引导式 Onboarding，之后的人员进出交给工作区人员管理。',
      ja: '新規インストール向けのガイド付きオンボーディングと、その後のためのワークスペースメンバー管理。',
    },
  },
  {
    id: 'bots-by-name',
    date: '2026-05-31',
    tags: ['web'],
    version: 'v0.10.0',
    title: {
      en: 'Bots by name',
      zh: '用名字访问 Bot',
      ja: '名前で Bot にアクセス',
    },
    summary: {
      en: 'Bot URLs become name-oriented: /bot/snow instead of an opaque id.',
      zh: 'Bot URL 改为按名字：/bot/snow，而不是一串看不懂的 id。',
      ja: 'Bot の URL が名前ベースに。不透明な ID ではなく /bot/snow です。',
    },
  },

  // --- 2026-05-16 · v0.9.0 -----------------------------------------------
  {
    id: 'local-desktop-runtime',
    date: '2026-05-16',
    tags: ['desktop'],
    version: 'v0.9.0',
    blog: '/blogs/workspace-desktop',
    title: {
      en: 'A desktop app that runs everything locally',
      zh: '完全本地运行的桌面应用',
      ja: 'すべてをローカルで動かすデスクトップアプリ',
    },
    summary: {
      en: 'The desktop app becomes self-contained: a bundled local server with embedded Qdrant and SQLite, a system tray, and no external services to install.',
      zh: '桌面应用自给自足：内嵌 Qdrant 与 SQLite 的本地服务、系统托盘，不需要装任何外部服务。',
      ja: 'デスクトップアプリが自己完結型に：Qdrant と SQLite を内蔵したローカルサーバー、システムトレイ。外部サービスのインストールは不要です。',
    },
  },
  {
    id: 'vnc-desktop',
    date: '2026-05-16',
    tags: ['workspace'],
    version: 'v0.9.0',
    title: {
      en: 'A real desktop in the workspace',
      zh: '工作区里真正的桌面',
      ja: 'ワークスペース内の本物のデスクトップ',
    },
    summary: {
      en: 'Workspace desktops move to VNC inside the container: a full graphical desktop the agent (and you) can see.',
      zh: '工作区桌面改为容器内 VNC：一个 Agent 和你都能看到的完整图形桌面。',
      ja: 'ワークスペースのデスクトップはコンテナ内の VNC に。エージェントも（あなたも）見られる完全なグラフィカルデスクトップです。',
    },
  },
  {
    id: 'prompt-caching',
    date: '2026-05-16',
    tags: ['models'],
    version: 'v0.9.0',
    title: {
      en: 'Prompt caching for Anthropic',
      zh: 'Anthropic Prompt Caching',
      ja: 'Anthropic プロンプトキャッシング',
    },
    summary: {
      en: 'Anthropic prompt caching cuts the cost of long, repeated contexts.',
      zh: '接入 Anthropic prompt caching，长且重复的上下文明显省钱。',
      ja: 'Anthropic のプロンプトキャッシングで、長く繰り返されるコンテキストのコストを削減。',
    },
  },
  {
    id: 'color-schemes',
    date: '2026-05-16',
    tags: ['web'],
    version: 'v0.9.0',
    title: {
      en: 'Appearance color schemes',
      zh: '外观配色方案',
      ja: '外観カラースキーム',
    },
    summary: {
      en: 'Pick a color scheme in Appearance settings.',
      zh: '在外观设置里挑一套配色。',
      ja: '外観設定でカラースキームを選べます。',
    },
  },

  // --- 2026-05-02 · Discuss mode -------------------------------------------
  {
    id: 'discuss-mode',
    date: '2026-05-02',
    tags: ['agents', 'channels'],
    blog: '/blogs/discuss-mode',
    title: {
      en: 'Discuss mode',
      zh: 'Discuss 模式',
      ja: 'Discuss モード',
    },
    summary: {
      en: 'A more proactive group-chat bot: in Discuss mode the agent follows the conversation and decides for itself when to join in.',
      zh: '一个更主动的群聊机器人：Discuss 模式下，Agent 跟着群里的对话走，自己判断什么时候插话。',
      ja: 'より能動的なグループチャット Bot：Discuss モードではエージェントが会話を追い、いつ参加するかを自分で判断します。',
    },
  },

  // --- 2026-04-30 · v0.8.0 -------------------------------------------------
  {
    id: 'tool-approvals',
    date: '2026-04-30',
    tags: ['agents'],
    version: 'v0.8.0',
    title: {
      en: 'Tool calls wait for your approval',
      zh: '工具调用等你批准',
      ja: 'ツール呼び出しは承認待ちに',
    },
    summary: {
      en: 'A tool-call approval workflow: risky operations pause until you approve them.',
      zh: '工具调用审批流程上线：有风险的操作会停下来，等你点头再执行。',
      ja: 'ツール呼び出しの承認ワークフロー：リスクのある操作は、あなたが承認するまで一時停止します。',
    },
  },
  {
    id: 'vscode-chat',
    date: '2026-04-30',
    tags: ['web'],
    version: 'v0.8.0',
    title: {
      en: 'A VSCode-style chat page',
      zh: 'VSCode 式聊天页',
      ja: 'VSCode 風チャットページ',
    },
    summary: {
      en: 'The chat page becomes a multi-tab workspace with a rich sidebar, laid out like an editor.',
      zh: '聊天页变成带多标签工作区和丰富侧栏的布局，像编辑器一样。',
      ja: 'チャットページがリッチなサイドバー付きのマルチタブワークスペースに。エディターのようなレイアウトです。',
    },
  },

  // --- 2026-04-26 · v0.7.2 -------------------------------------------------
  {
    id: 'electron-desktop',
    date: '2026-04-26',
    tags: ['desktop'],
    version: 'v0.7.2',
    title: {
      en: 'The desktop moves to Electron',
      zh: '桌面应用迁移到 Electron',
      ja: 'デスクトップが Electron へ移行',
    },
    summary: {
      en: 'The desktop app is rebuilt on Electron, with a container metrics view and per-call token usage records along for the ride.',
      zh: '桌面应用改用 Electron 重建，顺带带来容器指标视图和按调用记录的 token 用量。',
      ja: 'デスクトップアプリを Electron で再構築。コンテナメトリクスビューとコール単位のトークン使用記録も追加。',
    },
  },

  // --- 2026-04-23 · v0.7.1 -------------------------------------------------
  {
    id: 'slack',
    date: '2026-04-23',
    tags: ['channels'],
    version: 'v0.7.1',
    title: {
      en: 'Slack support',
      zh: '支持 Slack',
      ja: 'Slack 対応',
    },
    summary: {
      en: 'Slack joins the channels, with structured tool-call display that edits in place.',
      zh: 'Slack 加入渠道，工具调用以结构化形式展示并原位更新。',
      ja: 'チャンネルに Slack が加わり、ツール呼び出しは構造化表示でその場更新されます。',
    },
  },
  {
    id: 'transcription',
    date: '2026-04-23',
    tags: ['models'],
    version: 'v0.7.1',
    title: {
      en: 'Voice messages, transcribed',
      zh: '语音消息转写',
      ja: 'ボイスメッセージの文字起こし',
    },
    summary: {
      en: 'Incoming voice messages are transcribed so the agent can read them, with expanded speech provider support.',
      zh: '收到的语音消息会被转写成文字给 Agent 读，语音服务商支持同步扩充。',
      ja: '受信したボイスメッセージは文字起こしされ、エージェントが読めるように。音声プロバイダーの対応も拡充。',
    },
  },
  {
    id: 'schedule-editor',
    date: '2026-04-23',
    tags: ['web'],
    version: 'v0.7.1',
    title: {
      en: 'A structured schedule editor',
      zh: '结构化的定时任务编辑',
      ja: '構造化スケジュールエディター',
    },
    summary: {
      en: 'Create and edit scheduled tasks in a structured UI instead of writing cron lines.',
      zh: '定时任务用结构化界面创建和编辑，不用手写 cron 表达式。',
      ja: '定期タスクを cron 式の手書きではなく、構造化 UI で作成・編集できます。',
    },
  },

  // --- 2026-04-16 · v0.7.0 -------------------------------------------------
  {
    id: 'supermarket',
    date: '2026-04-16',
    tags: ['workspace'],
    version: 'v0.7.0',
    title: {
      en: 'The Supermarket',
      zh: 'Supermarket 超市',
      ja: 'Supermarket（スーパーマーケット）',
    },
    summary: {
      en: 'An integrated MCP and skill marketplace: browse, submit, and install capabilities into your bots.',
      zh: '集成的 MCP 与技能市场：浏览、投稿，然后把能力装进你的 Bot。',
      ja: '統合された MCP とスキルのマーケットプレイス：探して、投稿して、Bot に能力をインストール。',
    },
  },
  {
    id: 'background-tasks',
    date: '2026-04-16',
    tags: ['agents'],
    version: 'v0.7.0',
    title: {
      en: 'Work continues in the background',
      zh: '后台接着干',
      ja: 'バックグラウンドで作業続行',
    },
    summary: {
      en: 'Agents run tasks in the background and notify you when they finish.',
      zh: 'Agent 可以把任务放到后台执行，干完了来通知你。',
      ja: 'エージェントがタスクをバックグラウンドで実行し、終わったら通知してくれます。',
    },
  },
  {
    id: 'image-generation',
    date: '2026-04-16',
    tags: ['models'],
    version: 'v0.7.0',
    title: {
      en: 'Image generation',
      zh: '图像生成',
      ja: '画像生成',
    },
    summary: {
      en: 'Image generation models arrive with a generate_image tool for agents.',
      zh: '图像生成模型上线，Agent 配套拿到 generate_image 工具。',
      ja: '画像生成モデルが登場し、エージェント用の generate_image ツールも追加。',
    },
  },
  {
    id: 'session-info',
    date: '2026-04-16',
    tags: ['web'],
    version: 'v0.7.0',
    title: {
      en: 'Know your session',
      zh: '看清你的会话',
      ja: 'セッションの中身を把握',
    },
    summary: {
      en: 'A session info panel shows message count, context usage, cache stats and active skills — plus /status and /compact commands.',
      zh: '会话信息面板显示消息数、上下文用量、缓存统计与生效技能，还有 /status 和 /compact 命令。',
      ja: 'セッション情報パネルにメッセージ数、コンテキスト使用量、キャッシュ統計、有効なスキルを表示。/status と /compact コマンドも。',
    },
  },
  {
    id: 'copilot-provider',
    date: '2026-04-16',
    tags: ['models'],
    version: 'v0.7.0',
    title: {
      en: 'GitHub Copilot as a provider',
      zh: 'GitHub Copilot 服务商',
      ja: 'GitHub Copilot プロバイダー',
    },
    summary: {
      en: 'Sign in to GitHub Copilot with the device flow and use its models.',
      zh: '用设备码流程登录 GitHub Copilot，直接用它的模型。',
      ja: 'デバイスフローで GitHub Copilot にサインインし、そのモデルを利用できます。',
    },
  },
  {
    id: 'misskey',
    date: '2026-04-16',
    tags: ['channels'],
    version: 'v0.7.0',
    title: {
      en: 'Misskey support',
      zh: '支持 Misskey',
      ja: 'Misskey 対応',
    },
    summary: {
      en: 'A Misskey channel adapter joins the lineup.',
      zh: 'Misskey 渠道适配器加入阵容。',
      ja: 'Misskey チャンネルアダプターがラインナップに加わりました。',
    },
  },
  {
    id: 'gpu-workspaces',
    date: '2026-04-16',
    tags: ['workspace'],
    version: 'v0.7.0',
    title: {
      en: 'GPUs in the workspace',
      zh: '工作区用上 GPU',
      ja: 'ワークスペースで GPU',
    },
    summary: {
      en: 'Workspace containers can attach GPUs through CDI.',
      zh: '工作区容器可以通过 CDI 挂上 GPU。',
      ja: 'ワークスペースコンテナが CDI 経由で GPU を利用できます。',
    },
  },
  {
    id: 'policy-presets',
    date: '2026-04-16',
    tags: ['agents'],
    version: 'v0.7.0',
    title: {
      en: 'Security policy presets',
      zh: '安全策略预设',
      ja: 'セキュリティポリシープリセット',
    },
    summary: {
      en: 'Pick a bot security posture from presets instead of assembling ACL rules by hand.',
      zh: 'Bot 的安全姿态从预设里挑，不用手搓 ACL 规则。',
      ja: 'Bot のセキュリティ態勢をプリセットから選択。ACL ルールを手組みする必要はありません。',
    },
  },

  // --- 2026-03-30 · v0.6.0 -------------------------------------------------
  {
    id: 'new-web-ui',
    date: '2026-03-30',
    tags: ['web'],
    version: 'v0.6.0',
    title: {
      en: 'A brand-new web UI',
      zh: '全新 Web 界面',
      ja: '全く新しい Web UI',
    },
    summary: {
      en: 'The web interface is rebuilt from scratch, with a unified brand icon system and redesigned model cards.',
      zh: 'Web 界面从零重做，配统一的品牌图标体系和重新设计的模型卡片。',
      ja: 'Web インターフェースをゼロから再構築。統一ブランドアイコンシステムと再設計されたモデルカードを備えます。',
    },
  },
  {
    id: 'tauri-desktop',
    date: '2026-03-30',
    tags: ['desktop'],
    version: 'v0.6.0',
    title: {
      en: 'The first desktop app',
      zh: '第一个桌面应用',
      ja: '最初のデスクトップアプリ',
    },
    summary: {
      en: 'Memoh gets its first desktop app, built with Tauri.',
      zh: 'Memoh 有了第一个桌面应用，用 Tauri 构建。',
      ja: 'Memoh に初のデスクトップアプリが登場。Tauri 製です。',
    },
  },
  {
    id: 'auto-compaction',
    date: '2026-03-30',
    tags: ['agents'],
    version: 'v0.6.0',
    title: {
      en: 'Conversations that never overflow',
      zh: '永远不会溢出的对话',
      ja: '溢れない会話',
    },
    summary: {
      en: 'Context compaction automatically summarizes old messages when a conversation gets long, with a ratio setting to control how much is kept.',
      zh: '上下文压缩会在对话变长时自动总结旧消息，保留多少由压缩比例设置控制。',
      ja: '会話が長くなるとコンテキスト圧縮が古いメッセージを自動要約。保持量は圧縮率の設定で調整できます。',
    },
  },
  {
    id: 'wechat',
    date: '2026-03-30',
    tags: ['channels'],
    version: 'v0.6.0',
    title: {
      en: 'WeChat support',
      zh: '支持微信',
      ja: 'WeChat 対応',
    },
    summary: {
      en: 'A WeChat adapter with QR-code sign-in brings bots to the biggest chat app.',
      zh: '微信适配器支持扫码登录，Bot 开进最大的聊天应用。',
      ja: 'QR コードサインイン付きの WeChat アダプターで、Bot が最大のチャットアプリへ。',
    },
  },
  {
    id: 'matrix',
    date: '2026-03-30',
    tags: ['channels'],
    version: 'v0.6.0',
    title: {
      en: 'Matrix support',
      zh: '支持 Matrix',
      ja: 'Matrix 対応',
    },
    summary: {
      en: 'First-round Matrix support lands for the self-hosting crowd.',
      zh: '第一阶段的 Matrix 支持落地，献给自部署党。',
      ja: 'セルフホスト派のための Matrix 対応（第一弾）が登場。',
    },
  },
  {
    id: 'openai-codex',
    date: '2026-03-30',
    tags: ['agents'],
    version: 'v0.6.0',
    title: {
      en: 'OpenAI Codex support',
      zh: '支持 OpenAI Codex',
      ja: 'OpenAI Codex 対応',
    },
    summary: {
      en: 'OpenAI Codex can do the agent work.',
      zh: 'OpenAI Codex 可以来干 Agent 的活了。',
      ja: 'OpenAI Codex がエージェントの仕事をこなせるようになりました。',
    },
  },
  {
    id: 'provider-presets-15',
    date: '2026-03-30',
    tags: ['models'],
    version: 'v0.6.0',
    title: {
      en: 'Fifteen provider presets',
      zh: '十五个服务商预设',
      ja: '15 のプロバイダープリセット',
    },
    summary: {
      en: 'Fifteen provider presets ship built in, and search/TTS providers are auto-created at startup with an enable toggle.',
      zh: '内置十五个服务商预设；搜索与 TTS 服务商启动时自动创建，带启用开关。',
      ja: '15 のプロバイダープリセットを内蔵。検索と TTS のプロバイダーは起動時に自動作成され、有効化トグル付きです。',
    },
  },
  {
    id: 'per-message-model',
    date: '2026-03-30',
    tags: ['web'],
    version: 'v0.6.0',
    title: {
      en: 'Switch models mid-conversation',
      zh: '聊到一半换模型',
      ja: '会話の途中でモデルを切り替え',
    },
    summary: {
      en: 'Override the model and reasoning effort per message, without leaving the conversation.',
      zh: '每条消息都能单独指定模型和推理强度，不用离开对话。',
      ja: 'メッセージごとにモデルと推論強度を上書き。会話を離れる必要はありません。',
    },
  },
  {
    id: 'timezones',
    date: '2026-03-30',
    tags: ['agents'],
    version: 'v0.6.0',
    title: {
      en: 'Schedules respect timezones',
      zh: '定时任务认时区了',
      ja: 'スケジュールがタイムゾーンに対応',
    },
    summary: {
      en: 'Schedules and user runtime respect timezones, with a searchable timezone picker.',
      zh: '定时任务与用户运行时都认时区，还有可搜索的时区选择器。',
      ja: 'スケジュールとユーザーランタイムがタイムゾーンを尊重。検索可能なタイムゾーンセレクター付き。',
    },
  },

  // --- 2026-03-16 · v0.5.0 -------------------------------------------------
  {
    id: 'qq',
    date: '2026-03-16',
    tags: ['channels'],
    version: 'v0.5.0',
    title: {
      en: 'QQ support',
      zh: '支持 QQ',
      ja: 'QQ 対応',
    },
    summary: {
      en: 'QQ joins the channels with an image message pipeline; Discord and Feishu gain quoted-message context.',
      zh: 'QQ 加入渠道并带图片消息管线；Discord 与飞书支持引用消息上下文。',
      ja: '画像メッセージパイプライン付きで QQ がチャンネルに参加。Discord と Feishu は引用メッセージのコンテキストに対応。',
    },
  },
  {
    id: 'web-terminal',
    date: '2026-03-16',
    tags: ['workspace'],
    version: 'v0.5.0',
    title: {
      en: 'A terminal in the browser',
      zh: '浏览器里的终端',
      ja: 'ブラウザの中のターミナル',
    },
    summary: {
      en: 'Every bot container gets an interactive web terminal, so you can poke around the agent’s computer yourself.',
      zh: '每个 Bot 容器都有交互式 Web 终端，亲自上去翻翻 Agent 的电脑。',
      ja: 'すべての Bot コンテナに対話型 Web ターミナルが付きます。エージェントのコンピューターを自分で覗けます。',
    },
  },
  {
    id: 'tts',
    date: '2026-03-16',
    tags: ['models'],
    version: 'v0.5.0',
    title: {
      en: 'Bots can speak',
      zh: 'Bot 会说话了',
      ja: 'Bot が話せるように',
    },
    summary: {
      en: 'A TTS system gives bots a voice for their replies.',
      zh: 'TTS 系统让 Bot 能把回复念出来。',
      ja: 'TTS システムにより、Bot が返信を音声で話せます。',
    },
  },
  {
    id: 'gmail-oauth',
    date: '2026-03-16',
    tags: ['channels'],
    version: 'v0.5.0',
    title: {
      en: 'Gmail over OAuth',
      zh: 'Gmail OAuth 登录',
      ja: 'OAuth での Gmail',
    },
    summary: {
      en: 'The Gmail provider signs in with OAuth2 instead of app passwords.',
      zh: 'Gmail 用 OAuth2 登录，不再需要应用专用密码。',
      ja: 'Gmail プロバイダーがアプリパスワードではなく OAuth2 でサインインします。',
    },
  },
  {
    id: 'message-abort',
    date: '2026-03-16',
    tags: ['web'],
    version: 'v0.5.0',
    title: {
      en: 'Stop a reply mid-stream',
      zh: '回复说一半也能停',
      ja: '返信を途中で停止',
    },
    summary: {
      en: 'Abort a streaming reply over WebSocket when you have already read enough.',
      zh: '看够了就停：流式回复可以通过 WebSocket 中止。',
      ja: 'もう十分読んだら停止。ストリーミング返信を WebSocket 経由で中断できます。',
    },
  },
  {
    id: 'guest-acl',
    date: '2026-03-16',
    tags: ['agents'],
    version: 'v0.5.0',
    title: {
      en: 'Guest access control',
      zh: '访客访问控制',
      ja: 'ゲストアクセス制御',
    },
    summary: {
      en: 'Guest chat ACLs and source-aware trigger rules decide who the bot answers, and where.',
      zh: '访客聊天 ACL 与按来源的触发规则，决定 Bot 答谁、在哪儿答。',
      ja: 'ゲストチャットの ACL とソース別トリガールールが、Bot が誰にどこで答えるかを決めます。',
    },
  },

  // --- 2026-03-07 · v0.4.0 -------------------------------------------------
  {
    id: 'agent-browser',
    date: '2026-03-07',
    tags: ['workspace'],
    version: 'v0.4.0',
    title: {
      en: 'The agent browser',
      zh: 'Agent 浏览器',
      ja: 'エージェントブラウザ',
    },
    summary: {
      en: 'Agents get a browser of their own for reading and acting on the web.',
      zh: 'Agent 有了自己的浏览器，上网读页面、做操作。',
      ja: 'エージェントが Web を読み、操作するための専用ブラウザを手に入れました。',
    },
  },
  {
    id: 'snapshots-rollback',
    date: '2026-03-07',
    tags: ['workspace'],
    version: 'v0.4.0',
    title: {
      en: 'Snapshots and rollback',
      zh: '快照与回滚',
      ja: 'スナップショットとロールバック',
    },
    summary: {
      en: 'Container data gains explicit workflows with snapshots you can roll back to.',
      zh: '容器数据有了明确的工作流：打快照，随时回滚。',
      ja: 'コンテナデータに明示的なワークフローが追加。スナップショットを取り、いつでもロールバックできます。',
    },
  },

  // --- 2026-03-04 · v0.3.0 -------------------------------------------------
  {
    id: 'model-import',
    date: '2026-03-04',
    tags: ['models'],
    version: 'v0.3.0',
    title: {
      en: 'Import models, probe included',
      zh: '模型导入，自带探测',
      ja: 'モデルインポート（プローブ付き）',
    },
    summary: {
      en: 'Import models from a provider, with per-model probe testing that auto-detects what each one can do.',
      zh: '从服务商导入模型，按模型探测自动识别它能干什么。',
      ja: 'プロバイダーからモデルをインポート。モデルごとのプローブテストが各モデルの能力を自動検出します。',
    },
  },
  {
    id: 'mcp-oauth',
    date: '2026-03-04',
    tags: ['agents'],
    version: 'v0.3.0',
    title: {
      en: 'MCP over OAuth',
      zh: 'MCP 支持 OAuth',
      ja: 'OAuth での MCP',
    },
    summary: {
      en: 'Connect MCP servers that require OAuth sign-in.',
      zh: '需要 OAuth 登录的 MCP 服务也能接了。',
      ja: 'OAuth サインインが必要な MCP サーバーにも接続できます。',
    },
  },
  {
    id: 'read-media',
    date: '2026-03-04',
    tags: ['agents'],
    version: 'v0.3.0',
    title: {
      en: 'Agents can look at images',
      zh: 'Agent 能看图了',
      ja: 'エージェントが画像を見られる',
    },
    summary: {
      en: 'The read_media tool lets the model view an image on demand; loop detection keeps runaway agents in check.',
      zh: 'read_media 工具让模型按需看图；循环检测防止 Agent 原地打转。',
      ja: 'read_media ツールでモデルが必要に応じて画像を閲覧。ループ検出が暴走エージェントを抑えます。',
    },
  },
  {
    id: 'telegram-drafts',
    date: '2026-03-04',
    tags: ['channels'],
    version: 'v0.3.0',
    title: {
      en: 'Telegram streams like typing',
      zh: 'Telegram 像打字一样流式输出',
      ja: 'タイピングのように流れる Telegram',
    },
    summary: {
      en: 'Private chats stream replies through sendMessageDraft, so the answer grows like someone typing.',
      zh: '私聊用 sendMessageDraft 做流式输出，回复像有人在打字一样慢慢长出来。',
      ja: 'プライベートチャットでは sendMessageDraft で返信をストリーミング。誰かがタイプしているように答えが伸びていきます。',
    },
  },

  // --- 2026-03-01 · v0.2.0 -------------------------------------------------
  {
    id: 'email',
    date: '2026-03-01',
    tags: ['channels'],
    version: 'v0.2.0',
    title: {
      en: 'Email support',
      zh: '支持邮件',
      ja: 'メール対応',
    },
    summary: {
      en: 'An email service with multi-adapter support: bots can read and send mail.',
      zh: '多适配器的邮件服务，Bot 可以收信、发信。',
      ja: 'マルチアダプター対応のメールサービス。Bot がメールを読み書きできます。',
    },
  },
  {
    id: 'search-providers',
    date: '2026-03-01',
    tags: ['models'],
    version: 'v0.2.0',
    title: {
      en: 'Nine search providers',
      zh: '九家搜索服务商',
      ja: '9 つの検索プロバイダー',
    },
    summary: {
      en: 'Tavily plus eight more search providers: you pick who answers your agent’s web searches.',
      zh: 'Tavily 加上另外八家搜索服务商：Agent 搜网页用谁家，你说了算。',
      ja: 'Tavily と 8 つの検索プロバイダー。エージェントの Web 検索を誰に任せるかを選べます。',
    },
  },
  {
    id: 'file-manager',
    date: '2026-03-01',
    tags: ['workspace'],
    version: 'v0.2.0',
    title: {
      en: 'A file manager in the chat',
      zh: '聊天页里的文件管理器',
      ja: 'チャットページのファイルマネージャー',
    },
    summary: {
      en: 'Browse the bot’s files right from the chat page, with paginated safe reads for big files.',
      zh: '在聊天页直接浏览 Bot 的文件，大文件分页安全读取。',
      ja: 'チャットページから Bot のファイルを直接閲覧。大きなファイルはページ分割で安全に読み込みます。',
    },
  },
  {
    id: 'schedule-page',
    date: '2026-03-01',
    tags: ['web'],
    version: 'v0.2.0',
    title: {
      en: 'The schedule page',
      zh: '计划任务页',
      ja: 'スケジュールページ',
    },
    summary: {
      en: 'Scheduled tasks get a page of their own, next to heartbeats and token-usage stats.',
      zh: '定时任务有了自己的页面，旁边是心跳机制和 token 用量统计。',
      ja: '定期タスクに専用ページが登場。ハートビートとトークン使用統計も並びます。',
    },
  },

  // --- 2026-02 · firsts ------------------------------------------------------
  {
    id: 'first-release',
    date: '2026-02-23',
    tags: ['milestone'],
    version: 'v0.1.0',
    title: {
      en: 'The first release',
      zh: '第一个正式版本',
      ja: '最初のリリース',
    },
    summary: {
      en: 'The first tagged release: Apple Container support, Feishu webhooks, Bing and Google search, and downloadable binaries.',
      zh: '第一个打上 tag 的版本：支持 Apple Container、飞书 webhook、Bing 与 Google 搜索，并提供可下载的二进制。',
      ja: 'v0.1.0 — 最初のタグ付きリリース：Apple Container 対応、Feishu Webhook、Bing・Google 検索、ダウンロード可能なバイナリ。',
    },
  },
  {
    id: 'hello-memoh',
    date: '2026-02-16',
    tags: ['milestone'],
    blog: '/blogs/introduction-to-memoh',
    title: {
      en: 'Hello, Memoh',
      zh: 'Memoh，你好',
      ja: 'こんにちは、Memoh',
    },
    summary: {
      en: 'Memoh is introduced to the world: the case for an always-on, containerized home agent.',
      zh: 'Memoh 首次与大家见面：一个常驻在线、容器化的家庭 Agent 的构想。',
      ja: 'Memoh が世界に初公開：常時稼働するコンテナ化ホームエージェントの構想。',
    },
  },

  // --- 2026-01 · the beginning ----------------------------------------------
  {
    id: 'where-it-started',
    date: '2026-01-09',
    tags: ['milestone'],
    title: {
      en: 'Where it started',
      zh: '一切的起点',
      ja: 'すべての始まり',
    },
    summary: {
      en: 'The first commit lands on January 9. Within the month: long-term memory, a Telegram bot, MCP tools and containerized workspaces. The project takes the name Memoh on January 12, and the Go rewrite begins on January 20.',
      zh: '1 月 9 日，第一条提交落地。当月之内：长期记忆、Telegram 机器人、MCP 工具与容器化工作区相继出现；1 月 12 日项目定名 Memoh，1 月 20 日开始 Go 重写。',
      ja: '1 月 9 日、最初のコミット。同月中に長期メモリー、Telegram Bot、MCP ツール、コンテナ化ワークスペースが登場。1 月 12 日にプロジェクト名が Memoh に決まり、1 月 20 日に Go での書き直しが始まりました。',
    },
  },
] as const

// ---------------------------------------------------------------------------
// Resolved accessors
// ---------------------------------------------------------------------------

export type ChangelogEntry = {
  id: string
  date: string
  tags: { id: ChangelogTagId; label: string }[]
  version?: string
  releaseUrl?: string
  blog?: string
  title: string
  summary: string
  highlights: string[]
}

export const getChangelogEntries = (locale: string): ChangelogEntry[] => {
  const resolved = resolveLocale(locale)
  return entries.map((entry) => ({
    id: entry.id,
    date: entry.date,
    tags: entry.tags.map((id) => ({ id, label: tags[id][resolved] })),
    version: entry.version,
    releaseUrl: entry.version ? `https://github.com/felinics/Memoh/releases/tag/${entry.version}` : undefined,
    blog: entry.blog,
    title: entry.title[resolved],
    summary: entry.summary[resolved],
    highlights: (entry.highlights ?? []).map((h) => h[resolved]),
  }))
}
