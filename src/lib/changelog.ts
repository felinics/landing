// Changelog content for /changelog — what shipped in Memoh, day by day.
// Items are dated by the commit that landed them; releases and launches
// additionally appear as announcement cards on their own date.
//
// Self-contained like src/lib/guides.ts: UI strings and entries live here
// (keyed by locale) so the changelog never conflicts with in-flight locale-file
// work and can be moved out as a unit later.
//
// Grok-changelog-style structure: releases grouped by month, each release a
// titled block of one-line items under New / Improved / Fixed. Sources: the
// release notes of github.com/felinics/Memoh (v0.1.0 … v1.0.3), launches
// announced on the blog, and user-visible changes from Memoh Cloud and the
// ecosystem repos (Supermarket registry, Connect-It, docs site, status page).
// Newest first.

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
  updated: { en: 'Updated', zh: '更新于', ja: '更新：' },
  updatesSuffix: { en: 'updates', zh: '项更新', ja: '件の更新' },
  kindNew: { en: 'New', zh: '新增', ja: '新機能' },
  kindImproved: { en: 'Improved', zh: '改进', ja: '改善' },
  kindFixed: { en: 'Fixed', zh: '修复', ja: '修正' },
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
// Tags — product areas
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
// Releases — a dated, titled block of one-line items under New/Improved/Fixed
// ---------------------------------------------------------------------------

export type ChangelogItemKind = 'new' | 'improved' | 'fixed'

export const changelogItemKinds: readonly ChangelogItemKind[] = ['new', 'improved', 'fixed']

type ItemSource = {
  kind: ChangelogItemKind
  /** ISO date (YYYY-MM-DD) the change landed — the commit date, not the release date. */
  date: string
  tags: readonly ChangelogTagId[]
  text: Localized
}

type ReleaseSource = {
  /** Anchor id, stable once published. */
  id: string
  /** ISO date (YYYY-MM-DD) the release shipped. */
  date: string
  /** GitHub release tag; renders a release-notes link. */
  version?: string
  /** Internal blog path; renders a read-the-post link. */
  blog?: string
  /** Area tags for a summary-only block (items carry their own). */
  tags?: readonly ChangelogTagId[]
  title: Localized
  /** Lead paragraph for milestone blocks. */
  summary?: Localized
  items?: readonly ItemSource[]
}

