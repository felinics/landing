// Guides content for /guides — getting-started tutorials for Memoh.
//
// Self-contained like src/lib/help.ts: UI strings and guide metadata live here
// (keyed by locale) so the guides section never conflicts with in-flight
// locale-file work and can be moved out as a unit later.
//
// A guide with a video plays it on /guides/:slug; one without shows a
// "being written" notice.

export const guideLocales = ['en', 'zh', 'ja'] as const
export type GuideLocale = (typeof guideLocales)[number]

type Localized = Record<GuideLocale, string>

const resolveLocale = (locale: string): GuideLocale =>
  (guideLocales as readonly string[]).includes(locale) ? (locale as GuideLocale) : 'en'

// ---------------------------------------------------------------------------
// UI strings
// ---------------------------------------------------------------------------

const ui = {
  seoTitle: { en: 'Memoh Guides', zh: 'Memoh 教程', ja: 'Memoh ガイド' },
  seoDescription: {
    en: 'Getting-started tutorials for Memoh: set up your agents and put them to work.',
    zh: 'Memoh 上手教程：从零开始，让你的 Agent 用起来。',
    ja: 'Memoh の入門チュートリアル。エージェントをセットアップして、すぐに使い始めましょう。',
  },
  title: { en: 'Memoh Guides', zh: 'Memoh 教程', ja: 'Memoh ガイド' },
  subtitle: {
    en: 'Getting-started tutorials for agents with their own computers.',
    zh: '给拥有自己电脑的 Agent 准备的上手教程。',
    ja: '自分のコンピューターを持つエージェントのための入門チュートリアル。',
  },
  categoriesLabel: { en: 'Browse by category', zh: '按分类浏览', ja: 'カテゴリで探す' },
  allCategories: { en: 'All', zh: '全部', ja: 'すべて' },
  featured: { en: 'Featured', zh: '精选', ja: '注目' },
  allGuides: { en: 'All guides', zh: '全部教程', ja: 'すべてのガイド' },
  emptyTitle: { en: 'Guides are on the way', zh: '教程正在路上', ja: 'ガイドは準備中です' },
  emptyDesc: {
    en: 'We are writing the first tutorials now. In the meantime, the docs and help center cover the basics.',
    zh: '第一批教程正在撰写中。在此之前，可以先看看文档和帮助中心。',
    ja: '最初のチュートリアルを執筆中です。それまではドキュメントとヘルプセンターをご覧ください。',
  },
  emptyCategoryDesc: {
    en: 'No guides in this category yet.',
    zh: '这个分类下还没有教程。',
    ja: 'このカテゴリにはまだガイドがありません。',
  },
  back: { en: 'All guides', zh: '全部教程', ja: 'すべてのガイド' },
  draftTitle: { en: 'This guide is being written', zh: '这篇教程正在撰写中', ja: 'このガイドは執筆中です' },
  draftDesc: {
    en: 'Check back soon. In the meantime, the docs cover the basics.',
    zh: '敬请期待。在此之前，可以先看看文档。',
    ja: '公開までお待ちください。それまではドキュメントをご覧ください。',
  },
  readDocs: { en: 'Read the docs', zh: '查看文档', ja: 'ドキュメントを読む' },
  download: { en: 'Download Memoh', zh: '下载 Memoh', ja: 'Memoh をダウンロード' },
  openWebApp: { en: 'Open web app', zh: '打开网页版', ja: 'Web 版を開く' },
  watchStep: { en: 'Watch', zh: '看视频', ja: '動画で見る' },
  copy: { en: 'Copy', zh: '复制', ja: 'コピー' },
  copied: { en: 'Copied', zh: '已复制', ja: 'コピーしました' },
  writtenBy: { en: 'Written by', zh: '作者', ja: '執筆' },
  walkthrough: { en: 'The full walkthrough', zh: '完整视频演示', ja: 'ウォークスルー動画' },
  ctaTitle: { en: 'Give your agent a cloud computer', zh: '给你的 Agent 一台云电脑', ja: 'エージェントにクラウドコンピューターを' },
  ctaDesc: {
    en: 'Plans start at $5 a month. No limit on bots.',
    zh: '每月 5 美元起，Bot 数量不限。',
    ja: '月額 5 ドルから。Bot の数は無制限。',
  },
  getStarted: { en: 'Get started', zh: '开始使用', ja: '始める' },
  visitHelp: { en: 'Help Center', zh: '帮助中心', ja: 'ヘルプセンター' },
} satisfies Record<string, Localized>

