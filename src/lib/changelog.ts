// Changelog content for /changelog — what shipped in Memoh, month by month.
//
// Self-contained like src/lib/guides.ts: UI strings and entries live here
// (keyed by locale) so the changelog never conflicts with in-flight locale-file
// work and can be moved out as a unit later.
//
// Entries are distilled from the release notes of github.com/felinics/Memoh
// (v0.1.0 … v1.0.3) plus product launches announced on the blog. Newest first.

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
    en: 'Everything that shipped in Memoh since January 2026: new channels, the desktop app, cloud computers, and the road to 1.0 and beyond.',
    zh: 'Memoh 自 2026 年 1 月以来的所有更新：新渠道、桌面应用、云电脑，以及通往 1.0 与之后的路。',
    ja: '2026 年 1 月以降の Memoh のすべての更新：新しいチャンネル、デスクトップアプリ、クラウドコンピューター、そして 1.0 への道のり。',
  },
  title: { en: 'Changelog', zh: '更新日志', ja: '更新履歴' },
  subtitle: {
    en: 'What shipped in Memoh, from the first commit to now.',
    zh: '从第一条提交到现在，Memoh 发布过的每一步。',
    ja: '最初のコミットから現在まで、Memoh がリリースしてきたすべて。',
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

// ---------------------------------------------------------------------------
// Entries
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
  {
    id: 'generative-ui',
    date: '2026-12-08',
    tags: ['web', 'workspace'],
    version: 'v1.0.3',
    title: {
      en: 'Inline generative UI and file previews',
      zh: '行内生成式界面与文件预览',
      ja: 'インライン生成 UI とファイルプレビュー',
    },
    summary: {
      en: 'Conversations gain inline generative interfaces, and the workspace file viewer learns to preview documents in place.',
      zh: '对话里可以生成行内界面，工作区文件查看器也能原地预览文档了。',
      ja: '会話にインラインの生成インターフェースが加わり、ワークスペースのファイルビューアーでドキュメントをその場でプレビューできます。',
    },
    highlights: [
      {
        en: 'Inline generative UI components and a declarative SVG canvas for answers.',
        zh: '行内生成式界面组件，以及用于回答的声明式 SVG 画板。',
        ja: 'インライン生成 UI コンポーネントと、回答用の宣言的 SVG キャンバス。',
      },
      {
        en: 'PDF and DOCX preview inside the file viewer and attachment panel.',
        zh: '文件查看器与附件面板支持 PDF、DOCX 内联预览。',
        ja: 'ファイルビューアーと添付パネルで PDF・DOCX をインラインプレビュー。',
      },
      {
        en: 'A rebuilt launch screen with progress, and provider errors passed through verbatim so failures are explainable.',
        zh: '重做的启动画面带上了进度提示；模型服务商的报错原样透传，失败不再没来由。',
        ja: '進捗付きに作り直された起動画面。プロバイダーのエラーはそのまま表示され、失敗の理由が分かります。',
      },
      {
        en: 'Faster first paint: the login page no longer waits for chat code, and panels load on demand.',
        zh: '首屏更快：登录页不再等待聊天代码，面板按需加载。',
        ja: '初期表示が高速化：ログインページはチャットのコードを待たず、パネルはオンデマンドで読み込み。',
      },
    ],
  },
  {
    id: 'schedule-reminders',
    date: '2026-11-08',
    tags: ['agents', 'channels'],
    version: 'v1.0.2',
    title: {
      en: 'Scheduled-task reminders and editing in place',
      zh: '定时任务提醒与原位编辑',
      ja: '定期タスクのリマインダーとその場編集',
    },
    summary: {
      en: 'Scheduled tasks can now remind you in the app and on your chat platforms, and sent messages can be edited where they are.',
      zh: '定时任务可以在应用内和社交平台上提醒你；已发送的消息可以原位编辑。',
      ja: '定期タスクがアプリ内とチャットプラットフォームでリマインドできるようになり、送信済みメッセージはその場で編集できます。',
    },
    highlights: [
      {
        en: 'Per-task reminders, in-app or through your connected IM channels.',
        zh: '按任务配置提醒，走应用内或已接入的 IM 渠道。',
        ja: 'タスクごとのリマインダーを、アプリ内または接続済みの IM チャンネルで。',
      },
      {
        en: 'Claude Code accounts sign in inside the workspace, with quota shown.',
        zh: 'Claude Code 账号在工作区内登录，额度直接可见。',
        ja: 'Claude Code アカウントはワークスペース内でログインし、残り枠が表示されます。',
      },
      {
        en: 'Edit your messages in place, and pick which key sends.',
        zh: '用户消息原位编辑，发送键可以自己选。',
        ja: 'メッセージをその場で編集でき、送信キーも選べます。',
      },
    ],
  },
  {
    id: 'memoh-1-0',
    date: '2026-11-01',
    tags: ['milestone'],
    version: 'v1.0.1',
    title: { en: 'Memoh 1.0', zh: 'Memoh 1.0', ja: 'Memoh 1.0' },
    summary: {
      en: 'The first stable major release — ten months after the first commit.',
      zh: '第一个正式大版本 —— 距第一条提交十个月。',
      ja: '最初の安定版メジャーリリース。最初のコミットから 10 か月。',
    },
    highlights: [
      {
        en: 'Unread states and system notifications for sessions.',
        zh: '会话未读状态与系统通知。',
        ja: 'セッションの未読状態とシステム通知。',
      },
      {
        en: 'Add Memoh to your phone home screen (PWA).',
        zh: '手机端可添加到主屏幕（PWA）。',
        ja: 'スマートフォンのホーム画面に追加可能（PWA）。',
      },
      {
        en: 'Import models from a server-managed models.dev catalog.',
        zh: '从服务端管理的 models.dev 目录导入模型。',
        ja: 'サーバー管理の models.dev カタログからモデルをインポート。',
      },
      {
        en: 'Smarter long sessions: in-run compaction with history checkpoints, reusing the provider prefix cache.',
        zh: '长会话更聪明：run 内压缩配合 history checkpoint，复用服务商前缀缓存。',
        ja: '長いセッションがより賢く：履歴チェックポイント付きの実行中圧縮で、プロバイダーのプレフィックスキャッシュを再利用。',
      },
      {
        en: 'Publish images and files through Markdown references; Telegram topic groups keep each topic its own session.',
        zh: '通过 Markdown 引用发布图片和文件；Telegram 话题群按话题区分会话。',
        ja: 'Markdown 参照で画像やファイルを配信。Telegram のトピックグループはトピックごとにセッションを分離。',
      },
    ],
  },
  {
    id: 'help-skill-and-inspector',
    date: '2026-10-19',
    tags: ['agents', 'web', 'channels'],
    version: 'v0.22.0',
    title: {
      en: 'A built-in help skill and a context inspector',
      zh: '内置帮助 skill 与上下文检查器',
      ja: '組み込みヘルプスキルとコンテキストインスペクター',
    },
    summary: {
      en: 'Your agent can now answer product questions from the official docs, and you can see exactly what fills its context window.',
      zh: 'Agent 现在能依据官方文档回答产品问题；上下文窗口里装了什么，也能看得一清二楚。',
      ja: 'エージェントが公式ドキュメントに基づいて製品の質問に答えられるようになり、コンテキストウィンドウの中身も正確に確認できます。',
    },
    highlights: [
      {
        en: 'Built-in memoh-help skill: agents answer product questions from the docs.',
        zh: '内置 memoh-help skill，让 Agent 依据文档回答产品问题。',
        ja: '組み込みの memoh-help スキルで、エージェントがドキュメントに基づいて回答。',
      },
      {
        en: 'Context usage redrawn as a grid, with a full Context Inspector.',
        zh: '上下文用量改为方格图展示，并配上完整的 Context Inspector。',
        ja: 'コンテキスト使用量をグリッドで再描画し、完全なコンテキストインスペクターを搭載。',
      },
      {
        en: 'Grok Build joins as a direct runtime.',
        zh: '接入 Grok Build 直连运行时。',
        ja: 'Grok Build が直接ランタイムとして追加。',
      },
      {
        en: 'Scheduled-task cards expand to show every run; sessions support multi-select and batch delete.',
        zh: '定时任务卡片展开可看每次运行；会话支持多选与批量删除。',
        ja: '定期タスクのカードを展開して各実行を確認。セッションの複数選択と一括削除に対応。',
      },
      {
        en: 'Feishu replies stream through CardKit with Markdown cards.',
        zh: '飞书回复改走 CardKit 流式 Markdown 卡片。',
        ja: 'Feishu の返信は CardKit 経由のストリーミング Markdown カードに。',
      },
    ],
  },
  {
    id: 'tracing-and-budgets',
    date: '2026-10-05',
    tags: ['agents', 'models', 'workspace'],
    version: 'v0.21.0',
    title: {
      en: 'Tracing, budgets and runs that survive restarts',
      zh: '链路追踪、执行预算与可恢复的运行',
      ja: 'トレーシング、実行予算、再起動に耐える実行',
    },
    summary: {
      en: 'Operations work: OpenTelemetry tracing, configurable execution budgets, and sessions that resume after a graceful shutdown.',
      zh: '一版运维向的更新：OpenTelemetry 链路追踪、可配置的执行预算，以及优雅停机后能续跑的会话。',
      ja: '運用面のアップデート：OpenTelemetry トレーシング、設定可能な実行予算、グレースフルシャットダウン後に再開するセッション。',
    },
    highlights: [
      {
        en: 'OpenTelemetry tracing across turns, model calls and tool calls (off by default).',
        zh: '为 turn、模型调用与工具调用加上 OpenTelemetry 链路（默认关闭）。',
        ja: 'ターン・モデル呼び出し・ツール呼び出しに OpenTelemetry トレースを追加（デフォルトはオフ）。',
      },
      {
        en: 'Custom memory models, with memory usage recorded.',
        zh: '支持自定义记忆模型，并记录记忆用量。',
        ja: 'カスタムメモリーモデルに対応し、メモリー使用量を記録。',
      },
      {
        en: 'Codex quota and reset time shown for ChatGPT accounts; OpenCode joins as a provider.',
        zh: '显示 ChatGPT 账户的 Codex 额度与重置时间；新增 OpenCode Provider。',
        ja: 'ChatGPT アカウントの Codex 残量とリセット時刻を表示。OpenCode プロバイダーを追加。',
      },
      {
        en: 'QQ direct messages stream through the official stream_messages API.',
        zh: 'QQ 单聊接入官方流式消息接口。',
        ja: 'QQ の DM が公式ストリーミング API に対応。',
      },
      {
        en: 'Browse and pick remote folders when creating a Folder.',
        zh: '新建 Folder 时可浏览并选择远程设备目录。',
        ja: 'フォルダー作成時にリモートデバイスのディレクトリを参照して選択可能。',
      },
    ],
  },
  {
    id: 'apps-and-voice',
    date: '2026-09-15',
    tags: ['workspace', 'desktop', 'agents'],
    version: 'v0.20.0',
    title: {
      en: 'Apps, voice input and desktop auto-update',
      zh: '应用（Apps）、语音输入与桌面端自动更新',
      ja: 'アプリ、音声入力、デスクトップ自動アップデート',
    },
    summary: {
      en: 'Supermarket resources become one App model you can install from the chat sidebar, the composer learns to listen, and the desktop app updates itself.',
      zh: 'Supermarket 资源统一为「应用」模型，聊天侧栏即可安装；输入框学会了听写；桌面应用会自己更新了。',
      ja: 'Supermarket のリソースがひとつのアプリモデルに統合され、チャットのサイドバーからインストール可能に。入力欄は音声を聞き取り、デスクトップアプリは自動で更新されます。',
    },
    highlights: [
      {
        en: 'Connectors, MCP servers and skills unified as Apps, installable from the sidebar, with authorization at install time.',
        zh: '连接器、MCP 与技能统一为「应用」，侧栏直接安装，安装时完成授权。',
        ja: 'コネクタ・MCP・スキルがアプリとして統合。サイドバーからインストールでき、インストール時に認可。',
      },
      {
        en: 'Agent credentials move into an encrypted store; Codex gains a direct runtime.',
        zh: 'Agent 凭据改存加密存储；Codex 增加直连运行时。',
        ja: 'エージェントの資格情報は暗号化ストアへ。Codex に直接ランタイムを追加。',
      },
      {
        en: 'Voice input with Qwen ASR transcription, replacing the composer line in place.',
        zh: '语音输入接入 Qwen ASR 转写，就地替换输入行。',
        ja: 'Qwen ASR による音声入力。入力行をその場で置き換え。',
      },
      {
        en: 'Steer a running session or queue a follow-up without interrupting it.',
        zh: '运行中的会话可以实时引导（steer），也可以排队追加消息而不打断它。',
        ja: '実行中のセッションをリアルタイムで誘導したり、中断せずにフォローアップをキューに入れたり。',
      },
      {
        en: 'Desktop updates itself in the background; Telegram animated stickers become visible to models.',
        zh: '桌面端后台自动更新；Telegram 动画贴纸对模型可见了。',
        ja: 'デスクトップはバックグラウンドで自動更新。Telegram のアニメーションステッカーがモデルから見えるように。',
      },
    ],
  },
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
      en: 'Memoh Cloud launches: hosted computers for your agents with a desktop, filesystem and network — always on, even with your laptop closed. Plans start at $5 a month.',
      zh: 'Memoh Cloud 上线：为 Agent 托管的云电脑，带桌面、文件系统和网络 —— 合上笔记本也一直在线。每月 5 美元起。',
      ja: 'Memoh Cloud が登場：デスクトップ・ファイルシステム・ネットワークを備えた、エージェントのためのホスト型コンピューター。ノート PC を閉じても常時稼働。月額 5 ドルから。',
    },
  },
  {
    id: 'bot-agents',
    date: '2026-08-30',
    tags: ['agents', 'web'],
    version: 'v0.19.0',
    title: {
      en: 'Configurable bot agents',
      zh: '可配置的 Bot Agent',
      ja: '設定可能な Bot エージェント',
    },
    summary: {
      en: 'Each bot can carry its own set of agents, and the chat UI gets sharper about what is doing the work.',
      zh: '每个 Bot 可以带上自己的一组 Agent，聊天界面也更清楚地标出活是谁干的。',
      ja: '各 Bot が独自のエージェント群を持てるようになり、チャット UI では誰が作業しているかが明確になります。',
    },
    highlights: [
      {
        en: 'Connector tool calls marked with their connector logo.',
        zh: '连接器的工具调用标上了来源 logo。',
        ja: 'コネクタのツール呼び出しにコネクタのロゴを表示。',
      },
      {
        en: 'Drag-and-drop file upload for workspace files and chat.',
        zh: '工作区文件与聊天支持拖拽上传。',
        ja: 'ワークスペースのファイルとチャットでドラッグ＆ドロップのアップロードに対応。',
      },
      {
        en: 'Instant stream catch-up when you return to a tab.',
        zh: '切回标签页时，流式输出瞬间追帧到位。',
        ja: 'タブに戻った瞬間、ストリーミング出力が即座に追いつきます。',
      },
    ],
  },
  {
    id: 'computer-access-and-mobile',
    date: '2026-08-17',
    tags: ['workspace', 'web', 'agents'],
    version: 'v0.18.0',
    title: {
      en: 'Computer access, a mobile shell and live subagents',
      zh: 'Computer Access、移动端与可旁观的子代理',
      ja: 'コンピューターアクセス、モバイルシェル、ライブサブエージェント',
    },
    summary: {
      en: 'Agents can continue work on your computers, Memoh works properly on a phone, and subagent sessions become live — you can watch them and talk to them.',
      zh: 'Agent 可以接着在你的电脑上干活，手机上也能好好用 Memoh 了；子代理会话变成实时的 —— 可以旁观，也可以直接对话。',
      ja: 'エージェントがあなたのコンピューターで作業を続けられるようになり、Memoh はスマートフォンでも快適に。サブエージェントのセッションはライブになり、観察も対話もできます。',
    },
    highlights: [
      {
        en: 'Computer Access with a Continue-on picker: hand a task to one of your machines.',
        zh: 'Computer Access 配 Continue-on 选择器：把任务交给你的某台电脑接着做。',
        ja: 'Continue-on セレクター付きコンピューターアクセス：タスクを自分のマシンに引き継ぎ。',
      },
      {
        en: 'A real mobile shell: route depth, stacked settings, touch affordances.',
        zh: '真正的移动端壳层：路由层级、堆叠式设置与触控交互。',
        ja: '本格的なモバイルシェル：ルート階層、スタック式設定、タッチ操作。',
      },
      {
        en: 'Live subagent sessions with incremental persistence and direct chat.',
        zh: '子代理会话实时持久化，可直接与其对话。',
        ja: 'サブエージェントセッションの増分永続化と直接チャット。',
      },
      {
        en: 'Per-schedule execution parameters and per-bot working directories.',
        zh: '每个定时任务可单独配置执行参数；每个 Bot 有自己的工作目录。',
        ja: 'スケジュールごとの実行パラメータと、Bot ごとの作業ディレクトリ。',
      },
      {
        en: 'Settings autosave everywhere; PDFs route natively to file-capable models; the desktop is on by default for new bots.',
        zh: '设置全面自动保存；PDF 原生交给支持文件输入的模型；新 Bot 默认启用桌面。',
        ja: '設定はどこでも自動保存。PDF はファイル入力対応モデルへネイティブにルーティング。新しい Bot ではデスクトップがデフォルトで有効。',
      },
    ],
  },
  {
    id: 'split-chats-remote-computers',
    date: '2026-07-29',
    tags: ['web', 'agents', 'models'],
    version: 'v0.17.0',
    title: {
      en: 'Side-by-side chats and remote computers',
      zh: '并排会话与远程电脑',
      ja: '並列チャットとリモートコンピューター',
    },
    summary: {
      en: 'Run several chat panels at once, and let agents reach computers beyond their container.',
      zh: '同时开多个聊天面板；Agent 也能触达容器之外的电脑了。',
      ja: '複数のチャットパネルを同時に開き、エージェントはコンテナの外のコンピューターにも手が届くように。',
    },
    highlights: [
      {
        en: 'Concurrent chat session panels in one window.',
        zh: '一个窗口里并排多个会话面板。',
        ja: 'ひとつのウィンドウで複数のセッションパネルを並列表示。',
      },
      {
        en: 'Remote runtime: host-level access to other computers.',
        zh: '远程运行时：主机级接入其他电脑。',
        ja: 'リモートランタイム：ホストレベルで他のコンピューターへアクセス。',
      },
      {
        en: 'OpenAI Codex device authorization and GitHub Copilot on shared OAuth, both with managed model catalogs.',
        zh: 'OpenAI Codex 设备授权与 GitHub Copilot 共享 OAuth，模型目录统一托管。',
        ja: 'OpenAI Codex のデバイス認可と GitHub Copilot の共有 OAuth。モデルカタログはマネージド。',
      },
      {
        en: 'ask_user questions adapt to every channel; approvals, command results and errors unify into a composer dock.',
        zh: 'ask_user 提问适配所有渠道；审批、命令结果与报错统一进输入框 dock。',
        ja: 'ask_user の質問が全チャンネルに適応。承認・コマンド結果・エラーはコンポーザードックに統合。',
      },
    ],
  },
  {
    id: 'desktop-remote-server',
    date: '2026-07-11',
    tags: ['desktop', 'web'],
    version: 'v0.16.0',
    title: {
      en: 'Point the desktop app at any server',
      zh: '桌面应用可连接远程服务器',
      ja: 'デスクトップアプリから任意のサーバーへ接続',
    },
    summary: {
      en: 'The desktop app connects to remote Memoh servers, and signing in gets a new look.',
      zh: '桌面应用可以连到远程的 Memoh 服务器；登录界面也换了新装。',
      ja: 'デスクトップアプリがリモートの Memoh サーバーに接続できるようになり、サインイン画面も一新。',
    },
  },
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
    highlights: [
      {
        en: 'Turn DAG history with fork, edit and retry.',
        zh: 'Turn DAG 历史，支持 Fork、Edit、Retry。',
        ja: 'フォーク・編集・リトライ対応のターン DAG 履歴。',
      },
      {
        en: 'Hermes ACP agent support and Codex device-code auth.',
        zh: '支持 Hermes ACP Agent；Codex 设备码登录。',
        ja: 'Hermes ACP エージェント対応と Codex デバイスコード認証。',
      },
      {
        en: 'Provider templates, group chats as bot members, and a styled macOS DMG installer.',
        zh: 'Provider 模板、群聊可作为 Bot 访问成员、macOS DMG 安装器美化。',
        ja: 'プロバイダーテンプレート、グループチャットの Bot メンバー化、macOS DMG インストーラーの刷新。',
      },
      {
        en: 'Python joins the workspace toolkit; slash quick actions become backend-authoritative.',
        zh: '工作区工具箱加入 Python；斜杠快捷操作改由后端统一下发。',
        ja: 'ワークスペースツールキットに Python を追加。スラッシュクイックアクションはバックエンド主導に。',
      },
    ],
  },
  {
    id: 'line-and-rich-messages',
    date: '2026-06-24',
    tags: ['channels', 'web'],
    version: 'v0.14.0',
    title: {
      en: 'LINE support and richer IM replies',
      zh: '支持 LINE 与更丰富的 IM 回复',
      ja: 'LINE 対応とよりリッチな IM 返信',
    },
    summary: {
      en: 'LINE joins the channel lineup, and outbound IM messages learn rich formatting.',
      zh: 'LINE 加入渠道阵容；发往 IM 的消息支持富格式渲染。',
      ja: 'チャンネルに LINE が加わり、IM への送信メッセージがリッチなフォーマットに対応。',
    },
    highlights: [
      {
        en: 'LINE channel support.',
        zh: '新增 LINE 渠道。',
        ja: 'LINE チャンネルに対応。',
      },
      {
        en: 'Video generation providers.',
        zh: '新增视频生成服务商。',
        ja: '動画生成プロバイダーを追加。',
      },
      {
        en: 'VS Code-style preview tabs; localhost links from markdown or terminal open in a browser tab.',
        zh: 'VS Code 式预览标签页；Markdown 和终端里的 localhost 链接直接在浏览器标签中打开。',
        ja: 'VS Code 風プレビュータブ。Markdown やターミナルの localhost リンクはブラウザタブで開きます。',
      },
      {
        en: 'Active subagents shown in the session info panel.',
        zh: '会话信息面板显示正在运行的子代理。',
        ja: 'セッション情報パネルに実行中のサブエージェントを表示。',
      },
    ],
  },
  {
    id: 'japanese-hooks-patch',
    date: '2026-06-17',
    tags: ['web', 'agents', 'channels'],
    version: 'v0.13.0',
    title: {
      en: 'Japanese UI, bot hooks and apply_patch',
      zh: '日语界面、Bot Hooks 与 apply_patch',
      ja: '日本語 UI、Bot フック、apply_patch',
    },
    summary: {
      en: 'Memoh speaks Japanese, bots gain hooks, and agents get a proper patch tool.',
      zh: 'Memoh 会说日语了，Bot 有了 hooks，Agent 拿到了正经的补丁工具。',
      ja: 'Memoh が日本語に対応。Bot にフックが加わり、エージェントに本格的なパッチツールが登場。',
    },
    highlights: [
      {
        en: 'Japanese locale across the UI.',
        zh: '全界面日语支持。',
        ja: 'UI 全体で日本語ロケールに対応。',
      },
      {
        en: 'Bot hooks and an apply_patch tool; semantic memory compaction.',
        zh: 'Bot hooks 与 apply_patch 工具；语义化记忆压缩。',
        ja: 'Bot フックと apply_patch ツール、セマンティックなメモリー圧縮。',
      },
      {
        en: 'Web fetch providers, trusted Supermarket plugin bundles with install scripts.',
        zh: '网页抓取服务商；受信任的 Supermarket 插件包与安装脚本。',
        ja: 'Web フェッチプロバイダー、インストールスクリプト付きの信頼済み Supermarket プラグインバンドル。',
      },
      {
        en: 'Keyboard-shortcut settings, font preferences, and a conversation minimap on the scroll rail.',
        zh: '快捷键设置页、字体偏好，以及滚动条上的会话 minimap。',
        ja: 'キーボードショートカット設定、フォント設定、スクロールレールの会話ミニマップ。',
      },
    ],
  },
  {
    id: 'plugin-marketplace',
    date: '2026-06-09',
    tags: ['workspace', 'agents'],
    version: 'v0.12.0',
    title: {
      en: 'The plugin marketplace',
      zh: '插件市场',
      ja: 'プラグインマーケットプレイス',
    },
    summary: {
      en: 'A marketplace for plugins arrives, along with provider presets and resource limits for workspaces.',
      zh: '插件市场上线，还带来了 Provider 预设选择器与工作区资源限制。',
      ja: 'プラグインのマーケットプレイスが登場。プロバイダープリセットとワークスペースのリソース制限も。',
    },
    highlights: [
      {
        en: 'Plugin marketplace system with a provider preset picker.',
        zh: '插件市场系统，配 Provider 预设选择器。',
        ja: 'プロバイダープリセットピッカー付きのプラグインマーケット。',
      },
      {
        en: 'Workspace resource limits and Kata container runtime support.',
        zh: '工作区资源限制，支持 Kata 容器运行时。',
        ja: 'ワークスペースのリソース制限と Kata コンテナランタイム対応。',
      },
      {
        en: 'Onboarding integrates Codex and Claude Code with bring-your-own-key.',
        zh: 'Onboarding 集成 Codex 与 Claude Code，自带密钥即可用。',
        ja: 'オンボーディングに Codex と Claude Code を統合（BYOK）。',
      },
    ],
  },
  {
    id: 'claude-code-acp',
    date: '2026-06-03',
    tags: ['agents', 'web'],
    version: 'v0.11.0',
    title: {
      en: 'Claude Code joins via ACP',
      zh: 'Claude Code 通过 ACP 加入',
      ja: 'Claude Code が ACP 経由で参加',
    },
    summary: {
      en: 'Claude Code runs inside Memoh over ACP, the workspace gains a browser tab, and agents can pause to ask you a question.',
      zh: 'Claude Code 经 ACP 跑进了 Memoh；工作区多了浏览器标签页；Agent 可以暂停下来问你问题。',
      ja: 'Claude Code が ACP 経由で Memoh 内で動作。ワークスペースにブラウザタブが加わり、エージェントは一時停止して質問できます。',
    },
    highlights: [
      {
        en: 'Claude Code ACP support.',
        zh: '支持 Claude Code ACP。',
        ja: 'Claude Code の ACP に対応。',
      },
      {
        en: 'A browser tab inside the workspace.',
        zh: '工作区内置浏览器标签页。',
        ja: 'ワークスペース内のブラウザタブ。',
      },
      {
        en: 'ask_user pause-and-resume flow; member access grants on the bot Access page.',
        zh: 'ask_user 暂停/恢复流程；Bot 访问页支持成员授权。',
        ja: 'ask_user の一時停止と再開フロー。Bot アクセスページでのメンバー権限付与。',
      },
    ],
  },
  {
    id: 'computer-use-and-backups',
    date: '2026-05-31',
    tags: ['agents', 'workspace', 'web'],
    version: 'v0.10.0',
    title: {
      en: 'Computer Use and bot backups',
      zh: 'Computer Use 与 Bot 备份',
      ja: 'コンピューター操作と Bot バックアップ',
    },
    summary: {
      en: 'Agents learn to see and operate their desktop, and a whole bot can be exported and restored.',
      zh: 'Agent 学会了看屏幕、动鼠标；整个 Bot 可以导出、再导入恢复。',
      ja: 'エージェントがデスクトップを見て操作できるように。Bot 全体のエクスポートとリストアも可能に。',
    },
    highlights: [
      {
        en: 'Accessibility-based Computer Use: computer_observe and computer_action.',
        zh: '基于无障碍接口的 Computer Use：computer_observe 与 computer_action。',
        ja: 'アクセシビリティベースのコンピューター操作：computer_observe と computer_action。',
      },
      {
        en: 'Codex as an ACP agent with the Memoh tool bridge.',
        zh: 'Codex 作为 ACP Agent 接入，带 Memoh 工具桥。',
        ja: 'Memoh ツールブリッジ付きの ACP エージェントとして Codex が参加。',
      },
      {
        en: 'An onboarding flow, workspace people management, and name-based bot URLs.',
        zh: 'Onboarding 流程、工作区人员管理，以及按名字访问的 Bot URL。',
        ja: 'オンボーディングフロー、ワークスペースのメンバー管理、名前ベースの Bot URL。',
      },
      {
        en: 'Bot backup export/import with per-section restore.',
        zh: 'Bot 备份导出/导入，可按模块选择性恢复。',
        ja: 'セクション単位で復元できる Bot バックアップのエクスポート／インポート。',
      },
    ],
  },
  {
    id: 'local-desktop-runtime',
    date: '2026-05-16',
    tags: ['desktop', 'workspace'],
    version: 'v0.9.0',
    blog: '/blogs/workspace-desktop',
    title: {
      en: 'A desktop app that runs everything locally',
      zh: '一个完全本地运行的桌面应用',
      ja: 'すべてをローカルで動かすデスクトップアプリ',
    },
    summary: {
      en: 'The desktop app becomes self-contained: a bundled local server with embedded vector store and SQLite, a system tray, and a real desktop inside every workspace.',
      zh: '桌面应用自给自足了：内嵌向量库与 SQLite 的本地服务、系统托盘，以及每个工作区里真正的图形桌面。',
      ja: 'デスクトップアプリが自己完結型に：ベクトルストアと SQLite を内蔵したローカルサーバー、システムトレイ、そして各ワークスペース内の本物のデスクトップ。',
    },
    highlights: [
      {
        en: 'Local workspace runtime with embedded Qdrant and SQLite — no external services needed.',
        zh: '本地工作区运行时内嵌 Qdrant 与 SQLite，无需任何外部服务。',
        ja: 'Qdrant と SQLite を内蔵したローカルランタイム。外部サービス不要。',
      },
      {
        en: 'Workspace desktops move to VNC inside the container.',
        zh: '工作区桌面改为容器内 VNC。',
        ja: 'ワークスペースのデスクトップはコンテナ内 VNC に移行。',
      },
      {
        en: 'Anthropic prompt caching; appearance color schemes.',
        zh: '支持 Anthropic prompt caching；外观新增配色方案。',
        ja: 'Anthropic プロンプトキャッシングに対応。外観にカラースキームを追加。',
      },
    ],
  },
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
  {
    id: 'tool-approvals',
    date: '2026-04-30',
    tags: ['agents', 'web'],
    version: 'v0.8.0',
    title: {
      en: 'Tool approvals and a multi-tab workspace',
      zh: '工具审批与多标签工作区',
      ja: 'ツール承認とマルチタブワークスペース',
    },
    summary: {
      en: 'Risky tool calls now wait for your approval, and the chat page becomes a VSCode-style workspace with tabs and a rich sidebar.',
      zh: '有风险的工具调用会先等你批准；聊天页变成了 VSCode 式的多标签工作区。',
      ja: 'リスクのあるツール呼び出しは承認待ちに。チャットページはタブ付きの VSCode 風ワークスペースになりました。',
    },
  },
  {
    id: 'electron-desktop',
    date: '2026-04-26',
    tags: ['desktop'],
    version: 'v0.7.2',
    title: {
      en: 'The desktop app moves to Electron',
      zh: '桌面应用迁移到 Electron',
      ja: 'デスクトップアプリが Electron へ移行',
    },
    summary: {
      en: 'The desktop app is rebuilt on Electron, with container metrics and per-call token usage records along for the ride.',
      zh: '桌面应用改用 Electron 重建，顺带带来了容器指标视图和按调用记录的 token 用量。',
      ja: 'デスクトップアプリを Electron で再構築。コンテナメトリクスとコールごとのトークン使用記録も追加。',
    },
  },
  {
    id: 'slack-and-transcription',
    date: '2026-04-23',
    tags: ['channels', 'models'],
    version: 'v0.7.1',
    title: {
      en: 'Slack support and voice transcription',
      zh: '支持 Slack 与语音转写',
      ja: 'Slack 対応と音声文字起こし',
    },
    summary: {
      en: 'Slack joins the channels, voice messages get transcribed, and scheduled tasks gain a structured editor.',
      zh: 'Slack 加入渠道，语音消息可以转写，定时任务有了结构化编辑界面。',
      ja: 'チャンネルに Slack が加わり、ボイスメッセージの文字起こしに対応。定期タスクには構造化エディターが登場。',
    },
  },
  {
    id: 'supermarket',
    date: '2026-04-16',
    tags: ['workspace', 'agents', 'models'],
    version: 'v0.7.0',
    title: {
      en: 'The Supermarket',
      zh: 'Supermarket 超市',
      ja: 'Supermarket（スーパーマーケット）',
    },
    summary: {
      en: 'An MCP and skill marketplace opens its doors, agents learn to work in the background and notify you, and images can be generated in chat.',
      zh: 'MCP 与技能市场开张；Agent 学会了后台干活再来通知你；聊天里可以生成图片了。',
      ja: 'MCP とスキルのマーケットプレイスがオープン。エージェントはバックグラウンドで作業して通知できるようになり、チャットで画像生成も可能に。',
    },
    highlights: [
      {
        en: 'Supermarket: an integrated MCP & skill marketplace.',
        zh: 'Supermarket：集成的 MCP 与技能市场。',
        ja: 'Supermarket：統合された MCP＆スキルマーケット。',
      },
      {
        en: 'Background task execution with notifications.',
        zh: '后台任务执行与完成通知。',
        ja: '通知付きのバックグラウンドタスク実行。',
      },
      {
        en: 'Image generation models and a generate_image tool; a session info panel with context and cache stats, plus /status and /compact.',
        zh: '图像生成模型与 generate_image 工具；会话信息面板显示上下文与缓存统计，新增 /status、/compact 命令。',
        ja: '画像生成モデルと generate_image ツール。コンテキストとキャッシュ統計を示すセッション情報パネル、/status と /compact コマンド。',
      },
      {
        en: 'GitHub Copilot as a provider, a Misskey channel, GPU support for workspace containers, and bot security policy presets.',
        zh: 'GitHub Copilot 服务商、Misskey 渠道、工作区容器 GPU 支持，以及 Bot 安全策略预设。',
        ja: 'GitHub Copilot プロバイダー、Misskey チャンネル、ワークスペースコンテナの GPU 対応、Bot セキュリティポリシープリセット。',
      },
    ],
  },
  {
    id: 'new-web-ui',
    date: '2026-03-30',
    tags: ['web', 'desktop', 'channels'],
    version: 'v0.6.0',
    title: {
      en: 'A brand-new web UI and the first desktop app',
      zh: '全新 Web 界面与第一个桌面应用',
      ja: '全く新しい Web UI と最初のデスクトップアプリ',
    },
    summary: {
      en: 'The web interface is rebuilt from scratch, the first desktop app ships (Tauri), and long conversations start compacting themselves.',
      zh: 'Web 界面从头重做；第一个桌面应用（Tauri）发布；长对话开始自动压缩。',
      ja: 'Web インターフェースをゼロから再構築。最初のデスクトップアプリ（Tauri）が登場し、長い会話は自動で圧縮されるように。',
    },
    highlights: [
      {
        en: 'A brand-new web UI with a unified brand icon system.',
        zh: '全新 Web UI，统一的品牌图标体系。',
        ja: '統一ブランドアイコンシステムを備えた新しい Web UI。',
      },
      {
        en: 'Automatic context compaction summarizes old messages.',
        zh: '上下文自动压缩，把旧消息总结归档。',
        ja: '自動コンテキスト圧縮が古いメッセージを要約。',
      },
      {
        en: 'WeChat (QR login) and Matrix channels; OpenAI Codex support; 15 provider presets.',
        zh: '微信（扫码）与 Matrix 渠道；OpenAI Codex 支持；15 个服务商预设。',
        ja: 'WeChat（QR ログイン）と Matrix チャンネル、OpenAI Codex 対応、15 のプロバイダープリセット。',
      },
      {
        en: 'Per-message model and reasoning-effort override; timezone support for schedules.',
        zh: '每条消息可单独指定模型与推理强度；定时任务支持时区。',
        ja: 'メッセージごとのモデル・推論強度の指定。スケジュールのタイムゾーン対応。',
      },
    ],
  },
  {
    id: 'qq-terminal-tts',
    date: '2026-03-16',
    tags: ['channels', 'workspace'],
    version: 'v0.5.0',
    title: {
      en: 'QQ, a web terminal and a voice',
      zh: 'QQ、Web 终端与语音',
      ja: 'QQ、Web ターミナル、音声',
    },
    summary: {
      en: 'QQ joins the channels, every bot container gets an interactive terminal in the browser, and bots can speak through TTS.',
      zh: 'QQ 加入渠道；每个 Bot 容器在浏览器里有了交互式终端；Bot 可以用 TTS 开口说话。',
      ja: 'チャンネルに QQ が加わり、各 Bot コンテナにブラウザ上の対話型ターミナルが登場。TTS で Bot が話せるように。',
    },
    highlights: [
      {
        en: 'QQ channel with an image pipeline; quoted-message context for Discord and Feishu.',
        zh: 'QQ 渠道带图片管线；Discord 与飞书支持引用消息上下文。',
        ja: '画像パイプライン付き QQ チャンネル。Discord と Feishu の引用メッセージコンテキスト。',
      },
      {
        en: 'Interactive web terminal for bot containers.',
        zh: 'Bot 容器的交互式 Web 终端。',
        ja: 'Bot コンテナの対話型 Web ターミナル。',
      },
      {
        en: 'A TTS system, Gmail OAuth, message abort, and guest chat access control.',
        zh: 'TTS 系统、Gmail OAuth、消息中止，以及访客聊天访问控制。',
        ja: 'TTS システム、Gmail OAuth、メッセージ中断、ゲストチャットのアクセス制御。',
      },
    ],
  },
  {
    id: 'agent-browser',
    date: '2026-03-07',
    tags: ['workspace', 'agents'],
    version: 'v0.4.0',
    title: {
      en: 'The agent browser',
      zh: 'Agent 浏览器',
      ja: 'エージェントブラウザ',
    },
    summary: {
      en: 'Agents get a browser of their own, tools consolidate into a built-in MCP server, and container data gains snapshots with rollback.',
      zh: 'Agent 有了自己的浏览器；工具整合进内置 MCP；容器数据支持快照与回滚。',
      ja: 'エージェント専用のブラウザが登場。ツールは組み込み MCP に統合され、コンテナデータはスナップショットとロールバックに対応。',
    },
  },
  {
    id: 'model-import-mcp-oauth',
    date: '2026-03-04',
    tags: ['models', 'agents'],
    version: 'v0.3.0',
    title: {
      en: 'Model import and MCP OAuth',
      zh: '模型导入与 MCP OAuth',
      ja: 'モデルインポートと MCP OAuth',
    },
    summary: {
      en: 'Import models straight from your providers, connect MCP servers over OAuth, and let agents look at images with read_media.',
      zh: '从服务商一键导入模型，MCP 支持 OAuth 连接，Agent 可以用 read_media 看图了。',
      ja: 'プロバイダーからモデルを直接インポート。MCP は OAuth 接続に対応し、エージェントは read_media で画像を見られます。',
    },
    highlights: [
      {
        en: 'Model import with per-model probe testing and auto-detection.',
        zh: '模型导入配按模型探测与自动识别。',
        ja: 'モデルごとのプローブテストと自動検出付きのモデルインポート。',
      },
      {
        en: 'Agent loop detection; message timestamps in chat.',
        zh: 'Agent 循环检测；聊天显示消息时间戳。',
        ja: 'エージェントのループ検出。チャットにメッセージのタイムスタンプを表示。',
      },
      {
        en: 'Telegram streams through message drafts in private chats.',
        zh: 'Telegram 私聊用 draft 实现流式输出。',
        ja: 'Telegram のプライベートチャットでドラフト経由のストリーミング。',
      },
    ],
  },
  {
    id: 'email-search-files',
    date: '2026-03-01',
    tags: ['channels', 'workspace'],
    version: 'v0.2.0',
    title: {
      en: 'Email, nine search providers and a file manager',
      zh: '邮件、九家搜索服务商与文件管理器',
      ja: 'メール、9 つの検索プロバイダー、ファイルマネージャー',
    },
    summary: {
      en: 'Bots can read and send email, search the web through nine providers, and you can browse their files from the chat page.',
      zh: 'Bot 能收发邮件、通过九家服务商搜索网页；它的文件可以直接在聊天页浏览。',
      ja: 'Bot がメールを読み書きし、9 つのプロバイダーで Web 検索。ファイルはチャットページから直接閲覧できます。',
    },
    highlights: [
      {
        en: 'Email service with multi-adapter support.',
        zh: '多适配器的邮件服务。',
        ja: 'マルチアダプター対応のメールサービス。',
      },
      {
        en: 'Tavily plus eight more search providers.',
        zh: 'Tavily 与另外八家搜索服务商。',
        ja: 'Tavily と 8 つの検索プロバイダーを追加。',
      },
      {
        en: 'A file manager in the chat page, a schedule page, heartbeats and token-usage stats.',
        zh: '聊天页内的文件管理器、计划任务页、心跳机制与 token 用量统计。',
        ja: 'チャットページのファイルマネージャー、スケジュールページ、ハートビート、トークン使用統計。',
      },
    ],
  },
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
      en: 'v0.1.0 — the first tagged release: Apple Container support, Feishu webhooks, Bing and Google search, and downloadable binaries.',
      zh: 'v0.1.0 —— 第一个打上 tag 的版本：支持 Apple Container、飞书 webhook、Bing 与 Google 搜索，并提供可下载的二进制。',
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
      en: 'The first commit lands on January 9. Within the month: long-term memory, a Telegram bot, MCP tools and containerized workspaces — the project takes the name Memoh on January 12, and the Go rewrite begins on January 20.',
      zh: '1 月 9 日，第一条提交落地。当月之内：长期记忆、Telegram 机器人、MCP 工具与容器化工作区相继出现 —— 1 月 12 日项目定名 Memoh，1 月 20 日开始 Go 重写。',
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