const releases: readonly ReleaseSource[] = [
  {
    id: 'memoh-1-5',
    date: '2026-12-22',
    blog: '/blogs/memoh-1-5',
    tags: ['milestone'],
    title: { en: 'Memoh 1.5', zh: 'Memoh 1.5', ja: 'Memoh 1.5' },
    summary: {
      en: 'The first major release since 1.0. Bots can now answer with interfaces you can use, every Bot has a face of its own, and your teammates can join you.',
      zh: '1.0 之后的第一个大版本。Bot 现在可以用可操作的界面来回答问题，每个 Bot 都有了自己的形象，你的队友也可以加入进来。',
      ja: '1.0 以来初のメジャーリリース。Bot は操作できるインターフェースで答えられるようになり、各 Bot が自分の顔を持ち、チームメイトも参加できます。',
    },
    items: [
      {
        kind: 'new',
        date: '2026-12-23',
        tags: ['milestone', 'web'],
        text: {
          en: 'Answers you can work in: sliders, forms and live calculators rendered right inside the conversation.',
          zh: '可以直接操作的回答：滑块、表单和实时计算器直接渲染在对话里。',
          ja: '操作できる回答：スライダー、フォーム、ライブ計算機が会話の中にそのまま表示されます。',
        },
      },
      {
        kind: 'new',
        date: '2026-12-22',
        tags: ['milestone', 'web'],
        text: {
          en: 'A face for every Bot, so a sidebar full of agents stays legible.',
          zh: '每个 Bot 都有自己的形象，一侧栏的 Agent 一眼就能认出来。',
          ja: 'すべての Bot に顔が付き、サイドバーに並ぶエージェントがひと目で分かります。',
        },
      },
      {
        kind: 'new',
        date: '2026-12-22',
        tags: ['milestone', 'web'],
        text: {
          en: 'Room for your team: teammates can join and work with the same Bots.',
          zh: '为团队留出位置：队友可以加入，与同一批 Bot 协作。',
          ja: 'チームのための空間：チームメイトが参加し、同じ Bot と一緒に働けます。',
        },
      },
    ],
  },
  {
    id: 'cloud-billing-inhouse',
    date: '2026-12-21',
    tags: ['cloud'],
    title: {
      en: 'Billing, fully in-house',
      zh: '订阅计费全面自管',
      ja: '課金を完全内製化',
    },
    items: [
      {
        kind: 'improved',
        date: '2026-12-21',
        tags: ['cloud'],
        text: {
          en: 'Existing Stripe-hosted subscriptions moved into the platform’s own billing; renewals, invoices and charges now close the loop inside Memoh Cloud.',
          zh: '存量的 Stripe 托管订阅全部迁入平台自管计费，续费、发票与扣款都在 Memoh Cloud 内闭环。',
          ja: '既存の Stripe ホスト型サブスクリプションをプラットフォーム自前の課金へ移行。更新・請求書・決済が Memoh Cloud 内で完結します。',
        },
      },
    ],
  },
  {
    id: 'v1-0-3',
    date: '2026-12-08',
    version: 'v1.0.3',
    title: {
      en: 'Generative answers and document previews',
      zh: '生成式回答与文档预览',
      ja: '生成型の回答とドキュメントプレビュー',
    },
    items: [
      {
        kind: 'new',
        date: '2026-11-29',
        tags: ['web', 'agents'],
        text: {
          en: 'The agent can build small interfaces and draw on a declarative SVG canvas right inside its reply.',
          zh: 'Agent 可以在回复里直接搭出小界面，或在声明式 SVG 画板上作图。',
          ja: 'エージェントが返信の中に小さなインターフェースを組み立てたり、宣言的 SVG キャンバスに描画したりできます。',
        },
      },
      {
        kind: 'new',
        date: '2026-11-17',
        tags: ['workspace', 'web'],
        text: {
          en: 'The workspace file viewer and the attachment panel preview PDF and DOCX documents in place, no download needed.',
          zh: '工作区文件查看器与附件面板可以原地预览 PDF 和 DOCX 文档，不用再下载。',
          ja: 'ワークスペースのファイルビューアーと添付パネルで、PDF と DOCX をその場でプレビュー。ダウンロード不要です。',
        },
      },
      {
        kind: 'improved',
        date: '2026-11-11',
        tags: ['web'],
        text: {
          en: 'The loading screen is rebuilt with a progress line, a hint when things are slow, and a proper failure state instead of an endless spinner.',
          zh: '启动加载画面重做：有进度线、加载慢时的提示，失败时也有明确状态，不再是转不完的圈。',
          ja: 'ローディング画面を刷新：進捗ライン、遅いときのヒント、明確な失敗状態。終わらないスピナーはもうありません。',
        },
      },
      {
        kind: 'improved',
        date: '2026-11-11',
        tags: ['web'],
        text: {
          en: 'The login page no longer waits for the chat code to download, and panels and language packs load on demand.',
          zh: '登录页不再等待聊天界面代码下载完成，面板与语言包改为按需加载。',
          ja: 'ログインページはチャットコードのダウンロードを待たず、パネルと言語パックはオンデマンドで読み込まれます。',
        },
      },
      {
        kind: 'improved',
        date: '2026-11-19',
        tags: ['models'],
        text: {
          en: 'When a model provider fails, Memoh shows the upstream error verbatim, so you can tell a bad key from a rate limit at a glance.',
          zh: '模型服务商出错时，上游报错原样透传并展示：是密钥错了还是被限流，一眼就能分辨。',
          ja: 'モデルプロバイダーの障害時、上流のエラーをそのまま表示。キーの問題かレート制限か、ひと目で分かります。',
        },
      },
      {
        kind: 'fixed',
        date: '2026-11-13',
        tags: ['web'],
        text: {
          en: 'Opening a session no longer waits forever for a snapshot; a failed history load shows a notice and a retry.',
          zh: '打开会话不再无限等待快照，历史加载失败时给出提示与重试。',
          ja: 'セッションを開くときスナップショットを待ち続けなくなり、履歴の読み込み失敗時は通知とリトライを表示します。',
        },
      },
      {
        kind: 'fixed',
        date: '2026-11-13',
        tags: ['agents'],
        text: {
          en: 'Bot state no longer bleeds across bots, and model operations fail loudly instead of silently.',
          zh: '跨 Bot 的状态不再串写，模型操作出错不再静默。',
          ja: 'Bot をまたいで状態が混ざらなくなり、モデル操作のエラーは黙って失敗しません。',
        },
      },
      {
        kind: 'fixed',
        date: '2026-11-11',
        tags: ['desktop'],
        text: {
          en: 'A dropped connection during desktop auto-update no longer pops an error box; uncaught errors go to the log.',
          zh: '桌面端自动更新断连不再弹报错框，未捕获的错误写进日志。',
          ja: 'デスクトップの自動更新中に接続が切れてもエラーダイアログは出ず、未捕捉のエラーはログに記録されます。',
        },
      },
    ],
  },
  {
    id: 'memoh-pay',
    date: '2026-11-29',
    tags: ['cloud'],
    title: {
      en: 'Memoh Pay: subscriptions and a wallet of our own',
      zh: 'Memoh Pay：自管订阅与钱包',
      ja: 'Memoh Pay:自前のサブスクリプションとウォレット',
    },
    items: [
      {
        kind: 'new',
        date: '2026-11-29',
        tags: ['cloud'],
        text: {
          en: 'A new wallet system: gifted credits spend first, refundable blocks are tracked and expire cleanly, plan changes prorate by the second, and coupons stack.',
          zh: '全新钱包体系：赠送额度优先消耗，可退额度按块追踪、到期回收，升降档按秒折算，优惠券可以叠加。',
          ja: '新しいウォレットシステム：付与クレジットを優先消費し、返金可能なブロックを追跡、期限切れは回収。プラン変更は秒単位で日割り、クーポンの併用も可能です。',
        },
      },
      {
        kind: 'new',
        date: '2026-11-29',
        tags: ['cloud'],
        text: {
          en: 'Airwallex joins as a payment channel, with multi-currency settlement.',
          zh: '新增 Airwallex 支付渠道，支持多币种结算。',
          ja: '決済チャンネルに Airwallex が加わり、多通貨決済に対応。',
        },
      },
      {
        kind: 'new',
        date: '2026-11-01',
        tags: ['cloud'],
        text: {
          en: 'Sign in with Google One Tap.',
          zh: '登录页支持 Google 一键登录（One Tap）。',
          ja: 'Google One Tap でのログインに対応。',
        },
      },
      {
        kind: 'improved',
        date: '2026-11-29',
        tags: ['cloud'],
        text: {
          en: 'Payment channels consolidate to Stripe and Airwallex; direct Alipay and QR checkout retire.',
          zh: '支付渠道收敛为 Stripe 与 Airwallex，下线支付宝直连与二维码收银。',
          ja: '決済チャンネルを Stripe と Airwallex に集約。Alipay 直結と QR レジは廃止しました。',
        },
      },
    ],
  },
  {
    id: 'v1-0-2',
    date: '2026-11-08',
    version: 'v1.0.2',
    title: {
      en: 'Scheduled-task reminders and editing in place',
      zh: '定时任务提醒与原位编辑',
      ja: '定期タスクのリマインダーとその場編集',
    },
    items: [
      {
        kind: 'new',
        date: '2026-11-07',
        tags: ['agents', 'channels'],
        text: {
          en: 'Each scheduled task can notify you when it runs: in the app, or through the IM channels you have connected.',
          zh: '每个定时任务都可以在运行时提醒你：走应用内通知，或你已接入的 IM 渠道。',
          ja: '各定期タスクが実行時に通知できます。アプリ内でも、接続済みの IM チャンネル経由でも。',
        },
      },
      {
        kind: 'new',
        date: '2026-11-06',
        tags: ['agents'],
        text: {
          en: 'Claude Code accounts sign in inside the workspace, and the remaining quota shows right there.',
          zh: 'Claude Code 账号在工作区内完成登录，剩余额度就显示在旁边。',
          ja: 'Claude Code アカウントはワークスペース内でログインし、残り枠がその場に表示されます。',
        },
      },
      {
        kind: 'improved',
        date: '2026-11-03',
        tags: ['web'],
        text: {
          en: 'Edit a sent message where it sits, with smooth repositioning on save and retry; the composer lets you pick which key sends.',
          zh: '已发送的消息可以原地编辑，保存与重试时平滑定位；输入框还支持自己选发送键。',
          ja: '送信済みメッセージをその場で編集でき、保存とリトライ時はスムーズに位置調整。送信キーも選べます。',
        },
      },
      {
        kind: 'fixed',
        date: '2026-11-08',
        tags: ['agents'],
        text: {
          en: 'Bots use one effective timezone, so the agent and its cron schedules no longer drift apart.',
          zh: '统一 Bot 的有效时区，Agent 与定时任务的 cron 不再错开。',
          ja: 'Bot のタイムゾーンが統一され、エージェントと cron スケジュールがずれなくなりました。',
        },
      },
      {
        kind: 'fixed',
        date: '2026-11-03',
        tags: ['web'],
        text: {
          en: 'A send stopped before the first word returns to the composer.',
          zh: '吐字前停止的发送会退回输入框。',
          ja: '最初の一文字が出る前に停止した送信は、入力欄に戻ります。',
        },
      },
    ],
  },
  {
    id: 'memoh-1-0',
    date: '2026-11-01',
    version: 'v1.0.1',
    tags: ['milestone'],
    title: { en: 'Memoh 1.0', zh: 'Memoh 1.0', ja: 'Memoh 1.0' },
    summary: {
      en: 'The first stable major release, ten months after the first commit.',
      zh: '第一个正式大版本，距第一条提交十个月。',
      ja: '最初の安定版メジャーリリース。最初のコミットから 10 か月。',
    },
    items: [
      {
        kind: 'new',
        date: '2026-11-02',
        tags: ['web'],
        text: {
          en: 'Sessions track an unread state, and finished work can raise a system notification so you do not have to keep the tab open.',
          zh: '会话有了未读状态，完成的工作可以弹系统通知，不用一直盯着标签页。',
          ja: 'セッションが未読状態を持ち、完了した作業はシステム通知でお知らせ。タブを開きっぱなしにする必要はありません。',
        },
      },
      {
        kind: 'new',
        date: '2026-10-19',
        tags: ['web'],
        text: {
          en: 'With a PWA manifest and icons, Memoh installs to your phone home screen and opens like a native app.',
          zh: '有了 PWA manifest 与图标，Memoh 可以装到手机主屏幕，像原生应用一样打开。',
          ja: 'PWA マニフェストとアイコンにより、Memoh をスマートフォンのホーム画面に追加して、ネイティブアプリのように開けます。',
        },
      },
      {
        kind: 'new',
        date: '2026-10-25',
        tags: ['models'],
        text: {
          en: 'The server manages a models.dev catalog, so adding a model is picking it from a list instead of typing its parameters by hand.',
          zh: '服务端托管 models.dev 目录：加模型变成从列表里挑，而不是手填参数。',
          ja: 'サーバーが models.dev カタログを管理。モデルの追加はパラメータの手入力ではなく、リストから選ぶだけに。',
        },
      },
      {
        kind: 'new',
        date: '2026-10-22',
        tags: ['agents', 'web'],
        text: {
          en: 'Agents publish images and files by referencing them in Markdown; the file lands in the chat, not in a path you have to go find.',
          zh: 'Agent 在 Markdown 里引用图片和文件就能发布出来，文件直接出现在聊天里，而不是一个要你自己去找的路径。',
          ja: 'エージェントは Markdown で参照するだけで画像やファイルを配信。ファイルは探しに行くパスではなく、チャットに直接届きます。',
        },
      },
      {
        kind: 'improved',
        date: '2026-10-24',
        tags: ['agents'],
        text: {
          en: 'Compaction now happens inside a run at step boundaries, with history checkpoints instead of overlays, and it reuses the provider prefix cache.',
          zh: '压缩改在 run 内的步骤边界进行，用 history checkpoint 取代覆盖层，还能复用服务商的前缀缓存。',
          ja: '圧縮は実行中のステップ境界で行われ、オーバーレイの代わりに履歴チェックポイントを使用。プロバイダーのプレフィックスキャッシュも再利用します。',
        },
      },
      {
        kind: 'improved',
        date: '2026-10-22',
        tags: ['channels'],
        text: {
          en: 'Telegram topic groups keep each topic as its own session, and replies are delivered back to the topic they came from.',
          zh: 'Telegram 话题群按话题区分会话，回复会投递回它来自的那个话题。',
          ja: 'Telegram のトピックグループではトピックごとにセッションを分離し、返信は元のトピックに届けられます。',
        },
      },
      {
        kind: 'fixed',
        date: '2026-10-22',
        tags: ['agents'],
        text: {
          en: 'Switching bots no longer aborts the other bot’s running task.',
          zh: '切换 Bot 不再中止原 Bot 正在进行的任务。',
          ja: 'Bot を切り替えても、元の Bot の実行中タスクは中断されません。',
        },
      },
      {
        kind: 'fixed',
        date: '2026-11-01',
        tags: ['web'],
        text: {
          en: 'Dark theme no longer flashes light on first paint.',
          zh: '深色主题首帧不再闪一下浅色。',
          ja: 'ダークテーマの初回描画でライトテーマが一瞬映ることがなくなりました。',
        },
      },
    ],
  },
  {
    id: 'cloud-fair-billing',
    date: '2026-10-24',
    tags: ['cloud'],
    title: {
      en: 'Clearer billing and clearer errors',
      zh: '更透明的计费与报错',
      ja: 'より透明な課金とエラー表示',
    },
    items: [
      {
        kind: 'new',
        date: '2026-10-09',
        tags: ['cloud'],
        text: {
          en: 'Renewals send a heads-up before charging, and you are notified when an invoice settles or a charge fails.',
          zh: '自动续费扣款前按档位发送提醒；发票付清与扣款失败都会通知你。',
          ja: '自動更新は請求前にリマインドを送信。請求書の支払い完了や決済失敗も通知されます。',
        },
      },
      {
        kind: 'improved',
        date: '2026-10-24',
        tags: ['cloud'],
        text: {
          en: 'Model-call failures carry distinct codes and copy for an empty balance, team rate limits and upstream outages.',
          zh: '模型调用的报错按原因分码：余额不足、团队限流、上游故障各有明确的文案。',
          ja: 'モデル呼び出しのエラーを原因別に分類：残高不足・チームのレート制限・上流障害それぞれに明確な文言を表示。',
        },
      },
      {
        kind: 'improved',
        date: '2026-10-09',
        tags: ['cloud'],
        text: {
          en: 'A stream that drops mid-call settles on the usage actually seen; you are not billed past it.',
          zh: '流式调用中途断开时按已知实际用量结算，不再多收。',
          ja: '途中で切断されたストリーミング呼び出しは、実際の使用量で精算。それ以上は課金されません。',
        },
      },
    ],
  },
  {
    id: 'v0-22-0',
    date: '2026-10-19',
    version: 'v0.22.0',
    title: {
      en: 'A built-in help skill and the Context Inspector',
      zh: '内置帮助 skill 与 Context Inspector',
      ja: '組み込みヘルプスキルとコンテキストインスペクター',
    },
    items: [
      {
        kind: 'new',
        date: '2026-10-18',
        tags: ['agents'],
        text: {
          en: 'Every agent ships with a memoh-help skill: ask it how Memoh works and it answers from the official docs.',
          zh: '每个 Agent 自带 memoh-help skill：问它 Memoh 怎么用，它会依据官方文档回答。',
          ja: 'すべてのエージェントに memoh-help スキルが同梱。Memoh の使い方を聞けば、公式ドキュメントに基づいて答えます。',
        },
      },
      {
        kind: 'new',
        date: '2026-10-10',
        tags: ['web'],
        text: {
          en: 'Context usage is redrawn as a grid, and a full inspector shows exactly what fills the model’s context window.',
          zh: '上下文用量改成方格图，配套的 Inspector 能看清模型上下文窗口里到底装了什么。',
          ja: 'コンテキスト使用量をグリッドで再描画。インスペクターでモデルのコンテキストウィンドウの中身を正確に確認できます。',
        },
      },
      {
        kind: 'new',
        date: '2026-10-19',
        tags: ['agents'],
        text: {
          en: 'Grok Build runs as a direct runtime alongside Codex and Claude Code.',
          zh: 'Grok Build 作为直连运行时接入，和 Codex、Claude Code 并列。',
          ja: 'Grok Build が Codex や Claude Code と並ぶ直接ランタイムとして動作します。',
        },
      },
      {
        kind: 'new',
        date: '2026-10-17',
        tags: ['web', 'agents'],
        text: {
          en: 'Scheduled-task cards expand to show the session of each run, so you can see what the task actually did last night.',
          zh: '定时任务卡片展开能看到每次运行的会话：昨晚它到底干了什么，点开就知道。',
          ja: '定期タスクのカードを展開すると各実行のセッションが見られます。昨夜タスクが何をしたのか、開けば分かります。',
        },
      },
      {
        kind: 'new',
        date: '2026-10-10',
        tags: ['channels'],
        text: {
          en: 'In IM channels, /new can name the agent the fresh session should use.',
          zh: '在 IM 渠道里，/new 可以直接写上新会话要用的 Agent 名字。',
          ja: 'IM チャンネルの /new で、新しいセッションが使うエージェントを名前で指定できます。',
        },
      },
      {
        kind: 'improved',
        date: '2026-10-15',
        tags: ['channels'],
        text: {
          en: 'Feishu replies move to JSON 2.0 Markdown card components, streaming through CardKit.',
          zh: '飞书回复改用 JSON 2.0 Markdown 卡片组件，流式输出走 CardKit。',
          ja: 'Feishu の返信は JSON 2.0 Markdown カードコンポーネントに移行し、CardKit 経由でストリーミングされます。',
        },
      },
      {
        kind: 'improved',
        date: '2026-10-17',
        tags: ['web'],
        text: {
          en: 'The session menu supports multi-select and batch delete.',
          zh: '会话菜单支持多选与批量删除。',
          ja: 'セッションメニューが複数選択と一括削除に対応しました。',
        },
      },
      {
        kind: 'fixed',
        date: '2026-10-11',
        tags: ['web'],
        text: {
          en: 'Deleting the current bot falls back to another one instead of a dead end.',
          zh: '删除当前 Bot 后自动回退到其他 Bot，不再卡在空页面。',
          ja: '現在の Bot を削除すると別の Bot に自動で戻り、行き止まりになりません。',
        },
      },
      {
        kind: 'fixed',
        date: '2026-10-11',
        tags: ['agents'],
        text: {
          en: 'Chat stays available when auxiliary context fails to load.',
          zh: '辅助上下文加载失败时，聊天保持可用。',
          ja: '補助コンテキストの読み込みに失敗しても、チャットは使えます。',
        },
      },
    ],
  },
  {
    id: 'v0-21-0',
    date: '2026-10-05',
    version: 'v0.21.0',
    title: {
      en: 'Tracing, budgets and runs that survive restarts',
      zh: '链路追踪、执行预算与可恢复的运行',
      ja: 'トレーシング、実行予算、再起動に耐える実行',
    },
    items: [
      {
        kind: 'new',
        date: '2026-09-20',
        tags: ['workspace'],
        text: {
          en: 'OpenTelemetry tracing spans every turn, model call and tool call, with HTTP metrics and Go runtime stats alongside; off by default.',
          zh: 'OpenTelemetry 链路覆盖每个 turn、模型调用与工具调用，并配套 HTTP 指标与 Go 运行时指标，默认关闭。',
          ja: 'OpenTelemetry トレースがすべてのターン・モデル呼び出し・ツール呼び出しをカバー。HTTP メトリクスと Go ランタイム統計も。デフォルトはオフです。',
        },
      },
      {
        kind: 'new',
        date: '2026-09-27',
        tags: ['agents'],
        text: {
          en: 'Set configurable budgets on agent runs, so a loop that got carried away stops before your bill does.',
          zh: '可以给 Agent 的运行设预算，失控的循环会先于账单停下来。',
          ja: 'エージェントの実行に予算を設定可能。暴走したループは請求額より先に止まります。',
        },
      },
      {
        kind: 'new',
        date: '2026-10-02',
        tags: ['models', 'agents'],
        text: {
          en: 'Choose which model forms long-term memory, and see memory usage recorded like any other usage.',
          zh: '长期记忆用哪个模型生成由你选，记忆的用量也像其他用量一样被记录。',
          ja: '長期メモリーを生成するモデルを選べるようになり、メモリーの使用量も他と同様に記録されます。',
        },
      },
      {
        kind: 'new',
        date: '2026-10-01',
        tags: ['models'],
        text: {
          en: 'OpenCode Go models join the provider lineup, and new models can declare which reasoning efforts they support.',
          zh: 'OpenCode Go 模型加入服务商阵容；添加模型时可以声明它支持哪些推理强度。',
          ja: 'OpenCode Go モデルがプロバイダーに加わり、モデル追加時に対応する推論強度を宣言できます。',
        },
      },
      {
        kind: 'improved',
        date: '2026-09-27',
        tags: ['agents'],
        text: {
          en: 'Interrupted sessions resume after a graceful shutdown; a server upgrade no longer kills the work in flight.',
          zh: '优雅停机后，被打断的会话可以续跑，服务器升级不再弄丢手头的活。',
          ja: 'グレースフルシャットダウン後に中断されたセッションが再開。サーバーのアップグレードで進行中の作業が失われることはありません。',
        },
      },
      {
        kind: 'improved',
        date: '2026-09-28',
        tags: ['models'],
        text: {
          en: 'ChatGPT accounts show their Codex quota and when it resets.',
          zh: 'ChatGPT 账户显示 Codex 额度与重置时间。',
          ja: 'ChatGPT アカウントに Codex の残量とリセット時刻が表示されます。',
        },
      },
      {
        kind: 'improved',
        date: '2026-09-19',
        tags: ['channels'],
        text: {
          en: 'QQ direct messages stream through the official stream_messages API instead of edit tricks.',
          zh: 'QQ 单聊改走官方 stream_messages 接口做流式输出，不再靠编辑消息模拟。',
          ja: 'QQ の DM は編集によるトリックではなく、公式の stream_messages API でストリーミングされます。',
        },
      },
      {
        kind: 'improved',
        date: '2026-10-05',
        tags: ['workspace'],
        text: {
          en: 'Creating a Folder lets you browse the remote device and pick a directory, instead of typing a path from memory.',
          zh: '新建 Folder 时可以直接浏览远程设备选目录，不用凭记忆手敲路径。',
          ja: 'フォルダー作成時にリモートデバイスを参照してディレクトリを選択。記憶を頼りにパスを打つ必要はありません。',
        },
      },
      {
        kind: 'fixed',
        date: '2026-09-25',
        tags: ['web'],
        text: {
          en: 'Bot creation takes an idempotency key, so a lost response and a resend no longer create two bots.',
          zh: '创建 Bot 支持幂等键，响应丢失后重发不再建出第二个。',
          ja: 'Bot 作成が冪等キーに対応。レスポンスが失われて再送しても、Bot が二つできることはありません。',
        },
      },
      {
        kind: 'fixed',
        date: '2026-09-30',
        tags: ['workspace'],
        text: {
          en: 'The browser terminal is no longer killed at the five-minute mark.',
          zh: '浏览器终端不再 5 分钟到点被杀。',
          ja: 'ブラウザターミナルが 5 分で強制終了されることはなくなりました。',
        },
      },
    ],
  },
  {
    id: 'v0-20-0',
    date: '2026-09-15',
    version: 'v0.20.0',
    title: {
      en: 'Apps, voice input and desktop auto-update',
      zh: '应用（Apps）、语音输入与桌面端自动更新',
      ja: 'アプリ、音声入力、デスクトップ自動アップデート',
    },
    items: [
      {
        kind: 'new',
        date: '2026-09-11',
        tags: ['workspace'],
        text: {
          en: 'Connectors, MCP servers and skills unify into one App model: install them from the chat sidebar and authorize them right at install time.',
          zh: '连接器、MCP 与技能统一为「应用」模型：聊天侧栏直接安装，安装时顺手完成授权。',
          ja: 'コネクタ・MCP・スキルがひとつのアプリモデルに統合。チャットのサイドバーからインストールでき、その場で認可も完了します。',
        },
      },
      {
        kind: 'new',
        date: '2026-09-12',
        tags: ['web'],
        text: {
          en: 'Voice input lands with Qwen ASR transcription; the recording bar replaces the composer line in place.',
          zh: '语音输入上线，转写走 Qwen ASR，录音条就地替换输入行。',
          ja: 'Qwen ASR の文字起こしによる音声入力が登場。録音バーが入力行をその場で置き換えます。',
        },
      },
      {
        kind: 'new',
        date: '2026-09-14',
        tags: ['desktop'],
        text: {
          en: 'The desktop app updates in the background, with an update entry in the sidebar when a new version is ready.',
          zh: '桌面应用在后台自动更新，新版本就绪时侧栏出现更新入口。',
          ja: 'デスクトップアプリはバックグラウンドで更新され、新バージョンの準備ができるとサイドバーに更新の入口が現れます。',
        },
      },
      {
        kind: 'new',
        date: '2026-09-09',
        tags: ['agents'],
        text: {
          en: 'Send live steering input to a session that is already working, or queue a follow-up that runs the moment it finishes.',
          zh: '给正在干活的会话发实时引导，或排队一条等它干完就接着跑的追加消息。',
          ja: '作業中のセッションにリアルタイムの誘導を送るか、完了した瞬間に走るフォローアップをキューに入れられます。',
        },
      },
      {
        kind: 'new',
        date: '2026-09-01',
        tags: ['agents'],
        text: {
          en: 'Codex gains a direct runtime, with no ACP bridge in between.',
          zh: 'Codex 增加直连运行时，中间不再隔一层 ACP 桥。',
          ja: 'Codex に直接ランタイムが追加。間に ACP ブリッジを挟みません。',
        },
      },
      {
        kind: 'improved',
        date: '2026-08-30',
        tags: ['agents'],
        text: {
          en: 'Agent credentials persist in an encrypted store instead of plain files.',
          zh: 'Agent 的凭据改存加密存储，而不是明文文件。',
          ja: 'エージェントの資格情報は平文ファイルではなく、暗号化ストアに保存されます。',
        },
      },
      {
        kind: 'improved',
        date: '2026-09-14',
        tags: ['channels'],
        text: {
          en: 'Telegram animated stickers render in a WASM sandbox, so the model actually sees what the sticker shows.',
          zh: 'Telegram 动画贴纸经 WASM 沙箱渲染，模型真的能看到贴纸画的是什么。',
          ja: 'Telegram のアニメーションステッカーが WASM サンドボックスでレンダリングされ、モデルがステッカーの内容を実際に見られます。',
        },
      },
      {
        kind: 'improved',
        date: '2026-09-12',
        tags: ['web'],
        text: {
          en: 'Revisiting a session shows the cached conversation immediately when nothing changed; no spinner for something you just read.',
          zh: '重访会话时，内容没变就直接展示缓存，刚读过的东西不用再等圈圈。',
          ja: 'セッションの再訪時、変更がなければキャッシュされた会話を即座に表示。読んだばかりの内容にスピナーは出ません。',
        },
      },
      {
        kind: 'fixed',
        date: '2026-09-15',
        tags: ['agents'],
        text: {
          en: 'Tool output is normalized before storage, so invalid UTF-8 no longer corrupts history.',
          zh: '工具输出入库前先归一化，非法 UTF-8 不再弄脏历史。',
          ja: 'ツール出力は保存前に正規化され、不正な UTF-8 が履歴を壊すことはなくなりました。',
        },
      },
      {
        kind: 'fixed',
        date: '2026-09-05',
        tags: ['web'],
        text: {
          en: 'Mobile settings layout and back navigation behave again.',
          zh: '手机端设置页布局与返回导航恢复正常。',
          ja: 'モバイルの設定ページのレイアウトと戻るナビゲーションが正常に動作します。',
        },
      },
    ],
  },
  {
    id: 'cloud-launch-week',
    date: '2026-09-15',
    tags: ['cloud'],
    title: {
      en: 'After launch: a computer backend, tickets and Credits',
      zh: '上线之后：电脑后端、工单与 Credits',
      ja: 'ローンチ後：コンピューターバックエンド、チケット、クレジット',
    },
    items: [
      {
        kind: 'new',
        date: '2026-09-15',
        tags: ['cloud', 'workspace'],
        text: {
          en: 'The in-house Kibotos computer backend ships: 40 GiB system disks, a native desktop stream, expandable persistent disks, and stackable Computer entitlements.',
          zh: '自研 Kibotos 电脑后端上线：新电脑 40 GiB 系统盘、原生桌面流、持久盘可扩容，多个 Computer 权益可叠加。',
          ja: '自社開発の Kibotos コンピューターバックエンドが登場：40 GiB のシステムディスク、ネイティブデスクトップストリーム、拡張可能な永続ディスク、重ねがけできる Computer 権益。',
        },
      },
      {
        kind: 'new',
        date: '2026-09-12',
        tags: ['cloud'],
        text: {
          en: 'A ticket system: file a ticket with attachments and follow its progress.',
          zh: '工单系统上线：提交工单、带附件、跟进处理进度。',
          ja: 'チケットシステムが登場：添付付きでチケットを提出し、進捗を追えます。',
        },
      },
      {
        kind: 'new',
        date: '2026-09-07',
        tags: ['cloud'],
        text: {
          en: 'Stripe Checkout opens subscriptions online, and the Customer Portal handles cards, invoices and plan changes self-serve.',
          zh: '接入 Stripe Checkout 在线开通订阅，Customer Portal 自助换卡、开发票、换档。',
          ja: 'Stripe Checkout でオンライン契約、Customer Portal でカード変更・請求書・プラン変更をセルフサービスで。',
        },
      },
      {
        kind: 'new',
        date: '2026-09-17',
        tags: ['cloud'],
        text: {
          en: 'Sign-ups move to a waitlist: admins approve accounts, and when registration reopens, waitlisted accounts convert on next login.',
          zh: '注册改为等待名单制：管理员批准后放行，重新开放后老名单自动转正。',
          ja: '登録はウェイトリスト制に：管理者の承認で開放。再開後はウェイトリストのアカウントが次回ログインで自動的に本登録されます。',
        },
      },
      {
        kind: 'new',
        date: '2026-09-19',
        tags: ['cloud'],
        text: {
          en: 'A status page launches, with independent synthetic probes reflecting service health.',
          zh: '服务状态页上线，独立的合成探测随时反映各服务可用性。',
          ja: 'ステータスページが公開。独立した合成監視がサービスの稼働状況を反映します。',
        },
      },
      {
        kind: 'new',
        date: '2026-09-02',
        tags: ['cloud'],
        text: {
          en: 'Team members can leave on their own, and owners can hand over ownership before they go.',
          zh: '团队成员可以自行退出；所有者可先移交所有权再离开。',
          ja: 'チームメンバーは自分で退出でき、オーナーは所有権を移譲してから離れられます。',
        },
      },
      {
        kind: 'improved',
        date: '2026-09-04',
        tags: ['cloud'],
        text: {
          en: 'Pricing moves from dollars to Credits, with bills and usage shown in one unit.',
          zh: '计价单位从美元切换为 Credits，账单与用量展示统一。',
          ja: '計上単位を米ドルからクレジットへ。請求と使用量の表示を統一しました。',
        },
      },
      {
        kind: 'fixed',
        date: '2026-09-15',
        tags: ['cloud'],
        text: {
          en: 'Deleting a bot frees its computer quota immediately, and new disks cap at the plan’s remaining quota instead of overshooting.',
          zh: '删除 Bot 后电脑配额立即释放，新电脑磁盘按套餐剩余配额封顶，不再超发。',
          ja: 'Bot を削除するとコンピューター枠が即座に解放され、新しいディスクはプランの残り枠を超えません。',
        },
      },
    ],
  },
  {
    id: 'memoh-cloud',
    date: '2026-09-11',
    blog: '/blogs/cloud-computer-for-every-agent',
    tags: ['milestone', 'cloud'],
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
  {
    id: 'v0-19-0',
    date: '2026-08-30',
    version: 'v0.19.0',
    title: {
      en: 'Agents, configured per bot',
      zh: '按 Bot 配置 Agent',
      ja: 'Bot ごとのエージェント設定',
    },
    items: [
      {
        kind: 'new',
        date: '2026-08-25',
        tags: ['agents'],
        text: {
          en: 'Each bot carries its own configurable set of agents, instead of one global lineup.',
          zh: '每个 Bot 带上自己可配置的一组 Agent，而不是全局一套。',
          ja: '各 Bot がグローバル共通ではなく、独自に設定できるエージェント群を持ちます。',
        },
      },
      {
        kind: 'new',
        date: '2026-08-22',
        tags: ['web'],
        text: {
          en: 'Drop files onto the chat or the workspace file tree to upload them.',
          zh: '把文件拖进聊天或工作区文件树就能上传。',
          ja: 'チャットやワークスペースのファイルツリーにファイルをドロップするだけでアップロードできます。',
        },
      },
      {
        kind: 'improved',
        date: '2026-08-19',
        tags: ['web'],
        text: {
          en: 'Connector tool calls are marked with the connector’s logo, so you can see at a glance which service the agent just touched.',
          zh: '连接器的工具调用标上了连接器 logo：Agent 刚碰了哪个服务，一眼看清。',
          ja: 'コネクタのツール呼び出しにコネクタのロゴが付き、エージェントがどのサービスに触れたかひと目で分かります。',
        },
      },
      {
        kind: 'improved',
        date: '2026-08-22',
        tags: ['web'],
        text: {
          en: 'Come back to a tab and the stream catches up instantly, instead of replaying what you missed.',
          zh: '切回标签页时流式输出瞬间追到最新，而不是慢慢重放你错过的部分。',
          ja: 'タブに戻るとストリームが即座に最新へ。見逃した分をゆっくり再生し直すことはありません。',
        },
      },
    ],
  },
  {
    id: 'cloud-billing-prep',
    date: '2026-08-30',
    tags: ['cloud'],
    title: {
      en: 'A storefront and billing regions',
      zh: '定价页与计费区',
      ja: '料金ページと課金リージョン',
    },
    items: [
      {
        kind: 'new',
        date: '2026-08-30',
        tags: ['cloud'],
        text: {
          en: 'The pricing storefront goes live; new teams land in the global billing region and can switch regions self-serve.',
          zh: '定价页上线；新团队默认进入全球计费区，可按地区自助切换。',
          ja: '料金ページが公開。新しいチームはグローバル課金リージョンに入り、地域は自分で切り替えられます。',
        },
      },
      {
        kind: 'new',
        date: '2026-08-05',
        tags: ['cloud'],
        text: {
          en: 'Stripe joins as a payment channel (previously Alipay only).',
          zh: '新增 Stripe 支付渠道（此前仅支付宝）。',
          ja: '決済チャンネルに Stripe を追加（それまでは Alipay のみ）。',
        },
      },
      {
        kind: 'improved',
        date: '2026-08-16',
        tags: ['cloud'],
        text: {
          en: 'Every usage row is labeled with the Credits it actually billed, so statements reconcile.',
          zh: '用量记录逐条标注实际计费的 Credits，账单明细可对账。',
          ja: '使用記録の 1 行ごとに実際に課金されたクレジットを明記。明細の突き合わせができます。',
        },
      },
    ],
  },
  {
    id: 'v0-18-0',
    date: '2026-08-17',
    version: 'v0.18.0',
    title: {
      en: 'Computer access, a mobile shell and live subagents',
      zh: 'Computer Access、移动端与实时子代理',
      ja: 'コンピューターアクセス、モバイルシェル、ライブサブエージェント',
    },
    items: [
      {
        kind: 'new',
        date: '2026-08-14',
        tags: ['workspace'],
        text: {
          en: 'Computer Access arrives with a Continue-on picker: hand the task to one of your own machines and the agent keeps working there.',
          zh: 'Computer Access 上线，配 Continue-on 选择器：把任务交给你自己的某台电脑，Agent 在那儿接着干。',
          ja: 'Continue-on セレクター付きのコンピューターアクセスが登場。タスクを自分のマシンに渡せば、エージェントはそこで作業を続けます。',
        },
      },
      {
        kind: 'new',
        date: '2026-08-06',
        tags: ['web'],
        text: {
          en: 'A real mobile shell: a route-depth navigation model, stacked settings pages and touch-sized controls.',
          zh: '真正的移动端壳层：按路由层级的导航模型、堆叠式设置页和为触控准备的控件。',
          ja: '本格的なモバイルシェル：ルート階層のナビゲーション、スタック式設定ページ、タッチ向けのコントロール。',
        },
      },
      {
        kind: 'new',
        date: '2026-08-05',
        tags: ['agents'],
        text: {
          en: 'Subagent sessions persist incrementally and stream in real time: watch one work, or open it and talk to it directly.',
          zh: '子代理会话增量持久化、实时流式呈现：可以旁观它干活，也可以点开直接和它说话。',
          ja: 'サブエージェントのセッションが増分永続化され、リアルタイムにストリーミング。作業を眺めることも、開いて直接話すこともできます。',
        },
      },
      {
        kind: 'new',
        date: '2026-08-13',
        tags: ['agents'],
        text: {
          en: 'Each scheduled task picks its own session, model or agent, reasoning effort and working directory.',
          zh: '每个定时任务都能单独选会话、模型或 Agent、推理强度和工作目录。',
          ja: '各定期タスクが独自にセッション、モデルまたはエージェント、推論強度、作業ディレクトリを選べます。',
        },
      },
      {
        kind: 'new',
        date: '2026-08-05',
        tags: ['workspace'],
        text: {
          en: 'Bots get their own working directories, with sessions bound immutably to the directory they started in.',
          zh: 'Bot 有了自己的工作目录，会话与它开始时的目录绑定不变。',
          ja: 'Bot が独自の作業ディレクトリを持ち、セッションは開始時のディレクトリに不変に束縛されます。',
        },
      },
      {
        kind: 'new',
        date: '2026-08-18',
        tags: ['workspace'],
        text: {
          en: 'Install and manage Registry skill packages straight from the Supermarket.',
          zh: '在 Supermarket 里直接安装和管理 Registry 技能包。',
          ja: 'Supermarket からレジストリのスキルパッケージを直接インストール・管理できます。',
        },
      },
      {
        kind: 'improved',
        date: '2026-08-05',
        tags: ['web'],
        text: {
          en: 'Settings surfaces autosave as you change them; the manual save buttons are gone.',
          zh: '设置页改了就存，手动保存按钮退休了。',
          ja: '設定は変更するそばから自動保存。手動の保存ボタンは引退しました。',
        },
      },
      {
        kind: 'improved',
        date: '2026-08-06',
        tags: ['models'],
        text: {
          en: 'PDF attachments route natively to models with file input, so the model reads the document itself rather than an extraction.',
          zh: 'PDF 附件原生路由给支持文件输入的模型，模型读的是文档本身，不是抽取后的残缺文本。',
          ja: 'PDF 添付はファイル入力対応モデルへネイティブにルーティング。モデルは抽出物ではなく文書そのものを読みます。',
        },
      },
      {
        kind: 'improved',
        date: '2026-07-30',
        tags: ['agents'],
        text: {
          en: 'Context compaction works dependably out of the box; the manual knobs fold into one model-relative controller.',
          zh: '上下文压缩开箱即用、表现可靠；手动参数收敛成一个随模型自适应的控制器。',
          ja: 'コンテキスト圧縮は設定なしで確実に動作。手動の調整項目はモデル相対のコントローラーひとつに集約されました。',
        },
      },
      {
        kind: 'improved',
        date: '2026-08-03',
        tags: ['workspace'],
        text: {
          en: 'New bots come with their workspace desktop enabled by default.',
          zh: '新创建的 Bot 默认启用工作区桌面。',
          ja: '新規作成の Bot はワークスペースのデスクトップがデフォルトで有効です。',
        },
      },
    ],
  },
  {
    id: 'connect-it',
    date: '2026-08-01',
    tags: ['workspace'],
    title: {
      en: 'Connect-It: first release',
      zh: 'Connect-It 首次发布',
      ja: 'Connect-It 初リリース',
    },
    summary: {
      en: 'Connect-It v0.1.1, the self-hosted connector gateway: hold your SaaS credentials once and hand every agent one endpoint, with multi-arch Docker images ready to run.',
      zh: '自托管连接器网关 Connect-It v0.1.1 发布：SaaS 凭证集中托管一次，给所有 Agent 一个统一端点，多架构 Docker 镜像开箱即用。',
      ja: 'セルフホスト型コネクタゲートウェイ Connect-It v0.1.1 を公開：SaaS の資格情報を一度だけ預け、すべてのエージェントに単一のエンドポイントを。マルチアーキテクチャの Docker イメージですぐ動きます。',
    },
  },
  {
    id: 'v0-17-0',
    date: '2026-07-29',
    version: 'v0.17.0',
    title: {
      en: 'Side-by-side chats and remote computers',
      zh: '并排会话与远程电脑',
      ja: '並列チャットとリモートコンピューター',
    },
    items: [
      {
        kind: 'new',
        date: '2026-07-13',
        tags: ['web'],
        text: {
          en: 'Run several chat session panels at once in one window.',
          zh: '一个窗口里同时开多个会话面板。',
          ja: 'ひとつのウィンドウで複数のチャットパネルを同時に開けます。',
        },
      },
      {
        kind: 'new',
        date: '2026-07-15',
        tags: ['workspace'],
        text: {
          en: 'The remote runtime gives agents host-level access to other computers, with per-request execution targets.',
          zh: '远程运行时让 Agent 能主机级接入其他电脑，每次请求都可指定执行目标。',
          ja: 'リモートランタイムにより、エージェントが他のコンピューターへホストレベルでアクセス。リクエストごとに実行先を指定できます。',
        },
      },
      {
        kind: 'new',
        date: '2026-07-14',
        tags: ['models'],
        text: {
          en: 'OpenAI Codex gets device authorization and GitHub Copilot shares the same OAuth flow, both with managed model catalogs.',
          zh: 'OpenAI Codex 支持设备授权，GitHub Copilot 共用同一套 OAuth 流程，模型目录统一托管。',
          ja: 'OpenAI Codex がデバイス認可に対応し、GitHub Copilot も同じ OAuth フローを共有。モデルカタログはどちらもマネージドです。',
        },
      },
      {
        kind: 'improved',
        date: '2026-07-16',
        tags: ['channels'],
        text: {
          en: 'When an agent needs your decision, the ask_user interaction adapts to whatever channel you are on: web, Telegram or anywhere else.',
          zh: 'Agent 需要你拿主意时，ask_user 交互会适配你所在的渠道：网页、Telegram，哪儿都行。',
          ja: 'エージェントがあなたの判断を必要とするとき、ask_user の対話は Web でも Telegram でも、いるチャンネルに合わせて表示されます。',
        },
      },
      {
        kind: 'improved',
        date: '2026-07-22',
        tags: ['web'],
        text: {
          en: 'Approvals, command results and errors unify into one dock above the composer, instead of scattering across the page.',
          zh: '审批、命令结果与报错统一收进输入框上方的 dock，不再散落在页面各处。',
          ja: '承認・コマンド結果・エラーが入力欄上のドックに統合され、ページのあちこちに散らばらなくなりました。',
        },
      },
    ],
  },
  {
    id: 'cloud-first-shape',
    date: '2026-07-25',
    tags: ['cloud'],
    title: {
      en: 'Memoh Cloud takes shape',
      zh: 'Memoh Cloud 开始成形',
      ja: 'Memoh Cloud が形に',
    },
    items: [
      {
        kind: 'new',
        date: '2026-07-25',
        tags: ['cloud'],
        text: {
          en: 'The plan system takes shape: per-plan gifted credits, a single-free-team rule and a real billing pipeline.',
          zh: '套餐体系成形：套餐级赠送额度、单一免费团队规则与真实计费链路。',
          ja: 'プラン体系が成形：プランごとの付与クレジット、無料チームは 1 つまでのルール、実際の課金パイプライン。',
        },
      },
      {
        kind: 'new',
        date: '2026-07-23',
        tags: ['cloud', 'models'],
        text: {
          en: 'Built-in models meter by token usage, billed in Credits.',
          zh: '内置模型服务按 token 用量以 Credits 计费。',
          ja: '組み込みモデルはトークン使用量に応じてクレジットで課金。',
        },
      },
      {
        kind: 'new',
        date: '2026-07-31',
        tags: ['cloud', 'workspace'],
        text: {
          en: 'The Runtime CLI ships on npm: connect your own machine to the Cloud as a runtime from the command line.',
          zh: 'Runtime CLI 以 npm 包发布，可用命令行把自己的机器接入 Cloud 当运行时。',
          ja: 'Runtime CLI を npm で公開。自分のマシンをコマンドラインから Cloud のランタイムとして接続できます。',
        },
      },
    ],
  },
  {
    id: 'v0-16-0',
    date: '2026-07-11',
    version: 'v0.16.0',
    title: {
      en: 'Point the desktop at any server',
      zh: '桌面端连接任意服务器',
      ja: 'デスクトップから任意のサーバーへ',
    },
    items: [
      {
        kind: 'new',
        date: '2026-07-11',
        tags: ['desktop'],
        text: {
          en: 'The desktop app gains a remote server connection flow: run the server wherever you like and bring the app along.',
          zh: '桌面应用有了远程服务器连接流程：服务器爱放哪放哪，应用跟着你走。',
          ja: 'デスクトップアプリにリモートサーバー接続フローが追加。サーバーは好きな場所で動かし、アプリを持ち歩けます。',
        },
      },
      {
        kind: 'improved',
        date: '2026-07-08',
        tags: ['web'],
        text: {
          en: 'Signing in gets a bare form with an animated dot matrix behind it, ported from the SaaS login language.',
          zh: '登录页换新：极简表单配动态点阵背景，与 SaaS 版登录语言对齐。',
          ja: 'サインインが刷新：SaaS 版のログイン言語から移植した、アニメーションドットマトリクス背景のシンプルなフォームに。',
        },
      },
    ],
  },
  {
    id: 'v0-15-0',
    date: '2026-07-08',
    version: 'v0.15.0',
    title: {
      en: 'Fork, edit and retry',
      zh: '分叉、编辑与重试',
      ja: 'フォーク・編集・リトライ',
    },
    items: [
      {
        kind: 'new',
        date: '2026-06-29',
        tags: ['web', 'agents'],
        text: {
          en: 'Conversation history becomes a DAG of turns: fork a thread, edit a message, retry an answer; nothing is lost.',
          zh: '会话历史变成 turn 的有向图：分叉线程、编辑消息、重试回答，什么都不会丢。',
          ja: '会話履歴がターンの DAG に：スレッドをフォークし、メッセージを編集し、回答をリトライ。何も失われません。',
        },
      },
      {
        kind: 'new',
        date: '2026-06-27',
        tags: ['agents'],
        text: {
          en: 'The Hermes agent runs in Memoh over ACP, and Codex gains device-code sign-in.',
          zh: 'Hermes Agent 经 ACP 跑进 Memoh；Codex 支持设备码登录。',
          ja: 'Hermes エージェントが ACP 経由で Memoh 上で動作。Codex はデバイスコードでのサインインに対応。',
        },
      },
      {
        kind: 'new',
        date: '2026-06-30',
        tags: ['models'],
        text: {
          en: 'Add a provider from a template instead of filling in endpoints by hand; Zhipu AI joins as a preset.',
          zh: '加服务商改为从模板起步，不用手填 endpoint；智谱 AI 加入预设。',
          ja: 'プロバイダーの追加はテンプレートから。エンドポイントの手入力は不要です。Zhipu AI がプリセットに加わりました。',
        },
      },
      {
        kind: 'new',
        date: '2026-06-29',
        tags: ['channels'],
        text: {
          en: 'A whole group chat can be granted bot access as a member, instead of linking each person one by one.',
          zh: '整个群聊可以作为成员获得 Bot 访问权，不用一个人一个人地关联。',
          ja: 'グループチャット全体をメンバーとして Bot にアクセス許可。ひとりずつリンクする必要はありません。',
        },
      },
      {
        kind: 'new',
        date: '2026-06-28',
        tags: ['workspace'],
        text: {
          en: 'The workspace toolkit ships with a Python runtime, so agents can run scripts without setting anything up.',
          zh: '工作区工具箱自带 Python 运行时，Agent 跑脚本不用再装环境。',
          ja: 'ワークスペースツールキットに Python ランタイムが同梱。エージェントはセットアップなしでスクリプトを実行できます。',
        },
      },
      {
        kind: 'improved',
        date: '2026-07-04',
        tags: ['desktop'],
        text: {
          en: 'The macOS DMG gets a styled layout with double-click self-install.',
          zh: 'macOS DMG 有了设计过的布局，双击即可自助安装。',
          ja: 'macOS の DMG がデザインされたレイアウトになり、ダブルクリックでセルフインストールできます。',
        },
      },
      {
        kind: 'improved',
        date: '2026-07-04',
        tags: ['channels', 'web'],
        text: {
          en: 'Slash quick actions and skill activation become backend-authoritative, so every client offers the same commands.',
          zh: '斜杠快捷操作与技能激活改由后端统一下发，各端命令保持一致。',
          ja: 'スラッシュクイックアクションとスキル起動がバックエンド主導になり、どのクライアントでも同じコマンドが使えます。',
        },
      },
    ],
  },
  {
    id: 'v0-14-0',
    date: '2026-06-24',
    version: 'v0.14.0',
    title: {
      en: 'LINE support and richer IM replies',
      zh: '支持 LINE 与更丰富的 IM 回复',
      ja: 'LINE 対応とよりリッチな IM 返信',
    },
    items: [
      {
        kind: 'new',
        date: '2026-06-24',
        tags: ['channels'],
        text: {
          en: 'LINE joins the channel lineup.',
          zh: 'LINE 加入渠道阵容。',
          ja: 'チャンネルのラインナップに LINE が加わりました。',
        },
      },
      {
        kind: 'new',
        date: '2026-06-24',
        tags: ['models'],
        text: {
          en: 'Video generation providers join image generation; agents can produce short videos too.',
          zh: '视频生成服务商加入图像生成的行列，Agent 也能出片了。',
          ja: '画像生成に続き動画生成プロバイダーが登場。エージェントがクリップも作れるようになりました。',
        },
      },
      {
        kind: 'new',
        date: '2026-06-22',
        tags: ['web'],
        text: {
          en: 'VS Code-style ephemeral preview tabs, and localhost links from Markdown or the terminal open in an in-workspace browser tab.',
          zh: 'VS Code 式的临时预览标签页；Markdown 和终端里的 localhost 链接直接在工作区内置浏览器标签中打开。',
          ja: 'VS Code 風の一時プレビュータブ。Markdown やターミナルの localhost リンクはワークスペース内のブラウザタブで開きます。',
        },
      },
      {
        kind: 'new',
        date: '2026-06-24',
        tags: ['web'],
        text: {
          en: 'The session info panel lists the subagents that are currently running.',
          zh: '会话信息面板列出当前正在运行的子代理。',
          ja: 'セッション情報パネルに実行中のサブエージェントが一覧表示されます。',
        },
      },
      {
        kind: 'improved',
        date: '2026-06-21',
        tags: ['channels'],
        text: {
          en: 'An outbound rich-message renderer formats replies properly on each IM platform instead of sending plain text everywhere.',
          zh: '出站富消息渲染器按各 IM 平台的格式排版回复，不再一律发纯文本。',
          ja: '送信用リッチメッセージレンダラーが各 IM プラットフォームに合わせて返信を整形します。',
        },
      },
    ],
  },
  {
    id: 'v0-13-0',
    date: '2026-06-17',
    version: 'v0.13.0',
    title: {
      en: 'Japanese UI, bot hooks and apply_patch',
      zh: '日语界面、Bot Hooks 与 apply_patch',
      ja: '日本語 UI、Bot フック、apply_patch',
    },
    items: [
      {
        kind: 'new',
        date: '2026-06-16',
        tags: ['web'],
        text: {
          en: 'The whole interface gains a Japanese locale.',
          zh: '整个界面支持日语。',
          ja: 'インターフェース全体が日本語ロケールに対応しました。',
        },
      },
      {
        kind: 'new',
        date: '2026-06-16',
        tags: ['agents'],
        text: {
          en: 'Hooks let you run your own logic at points in a bot’s lifecycle.',
          zh: 'Hooks 让你在 Bot 生命周期的关键点挂上自己的逻辑。',
          ja: 'フックを使って、Bot のライフサイクルの要所に独自ロジックを差し込めます。',
        },
      },
      {
        kind: 'new',
        date: '2026-06-14',
        tags: ['agents'],
        text: {
          en: 'The apply_patch tool lets agents edit files as diffs instead of rewriting them whole.',
          zh: 'apply_patch 工具让 Agent 以 diff 的方式改文件，而不是整个重写。',
          ja: 'apply_patch ツールにより、エージェントはファイルを丸ごと書き直すのではなく diff で編集できます。',
        },
      },
      {
        kind: 'new',
        date: '2026-06-12',
        tags: ['models'],
        text: {
          en: 'Pluggable web-fetch providers decide how agents read pages, same as search providers do for search.',
          zh: '可插拔的网页抓取服务商决定 Agent 怎么读网页，就像搜索服务商之于搜索。',
          ja: 'プラグイン式の Web フェッチプロバイダーが、検索プロバイダーと同様に、エージェントのページ読み取り方法を決めます。',
        },
      },
      {
        kind: 'new',
        date: '2026-06-16',
        tags: ['workspace'],
        text: {
          en: 'Supermarket plugins can ship as trusted bundles with install scripts that run on setup.',
          zh: 'Supermarket 插件可以打成受信任的 bundle，安装时自动跑安装脚本。',
          ja: 'Supermarket プラグインを信頼済みバンドルとして配布でき、セットアップ時にインストールスクリプトが実行されます。',
        },
      },
      {
        kind: 'new',
        date: '2026-06-17',
        tags: ['web'],
        text: {
          en: 'A keyboard-shortcuts settings page, font family and size preferences, and a Shiki/Mermaid theme choice.',
          zh: '快捷键设置页、字体与字号偏好，以及 Shiki/Mermaid 主题选择。',
          ja: 'キーボードショートカット設定ページ、フォントとサイズの設定、Shiki/Mermaid テーマの選択。',
        },
      },
      {
        kind: 'new',
        date: '2026-06-13',
        tags: ['web'],
        text: {
          en: 'The scroll rail gains a minimap outline of the conversation, so you can jump straight to the part you remember.',
          zh: '滚动条上多了对话的 minimap 大纲，记得哪段就直接跳哪段。',
          ja: 'スクロールレールに会話のミニマップアウトラインが付き、覚えている箇所へ直接ジャンプできます。',
        },
      },
      {
        kind: 'improved',
        date: '2026-06-14',
        tags: ['agents'],
        text: {
          en: 'Long-term memory compacts semantically, merging what belongs together instead of trimming by age.',
          zh: '长期记忆按语义压缩：该合并的合并，而不是单纯按时间裁剪。',
          ja: '長期メモリーは意味に基づいて圧縮され、古い順に削るのではなく、関連するものを統合します。',
        },
      },
    ],
  },
  {
    id: 'v0-12-0',
    date: '2026-06-09',
    version: 'v0.12.0',
    title: {
      en: 'The plugin marketplace',
      zh: '插件市场',
      ja: 'プラグインマーケットプレイス',
    },
    items: [
      {
        kind: 'new',
        date: '2026-06-06',
        tags: ['workspace'],
        text: {
          en: 'A marketplace for plugins opens, with live progress streamed while a bot is being created.',
          zh: '插件市场开张；创建 Bot 时还能实时看到进度流。',
          ja: 'プラグインのマーケットプレイスがオープン。Bot 作成中は進捗がライブ配信されます。',
        },
      },
      {
        kind: 'new',
        date: '2026-06-07',
        tags: ['workspace'],
        text: {
          en: 'Cap CPU and memory per workspace, with containerd Kata runtime support for stronger isolation.',
          zh: '按工作区限制 CPU 和内存，并支持 containerd Kata 运行时以获得更强隔离。',
          ja: 'ワークスペースごとに CPU とメモリを制限。より強い分離のために containerd Kata ランタイムにも対応。',
        },
      },
      {
        kind: 'improved',
        date: '2026-06-07',
        tags: ['agents'],
        text: {
          en: 'Onboarding integrates Codex and Claude Code with bring-your-own-key, so a fresh install is useful in minutes.',
          zh: 'Onboarding 集成 Codex 与 Claude Code 的自带密钥流程，新装好的 Memoh 几分钟就能干活。',
          ja: 'オンボーディングに Codex と Claude Code の BYOK が統合され、インストール直後から数分で使い始められます。',
        },
      },
    ],
  },
  {
    id: 'v0-11-0',
    date: '2026-06-03',
    version: 'v0.11.0',
    title: {
      en: 'Claude Code joins via ACP',
      zh: 'Claude Code 经 ACP 加入',
      ja: 'Claude Code が ACP 経由で参加',
    },
    items: [
      {
        kind: 'new',
        date: '2026-06-02',
        tags: ['agents'],
        text: {
          en: 'Claude Code runs inside Memoh over the Agent Client Protocol.',
          zh: 'Claude Code 通过 Agent Client Protocol 跑进 Memoh。',
          ja: 'Claude Code が Agent Client Protocol 経由で Memoh 内で動作します。',
        },
      },
      {
        kind: 'new',
        date: '2026-06-03',
        tags: ['workspace'],
        text: {
          en: 'The workspace gains a browser tab, so you can watch what the agent is looking at.',
          zh: '工作区多了浏览器标签页，Agent 在看什么你也能看。',
          ja: 'ワークスペースにブラウザタブが追加。エージェントが見ているものをあなたも見られます。',
        },
      },
      {
        kind: 'new',
        date: '2026-06-03',
        tags: ['agents'],
        text: {
          en: 'The ask_user flow pauses the run until you answer, then resumes where it left off.',
          zh: 'ask_user 流程会暂停运行等你回答，答完从原地继续。',
          ja: 'ask_user フローは回答があるまで実行を一時停止し、答えると途中から再開します。',
        },
      },
    ],
  },
  {
    id: 'docs-site',
    date: '2026-06-01',
    tags: ['milestone'],
    title: {
      en: 'The docs site launches',
      zh: '官方文档站上线',
      ja: '公式ドキュメントサイト公開',
    },
    summary: {
      en: 'docs.memoh.ai goes live, later growing tutorials, connector guides and four languages: English, Chinese, Japanese and Russian.',
      zh: 'docs.memoh.ai 上线，此后陆续补齐教程、Connector 指南，并扩展到中英日俄四种语言。',
      ja: 'docs.memoh.ai が公開。チュートリアルやコネクタガイドが加わり、英・中・日・露の 4 言語に拡大しました。',
    },
  },
  {
    id: 'v0-10-0',
    date: '2026-05-31',
    version: 'v0.10.0',
    title: {
      en: 'Computer Use and bot backups',
      zh: 'Computer Use 与 Bot 备份',
      ja: 'コンピューター操作と Bot バックアップ',
    },
    items: [
      {
        kind: 'new',
        date: '2026-05-20',
        tags: ['agents'],
        text: {
          en: 'Agents see and operate their desktop through accessibility-based computer_observe and computer_action tools.',
          zh: 'Agent 通过基于无障碍接口的 computer_observe 与 computer_action 工具，看屏幕、动鼠标。',
          ja: 'エージェントがアクセシビリティベースの computer_observe / computer_action ツールでデスクトップを見て操作します。',
        },
      },
      {
        kind: 'new',
        date: '2026-05-30',
        tags: ['agents'],
        text: {
          en: 'Codex joins as an ACP agent, bridged to Memoh’s own tools.',
          zh: 'Codex 以 ACP Agent 身份加入，并桥接 Memoh 自己的工具。',
          ja: 'Codex が ACP エージェントとして参加し、Memoh 自身のツールにブリッジされます。',
        },
      },
      {
        kind: 'new',
        date: '2026-05-31',
        tags: ['workspace'],
        text: {
          en: 'Export a whole bot and restore it selectively, section by section.',
          zh: '整个 Bot 可以导出，恢复时按模块选择性导入。',
          ja: 'Bot 全体をエクスポートし、セクション単位で選択的にリストアできます。',
        },
      },
      {
        kind: 'new',
        date: '2026-05-30',
        tags: ['web'],
        text: {
          en: 'A guided onboarding flow for new installs, and workspace people management for everyone after that.',
          zh: '新装有引导式 Onboarding，之后的人员进出交给工作区人员管理。',
          ja: '新規インストール向けのガイド付きオンボーディングと、その後のためのワークスペースメンバー管理。',
        },
      },
      {
        kind: 'improved',
        date: '2026-05-31',
        tags: ['web'],
        text: {
          en: 'Bot URLs become name-oriented: /bot/snow instead of an opaque id.',
          zh: 'Bot URL 改为按名字：/bot/snow，而不是一串看不懂的 id。',
          ja: 'Bot の URL が名前ベースに。不透明な ID ではなく /bot/snow です。',
        },
      },
    ],
  },
  {
    id: 'v0-9-0',
    date: '2026-05-16',
    version: 'v0.9.0',
    blog: '/blogs/workspace-desktop',
    title: {
      en: 'A desktop app that runs everything locally',
      zh: '完全本地运行的桌面应用',
      ja: 'すべてをローカルで動かすデスクトップアプリ',
    },
    items: [
      {
        kind: 'new',
        date: '2026-05-03',
        tags: ['desktop'],
        text: {
          en: 'The desktop app becomes self-contained: a bundled local server with embedded Qdrant and SQLite, a system tray, and no external services to install.',
          zh: '桌面应用自给自足：内嵌 Qdrant 与 SQLite 的本地服务、系统托盘，不需要装任何外部服务。',
          ja: 'デスクトップアプリが自己完結型に：Qdrant と SQLite を内蔵したローカルサーバー、システムトレイ。外部サービスのインストールは不要です。',
        },
      },
      {
        kind: 'new',
        date: '2026-05-09',
        tags: ['web'],
        text: {
          en: 'Pick a color scheme in Appearance settings.',
          zh: '在外观设置里挑一套配色。',
          ja: '外観設定でカラースキームを選べます。',
        },
      },
      {
        kind: 'improved',
        date: '2026-05-07',
        tags: ['workspace'],
        text: {
          en: 'Workspace desktops move to VNC inside the container: a full graphical desktop the agent (and you) can see.',
          zh: '工作区桌面改为容器内 VNC：一个 Agent 和你都能看到的完整图形桌面。',
          ja: 'ワークスペースのデスクトップはコンテナ内の VNC に。エージェントも（あなたも）見られる完全なグラフィカルデスクトップです。',
        },
      },
      {
        kind: 'improved',
        date: '2026-05-04',
        tags: ['models'],
        text: {
          en: 'Anthropic prompt caching cuts the cost of long, repeated contexts.',
          zh: '接入 Anthropic prompt caching，长且重复的上下文明显省钱。',
          ja: 'Anthropic のプロンプトキャッシングで、長く繰り返されるコンテキストのコストを削減。',
        },
      },
    ],
  },
  {
    id: 'discuss-mode',
    date: '2026-05-02',
    blog: '/blogs/discuss-mode',
    tags: ['agents', 'channels'],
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
    id: 'v0-8-0',
    date: '2026-04-30',
    version: 'v0.8.0',
    title: {
      en: 'Tool approvals and a multi-tab workspace',
      zh: '工具审批与多标签工作区',
      ja: 'ツール承認とマルチタブワークスペース',
    },
    items: [
      {
        kind: 'new',
        date: '2026-04-28',
        tags: ['agents'],
        text: {
          en: 'A tool-call approval workflow: risky operations pause until you approve them.',
          zh: '工具调用审批流程上线：有风险的操作会停下来，等你点头再执行。',
          ja: 'ツール呼び出しの承認ワークフロー：リスクのある操作は、あなたが承認するまで一時停止します。',
        },
      },
      {
        kind: 'new',
        date: '2026-04-28',
        tags: ['web'],
        text: {
          en: 'The chat page becomes a multi-tab workspace with a rich sidebar, laid out like an editor.',
          zh: '聊天页变成带多标签工作区和丰富侧栏的布局，像编辑器一样。',
          ja: 'チャットページがリッチなサイドバー付きのマルチタブワークスペースに。エディターのようなレイアウトです。',
        },
      },
    ],
  },
  {
    id: 'v0-7-2',
    date: '2026-04-26',
    version: 'v0.7.2',
    title: {
      en: 'The desktop moves to Electron',
      zh: '桌面应用迁移到 Electron',
      ja: 'デスクトップが Electron へ移行',
    },
    items: [
      {
        kind: 'improved',
        date: '2026-04-25',
        tags: ['desktop'],
        text: {
          en: 'The desktop app is rebuilt on Electron.',
          zh: '桌面应用改用 Electron 重建。',
          ja: 'デスクトップアプリを Electron で再構築しました。',
        },
      },
      {
        kind: 'new',
        date: '2026-04-24',
        tags: ['workspace'],
        text: {
          en: 'A container metrics view and per-call token usage records.',
          zh: '新增容器指标视图和按调用记录的 token 用量。',
          ja: 'コンテナメトリクスビューとコール単位のトークン使用記録を追加。',
        },
      },
    ],
  },
  {
    id: 'v0-7-1',
    date: '2026-04-23',
    version: 'v0.7.1',
    title: {
      en: 'Slack support and voice transcription',
      zh: '支持 Slack 与语音转写',
      ja: 'Slack 対応と音声文字起こし',
    },
    items: [
      {
        kind: 'new',
        date: '2026-04-19',
        tags: ['channels'],
        text: {
          en: 'Slack joins the channels, with structured tool-call display that edits in place.',
          zh: 'Slack 加入渠道，工具调用以结构化形式展示并原位更新。',
          ja: 'チャンネルに Slack が加わり、ツール呼び出しは構造化表示でその場更新されます。',
        },
      },
      {
        kind: 'new',
        date: '2026-04-22',
        tags: ['models'],
        text: {
          en: 'Incoming voice messages are transcribed so the agent can read them, with expanded speech provider support.',
          zh: '收到的语音消息会被转写成文字给 Agent 读，语音服务商支持同步扩充。',
          ja: '受信したボイスメッセージは文字起こしされ、エージェントが読めるように。音声プロバイダーの対応も拡充。',
        },
      },
      {
        kind: 'improved',
        date: '2026-04-23',
        tags: ['web'],
        text: {
          en: 'Create and edit scheduled tasks in a structured UI instead of writing cron lines.',
          zh: '定时任务用结构化界面创建和编辑，不用手写 cron 表达式。',
          ja: '定期タスクを cron 式の手書きではなく、構造化 UI で作成・編集できます。',
        },
      },
    ],
  },
  {
    id: 'v0-7-0',
    date: '2026-04-16',
    version: 'v0.7.0',
    title: {
      en: 'The Supermarket',
      zh: 'Supermarket 超市',
      ja: 'Supermarket（スーパーマーケット）',
    },
    items: [
      {
        kind: 'new',
        date: '2026-03-31',
        tags: ['workspace'],
        text: {
          en: 'An integrated MCP and skill marketplace: browse, submit, and install capabilities into your bots.',
          zh: '集成的 MCP 与技能市场：浏览、投稿，然后把能力装进你的 Bot。',
          ja: '統合された MCP とスキルのマーケットプレイス：探して、投稿して、Bot に能力をインストール。',
        },
      },
      {
        kind: 'new',
        date: '2026-04-13',
        tags: ['agents'],
        text: {
          en: 'Agents run tasks in the background and notify you when they finish.',
          zh: 'Agent 可以把任务放到后台执行，干完了来通知你。',
          ja: 'エージェントがタスクをバックグラウンドで実行し、終わったら通知してくれます。',
        },
      },
      {
        kind: 'new',
        date: '2026-04-03',
        tags: ['models'],
        text: {
          en: 'Image generation models arrive with a generate_image tool for agents.',
          zh: '图像生成模型上线，Agent 配套拿到 generate_image 工具。',
          ja: '画像生成モデルが登場し、エージェント用の generate_image ツールも追加。',
        },
      },
      {
        kind: 'new',
        date: '2026-04-02',
        tags: ['web'],
        text: {
          en: 'A session info panel shows message count, context usage, cache stats and active skills, plus /status and /compact commands.',
          zh: '会话信息面板显示消息数、上下文用量、缓存统计与生效技能，还有 /status 和 /compact 命令。',
          ja: 'セッション情報パネルにメッセージ数、コンテキスト使用量、キャッシュ統計、有効なスキルを表示。/status と /compact コマンドも。',
        },
      },
      {
        kind: 'new',
        date: '2026-04-13',
        tags: ['models'],
        text: {
          en: 'Sign in to GitHub Copilot with the device flow and use its models.',
          zh: '用设备码流程登录 GitHub Copilot，直接用它的模型。',
          ja: 'デバイスフローで GitHub Copilot にサインインし、そのモデルを利用できます。',
        },
      },
      {
        kind: 'new',
        date: '2026-04-13',
        tags: ['channels'],
        text: {
          en: 'A Misskey channel adapter joins the lineup.',
          zh: 'Misskey 渠道适配器加入阵容。',
          ja: 'Misskey チャンネルアダプターがラインナップに加わりました。',
        },
      },
      {
        kind: 'new',
        date: '2026-04-10',
        tags: ['workspace'],
        text: {
          en: 'Workspace containers can attach GPUs through CDI.',
          zh: '工作区容器可以通过 CDI 挂上 GPU。',
          ja: 'ワークスペースコンテナが CDI 経由で GPU を利用できます。',
        },
      },
      {
        kind: 'new',
        date: '2026-04-14',
        tags: ['agents'],
        text: {
          en: 'Pick a bot security posture from presets instead of assembling ACL rules by hand.',
          zh: 'Bot 的安全姿态从预设里挑，不用手搓 ACL 规则。',
          ja: 'Bot のセキュリティ態勢をプリセットから選択。ACL ルールを手組みする必要はありません。',
        },
      },
    ],
  },
  {
    id: 'v0-6-0',
    date: '2026-03-30',
    version: 'v0.6.0',
    title: {
      en: 'A brand-new web UI and the first desktop app',
      zh: '全新 Web 界面与第一个桌面应用',
      ja: '全く新しい Web UI と最初のデスクトップアプリ',
    },
    items: [
      {
        kind: 'new',
        date: '2026-03-28',
        tags: ['web'],
        text: {
          en: 'The web interface is rebuilt from scratch, with a unified brand icon system and redesigned model cards.',
          zh: 'Web 界面从零重做，配统一的品牌图标体系和重新设计的模型卡片。',
          ja: 'Web インターフェースをゼロから再構築。統一ブランドアイコンシステムと再設計されたモデルカードを備えます。',
        },
      },
      {
        kind: 'new',
        date: '2026-03-27',
        tags: ['desktop'],
        text: {
          en: 'Memoh gets its first desktop app, built with Tauri.',
          zh: 'Memoh 有了第一个桌面应用，用 Tauri 构建。',
          ja: 'Memoh に初のデスクトップアプリが登場。Tauri 製です。',
        },
      },
      {
        kind: 'new',
        date: '2026-03-22',
        tags: ['agents'],
        text: {
          en: 'Context compaction automatically summarizes old messages when a conversation gets long, with a ratio setting to control how much is kept.',
          zh: '上下文压缩会在对话变长时自动总结旧消息，保留多少由压缩比例设置控制。',
          ja: '会話が長くなるとコンテキスト圧縮が古いメッセージを自動要約。保持量は圧縮率の設定で調整できます。',
        },
      },
      {
        kind: 'new',
        date: '2026-03-22',
        tags: ['channels'],
        text: {
          en: 'A WeChat adapter with QR-code sign-in brings bots to the biggest chat app.',
          zh: '微信适配器支持扫码登录，Bot 开进最大的聊天应用。',
          ja: 'QR コードサインイン付きの WeChat アダプターで、Bot が最大のチャットアプリへ。',
        },
      },
      {
        kind: 'new',
        date: '2026-03-22',
        tags: ['channels'],
        text: {
          en: 'First-round Matrix support lands for the self-hosting crowd.',
          zh: '第一阶段的 Matrix 支持落地，献给自部署党。',
          ja: 'セルフホスト派のための Matrix 対応（第一弾）が登場。',
        },
      },
      {
        kind: 'new',
        date: '2026-03-27',
        tags: ['agents'],
        text: {
          en: 'OpenAI Codex can do the agent work.',
          zh: 'OpenAI Codex 可以来干 Agent 的活了。',
          ja: 'OpenAI Codex がエージェントの仕事をこなせるようになりました。',
        },
      },
      {
        kind: 'new',
        date: '2026-03-22',
        tags: ['models'],
        text: {
          en: 'Fifteen provider presets ship built in, and search/TTS providers are auto-created at startup with an enable toggle.',
          zh: '内置十五个服务商预设；搜索与 TTS 服务商启动时自动创建，带启用开关。',
          ja: '15 のプロバイダープリセットを内蔵。検索と TTS のプロバイダーは起動時に自動作成され、有効化トグル付きです。',
        },
      },
      {
        kind: 'new',
        date: '2026-03-29',
        tags: ['web'],
        text: {
          en: 'Override the model and reasoning effort per message, without leaving the conversation.',
          zh: '每条消息都能单独指定模型和推理强度，不用离开对话。',
          ja: 'メッセージごとにモデルと推論強度を上書き。会話を離れる必要はありません。',
        },
      },
      {
        kind: 'improved',
        date: '2026-03-26',
        tags: ['agents'],
        text: {
          en: 'Schedules and user runtime respect timezones, with a searchable timezone picker.',
          zh: '定时任务与用户运行时都认时区，还有可搜索的时区选择器。',
          ja: 'スケジュールとユーザーランタイムがタイムゾーンを尊重。検索可能なタイムゾーンセレクター付き。',
        },
      },
    ],
  },
  {
    id: 'supermarket-registry',
    date: '2026-03-24',
    tags: ['workspace'],
    title: {
      en: 'The Supermarket registry goes live',
      zh: 'Supermarket Registry 上线',
      ja: 'Supermarket レジストリ公開',
    },
    summary: {
      en: 'The official skill and MCP registry at supermarket.memoh.ai goes live; publishing later moves to reviewed, reproducible builds, and listings unify under the App model.',
      zh: '官方 Skill 与 MCP 注册表 supermarket.memoh.ai 上线；此后技能发布升级为人工审核加可复现构建，并统一为「应用」模型。',
      ja: '公式 Skill・MCP レジストリ supermarket.memoh.ai が公開。その後、公開フローはレビュー済み・再現可能なビルドへ移行し、掲載はアプリモデルに統一されました。',
    },
  },
  {
    id: 'v0-5-0',
    date: '2026-03-16',
    version: 'v0.5.0',
    title: {
      en: 'QQ, a web terminal and a voice',
      zh: 'QQ、Web 终端与语音',
      ja: 'QQ、Web ターミナル、音声',
    },
    items: [
      {
        kind: 'new',
        date: '2026-03-07',
        tags: ['channels'],
        text: {
          en: 'QQ joins the channels with an image message pipeline; Discord and Feishu gain quoted-message context.',
          zh: 'QQ 加入渠道并带图片消息管线；Discord 与飞书支持引用消息上下文。',
          ja: '画像メッセージパイプライン付きで QQ がチャンネルに参加。Discord と Feishu は引用メッセージのコンテキストに対応。',
        },
      },
      {
        kind: 'new',
        date: '2026-03-11',
        tags: ['workspace'],
        text: {
          en: 'Every bot container gets an interactive web terminal, so you can poke around the agent’s computer yourself.',
          zh: '每个 Bot 容器都有交互式 Web 终端，亲自上去翻翻 Agent 的电脑。',
          ja: 'すべての Bot コンテナに対話型 Web ターミナルが付きます。エージェントのコンピューターを自分で覗けます。',
        },
      },
      {
        kind: 'new',
        date: '2026-03-13',
        tags: ['models'],
        text: {
          en: 'A TTS system gives bots a voice for their replies.',
          zh: 'TTS 系统让 Bot 能把回复念出来。',
          ja: 'TTS システムにより、Bot が返信を音声で話せます。',
        },
      },
      {
        kind: 'new',
        date: '2026-03-09',
        tags: ['web'],
        text: {
          en: 'Abort a streaming reply over WebSocket when you have already read enough.',
          zh: '看够了就停：流式回复可以通过 WebSocket 中止。',
          ja: 'もう十分読んだら停止。ストリーミング返信を WebSocket 経由で中断できます。',
        },
      },
      {
        kind: 'new',
        date: '2026-03-14',
        tags: ['agents'],
        text: {
          en: 'Guest chat ACLs and source-aware trigger rules decide who the bot answers, and where.',
          zh: '访客聊天 ACL 与按来源的触发规则，决定 Bot 答谁、在哪儿答。',
          ja: 'ゲストチャットの ACL とソース別トリガールールが、Bot が誰にどこで答えるかを決めます。',
        },
      },
      {
        kind: 'improved',
        date: '2026-03-10',
        tags: ['channels'],
        text: {
          en: 'The Gmail provider signs in with OAuth2 instead of app passwords.',
          zh: 'Gmail 用 OAuth2 登录，不再需要应用专用密码。',
          ja: 'Gmail プロバイダーがアプリパスワードではなく OAuth2 でサインインします。',
        },
      },
    ],
  },
  {
    id: 'v0-4-0',
    date: '2026-03-07',
    version: 'v0.4.0',
    title: {
      en: 'The agent browser',
      zh: 'Agent 浏览器',
      ja: 'エージェントブラウザ',
    },
    items: [
      {
        kind: 'new',
        date: '2026-03-07',
        tags: ['workspace'],
        text: {
          en: 'Agents get a browser of their own for reading and acting on the web.',
          zh: 'Agent 有了自己的浏览器，上网读页面、做操作。',
          ja: 'エージェントが Web を読み、操作するための専用ブラウザを手に入れました。',
        },
      },
      {
        kind: 'new',
        date: '2026-03-06',
        tags: ['workspace'],
        text: {
          en: 'Container data gains explicit workflows with snapshots you can roll back to.',
          zh: '容器数据有了明确的工作流：打快照，随时回滚。',
          ja: 'コンテナデータに明示的なワークフローが追加。スナップショットを取り、いつでもロールバックできます。',
        },
      },
    ],
  },
  {
    id: 'v0-3-0',
    date: '2026-03-04',
    version: 'v0.3.0',
    title: {
      en: 'Model import and MCP OAuth',
      zh: '模型导入与 MCP OAuth',
      ja: 'モデルインポートと MCP OAuth',
    },
    items: [
      {
        kind: 'new',
        date: '2026-03-03',
        tags: ['models'],
        text: {
          en: 'Import models from a provider, with per-model probe testing that auto-detects what each one can do.',
          zh: '从服务商导入模型，按模型探测自动识别它能干什么。',
          ja: 'プロバイダーからモデルをインポート。モデルごとのプローブテストが各モデルの能力を自動検出します。',
        },
      },
      {
        kind: 'new',
        date: '2026-03-04',
        tags: ['agents'],
        text: {
          en: 'Connect MCP servers that require OAuth sign-in.',
          zh: '需要 OAuth 登录的 MCP 服务也能接了。',
          ja: 'OAuth サインインが必要な MCP サーバーにも接続できます。',
        },
      },
      {
        kind: 'new',
        date: '2026-03-04',
        tags: ['agents'],
        text: {
          en: 'The read_media tool lets the model view an image on demand; loop detection keeps runaway agents in check.',
          zh: 'read_media 工具让模型按需看图；循环检测防止 Agent 原地打转。',
          ja: 'read_media ツールでモデルが必要に応じて画像を閲覧。ループ検出が暴走エージェントを抑えます。',
        },
      },
      {
        kind: 'improved',
        date: '2026-03-03',
        tags: ['channels'],
        text: {
          en: 'Private chats stream replies through sendMessageDraft, so the answer grows like someone typing.',
          zh: '私聊用 sendMessageDraft 做流式输出，回复像有人在打字一样慢慢长出来。',
          ja: 'プライベートチャットでは sendMessageDraft で返信をストリーミング。誰かがタイプしているように答えが伸びていきます。',
        },
      },
    ],
  },
  {
    id: 'v0-2-0',
    date: '2026-03-01',
    version: 'v0.2.0',
    title: {
      en: 'Email, nine search providers and a file manager',
      zh: '邮件、九家搜索服务商与文件管理器',
      ja: 'メール、9 つの検索プロバイダー、ファイルマネージャー',
    },
    items: [
      {
        kind: 'new',
        date: '2026-02-28',
        tags: ['channels'],
        text: {
          en: 'An email service with multi-adapter support: bots can read and send mail.',
          zh: '多适配器的邮件服务，Bot 可以收信、发信。',
          ja: 'マルチアダプター対応のメールサービス。Bot がメールを読み書きできます。',
        },
      },
      {
        kind: 'new',
        date: '2026-02-26',
        tags: ['models'],
        text: {
          en: 'Tavily plus eight more search providers: you pick who answers your agent’s web searches.',
          zh: 'Tavily 加上另外八家搜索服务商：Agent 搜网页用谁家，你说了算。',
          ja: 'Tavily と 8 つの検索プロバイダー。エージェントの Web 検索を誰に任せるかを選べます。',
        },
      },
      {
        kind: 'new',
        date: '2026-03-01',
        tags: ['workspace'],
        text: {
          en: 'Browse the bot’s files right from the chat page, with paginated safe reads for big files.',
          zh: '在聊天页直接浏览 Bot 的文件，大文件分页安全读取。',
          ja: 'チャットページから Bot のファイルを直接閲覧。大きなファイルはページ分割で安全に読み込みます。',
        },
      },
      {
        kind: 'new',
        date: '2026-03-01',
        tags: ['web'],
        text: {
          en: 'Scheduled tasks get a page of their own, next to heartbeats and token-usage stats.',
          zh: '定时任务有了自己的页面，旁边是心跳机制和 token 用量统计。',
          ja: '定期タスクに専用ページが登場。ハートビートとトークン使用統計も並びます。',
        },
      },
    ],
  },
  {
    id: 'first-release',
    date: '2026-02-23',
    version: 'v0.1.0',
    tags: ['milestone'],
    title: {
      en: 'The first release',
      zh: '第一个正式版本',
      ja: '最初のリリース',
    },
    summary: {
      en: 'The first tagged release: Apple Container support, Feishu webhooks, Bing and Google search, and downloadable binaries.',
      zh: '第一个打上 tag 的版本：支持 Apple Container、飞书 webhook、Bing 与 Google 搜索，并提供可下载的二进制。',
      ja: '最初のタグ付きリリース：Apple Container 対応、Feishu Webhook、Bing・Google 検索、ダウンロード可能なバイナリ。',
    },
  },
  {
    id: 'hello-memoh',
    date: '2026-02-16',
    blog: '/blogs/introduction-to-memoh',
    tags: ['milestone'],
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
      en: 'The first commit lands on January 9. Within the month: long-term memory, a Telegram bot, MCP tools and containerized workspaces. The project takes the name Memoh on January 12, and the Go rewrite begins on January 20.',
      zh: '1 月 9 日，第一条提交落地。当月之内：长期记忆、Telegram 机器人、MCP 工具与容器化工作区相继出现；1 月 12 日项目定名 Memoh，1 月 20 日开始 Go 重写。',
      ja: '1 月 9 日、最初のコミット。同月中に長期メモリー、Telegram Bot、MCP ツール、コンテナ化ワークスペースが登場。1 月 12 日にプロジェクト名が Memoh に決まり、1 月 20 日に Go での書き直しが始まりました。',
    },
  },
] as const