export type GuidesUiKey = keyof typeof ui

export const getGuidesUi = (locale: string) => {
  const resolved = resolveLocale(locale)
  return (key: GuidesUiKey) => ui[key][resolved]
}

// ---------------------------------------------------------------------------
// Categories
// ---------------------------------------------------------------------------

const categories = [
  { id: 'getting-started', title: { en: 'Getting started', zh: '入门', ja: 'はじめに' } },
  // Hidden for now — restore when there are guides in these categories.
  // { id: 'engineering', title: { en: 'Engineering', zh: '工程', ja: 'エンジニアリング' } },
  // { id: 'product', title: { en: 'Product', zh: '产品', ja: 'プロダクト' } },
  // { id: 'design', title: { en: 'Design', zh: '设计', ja: 'デザイン' } },
  // { id: 'research', title: { en: 'Research', zh: '研究', ja: 'リサーチ' } },
  // { id: 'marketing', title: { en: 'Marketing', zh: '营销', ja: 'マーケティング' } },
  // { id: 'sales', title: { en: 'Sales', zh: '销售', ja: 'セールス' } },
  // { id: 'support', title: { en: 'Support', zh: '客服', ja: 'サポート' } },
  // { id: 'operations', title: { en: 'Operations', zh: '运营', ja: 'オペレーション' } },
] as const satisfies readonly { id: string; title: Localized }[]

export type GuideCategoryId = (typeof categories)[number]['id']

export type GuideCategory = { id: GuideCategoryId; title: string }

export const getGuideCategories = (locale: string): GuideCategory[] => {
  const resolved = resolveLocale(locale)
  return categories.map((c) => ({ id: c.id, title: c.title[resolved] }))
}

export const isGuideCategoryId = (value: unknown): value is GuideCategoryId =>
  typeof value === 'string' && categories.some((c) => c.id === value)

// ---------------------------------------------------------------------------
// Guides
// ---------------------------------------------------------------------------

type GuideSource = {
  slug: string
  category: GuideCategoryId
  title: Localized
  summary: Localized
  /** Short title drawn on the generated cover (defaults to the English title). */
  coverTitle?: string
  /** Featured guides render as large cards with a cover. */
  featured?: boolean
  /** Optional cover image under public/; without one a branded cover is generated. */
  cover?: string
  video?: GuideVideo
  /** Shown on the guide card and under the article title. */
  author?: string
}

export type GuideVideo = {
  /** MP4 under public/. */
  src: string
  /** Frame shown before playback starts. */
  poster: string
  /** WebVTT captions under public/, keyed by language. */
  captions?: Partial<Record<'en' | 'zh', string>>
}

export type Guide = {
  slug: string
  category: GuideCategoryId
  categoryTitle: string
  title: string
  summary: string
  coverTitle: string
  featured: boolean
  cover?: string
  video?: GuideVideo
  author?: string
}