// ---------------------------------------------------------------------------
// Day view — every item shows on the day its commit landed, not the day the
// release was tagged. Blocks worth announcing on their own (a version tag, a
// summary, or a blog post) also appear as a card on their block date.
// ---------------------------------------------------------------------------

const hasCard = (release: ReleaseSource) =>
  Boolean(release.version || release.summary || release.blog)

const allDates = (): string[] => {
  const dates: string[] = []
  for (const release of releases) {
    if (hasCard(release)) dates.push(release.date)
    for (const item of release.items ?? []) dates.push(item.date)
  }
  return dates
}

const reservedYears = [2027]

export const getChangelogYears = (): number[] => {
  const years = new Set<number>(reservedYears)
  for (const date of allDates()) years.add(Number(date.slice(0, 4)))
  return [...years].sort((a, b) => b - a)
}

/** Months (1-12) that have activity in the given year, ascending. */
export const getChangelogMonths = (year: number): number[] => {
  const months = new Set<number>()
  for (const date of allDates()) {
    if (Number(date.slice(0, 4)) === year) months.add(Number(date.slice(5, 7)))
  }
  return [...months].sort((a, b) => a - b)
}

// ---------------------------------------------------------------------------
// Resolved accessors
// ---------------------------------------------------------------------------

export type ChangelogItem = {
  kind: ChangelogItemKind
  date: string
  tags: ChangelogTagId[]
  text: string
}

export type ChangelogCard = {
  id: string
  date: string
  version?: string
  releaseUrl?: string
  blog?: string
  tags: ChangelogTagId[]
  title: string
  summary?: string
}

export type ChangelogDay = {
  date: string
  cards: ChangelogCard[]
  items: ChangelogItem[]
}

/** Days with activity, newest first; items land on their commit date. */
export const getChangelogDays = (locale: string): ChangelogDay[] => {
  const resolved = resolveLocale(locale)
  const days = new Map<string, ChangelogDay>()
  const dayOf = (date: string): ChangelogDay => {
    let day = days.get(date)
    if (!day) {
      day = { date, cards: [], items: [] }
      days.set(date, day)
    }
    return day
  }
  for (const release of releases) {
    if (hasCard(release)) {
      dayOf(release.date).cards.push({
        id: release.id,
        date: release.date,
        version: release.version,
        releaseUrl: release.version
          ? `https://github.com/felinics/Memoh/releases/tag/${release.version}`
          : undefined,
        blog: release.blog,
        tags: [...(release.tags ?? [])],
        title: release.title[resolved],
        summary: release.summary?.[resolved],
      })
    }
    for (const item of release.items ?? []) {
      dayOf(item.date).items.push({
        kind: item.kind,
        date: item.date,
        tags: [...item.tags],
        text: item.text[resolved],
      })
    }
  }
  return [...days.values()].sort((a, b) => (a.date < b.date ? 1 : -1))
}