const guides: GuideSource[] = [
  {
    slug: 'memoh-101',
    category: 'getting-started',
    author: 'Yanbo',
    featured: true,
    coverTitle: 'Memoh 101',
    cover: '/guides/memoh-101/cover.jpg',
    video: {
      src: '/guides/memoh-101/memoh-101.mp4',
      poster: '/guides/memoh-101/poster.jpg',
      captions: {
        en: '/guides/memoh-101/memoh-101.en.vtt',
        zh: '/guides/memoh-101/memoh-101.zh.vtt',
      },
    },
    title: { en: 'Memoh 101', zh: 'Memoh 101', ja: 'Memoh 101' },
    summary: {
      en: 'Memoh is an agent with its own computer. Go from sign-up to a scheduled task, step by step, with a six-minute video walkthrough.',
      zh: 'Memoh 是一个拥有自己电脑的 Agent。图文加六分钟视频，一步步带你从注册走到第一个定时任务。',
      ja: 'Memoh は自分のコンピューターを持つエージェントです。登録から定期タスクまで、6 分の動画とあわせて一歩ずつ進めます。',
    },
  },
  {
    slug: 'real-workflows',
    category: 'getting-started',
    author: 'Yanbo',
    featured: true,
    coverTitle: 'Real Workflows',
    video: {
      src: '/guides/real-workflows/real-workflows.mp4',
      poster: '/guides/real-workflows/poster.jpg',
    },
    title: {
      en: 'Four real Memoh workflows, explained by our DevRel',
      zh: 'DevRel 教你 Memoh 在实际使用的四个真实工作流',
      ja: 'DevRel が教える、Memoh を実際に使った 4 つのワークフロー',
    },
    summary: {
      en: 'A flight price monitor, a news trading bot, a Feishu doc edited from one prompt, and an arrival card that fills itself in. Each comes with the exact prompt, plus a six-minute video.',
      zh: '机票价格监控、新闻交易 Bot、一句话改飞书文档、自动填入境卡。每个案例都附原始提示词，外加六分钟视频。',
      ja: '航空券の価格監視、ニュース取引 Bot、プロンプト 1 つで編集する Feishu ドキュメント、自動入力される入国カード。それぞれのプロンプトと 6 分の動画つき。',
    },
  },
  {
    slug: 'memoh-1-5-tour',
    category: 'getting-started',
    author: 'Yanbo',
    featured: true,
    coverTitle: 'Memoh 1.5 Tour',
    video: {
      src: '/guides/memoh-1-5-tour/memoh-1-5-tour.mp4',
      poster: '/guides/memoh-1-5-tour/poster.jpg',
    },
    title: {
      en: 'Memoh 1.5: A Tour of the New Layout',
      zh: 'Memoh 1.5：新界面导览',
      ja: 'Memoh 1.5：新しいレイアウトのツアー',
    },
    summary: {
      en: 'If you used Memoh 1.0, here is where everything went in 1.5: the bot and session lists, scheduled tasks, bot faces, Bot Settings, and files. With a four-minute video.',
      zh: '用过 Memoh 1.0 的话，来看看各项功能在 1.5 里去了哪：Bot 和会话列表、定时任务、Bot 形象、Bot 设置，还有文件。附四分钟视频。',
      ja: 'Memoh 1.0 を使っていた方へ。Bot とセッションの一覧、定期タスク、Bot の顔、Bot 設定、ファイルが 1.5 でどこへ移ったかを紹介します。4 分の動画つき。',
    },
  },
]

const toGuide = (g: GuideSource, resolved: GuideLocale): Guide => ({
  slug: g.slug,
  category: g.category,
  categoryTitle: categories.find((c) => c.id === g.category)?.title[resolved] ?? g.category,
  title: g.title[resolved],
  summary: g.summary[resolved],
  coverTitle: g.coverTitle ?? g.title.en,
  featured: g.featured ?? false,
  cover: g.cover,
  video: g.video,
  author: g.author,
})

export const getGuides = (locale: string): Guide[] => {
  const resolved = resolveLocale(locale)
  return guides.map((g) => toGuide(g, resolved))
}

export const getGuide = (slug: string, locale: string): Guide | undefined => {
  const source = guides.find((g) => g.slug === slug)
  return source ? toGuide(source, resolveLocale(locale)) : undefined
}
