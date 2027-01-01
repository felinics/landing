const markdownModules = import.meta.glob('../content/blogs/*/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>

export const blogLocales = ['en', 'zh'] as const
export type BlogLocale = (typeof blogLocales)[number]

export type BlogPost = {
  slug: string
  locale: BlogLocale
  title: string
  author: string
  /** External profile link for the author (e.g. an X profile). */
  authorUrl?: string
  dateKey: string
  excerpt: string
  /** Summary shown above the text, set only when the post states one of its own. */
  lead?: string
  readingMinutes: number
  cover?: string
  /** Left out of the blog list and related posts; its URL keeps working. */
  hidden: boolean
  body: string
}

const slugAliases: Record<string, string> = {
  '2026-02-16': 'introduction-to-memoh',
  '2026-05-02': 'discuss-mode',
  '2026-05-15': 'workspace-desktop',
  '2026-09-11': 'cloud-computer-for-every-agent',
  '2026-09-11-en': 'cloud-computer-for-every-agent',
  '2026-09-15': 'cloud-computer-for-every-agent',
}

const parseFrontmatter = (raw: string) => {
  const match = /^---\n([\s\S]*?)\n---\n?/.exec(raw)
  if (!match) return { meta: {}, body: raw }

  const meta = Object.fromEntries(
    match[1]
      .split('\n')
      .map((line) => {
        const separator = line.indexOf(':')
        if (separator === -1) return undefined
        return [
          line.slice(0, separator).trim(),
          line.slice(separator + 1).trim().replace(/^["']|["']$/g, ''),
        ] as const
      })
      .filter((entry): entry is readonly [string, string] => Boolean(entry)),
  )

  return {
    meta,
    body: raw.slice(match[0].length),
  }
}

const stripMarkdown = (value: string) =>
  value
    .replace(/!\[[^\]]*]\([^)]+\)/g, '')
    .replace(/\[([^\]]+)]\([^)]+\)/g, '$1')
    .replace(/^[\s>#|-]+/, '')
    .replace(/[`*|]/g, '')
    .replace(/\s+/g, ' ')
    .trim()

const getExcerpt = (body: string) => {
  const lines = body.split('\n')
  const line = lines.find((candidate) => {
    const trimmed = candidate.trim()
    return (
      trimmed &&
      !trimmed.startsWith('#') &&
      !trimmed.startsWith(':::') &&
      !trimmed.startsWith('![') &&
      !trimmed.startsWith('- ') &&
      !trimmed.startsWith('|') &&
      !trimmed.startsWith('```')
    )
  })

  const excerpt = stripMarkdown(line ?? '')
  // Cut at a word boundary; Chinese has none, so it is cut where it falls.
  return excerpt.length > 180 ? `${excerpt.slice(0, 179).replace(/\s+\S{0,20}$/, '')}…` : excerpt
}

const getReadingMinutes = (body: string) => {
  const normalized = stripMarkdown(body.replace(/```[\s\S]*?```/g, ''))
  const units = normalized.match(/[\u4e00-\u9fff]|[A-Za-z0-9]+/g)?.length ?? 0
  return Math.max(2, Math.round(units / 320))
}

const parseLocalePath = (path: string): { slug: string; locale: BlogLocale } | undefined => {
  const parts = path.replace(/\\/g, '/').split('/')
  const file = parts.pop()?.replace(/\.md$/, '')
  const locale = parts.pop()
  if (!file || file === 'index') return undefined
  if (locale !== 'en' && locale !== 'zh') return undefined
  return { slug: file, locale }
}

const parseBlogPost = (path: string, raw: string): BlogPost | undefined => {
  const parsedPath = parseLocalePath(path)
  if (!parsedPath) return undefined

  const { meta, body } = parseFrontmatter(raw)
  const bodyWithoutTitle = body.replace(/^\s*#\s+.+\n+/, '')
  const dateMatch = /^(\d{4}-\d{2}-\d{2})/.exec(parsedPath.slug)

  return {
    slug: parsedPath.slug,
    locale: parsedPath.locale,
    title: meta.title || parsedPath.slug,
    author: meta.author || 'Team Memoh',
    authorUrl: meta.authorUrl || undefined,
    dateKey: meta.date || dateMatch?.[1] || parsedPath.slug,
    // A post that opens with media can state its summary in frontmatter instead.
    excerpt: meta.excerpt || getExcerpt(bodyWithoutTitle),
    lead: meta.excerpt || undefined,
    readingMinutes: getReadingMinutes(bodyWithoutTitle),
    cover: meta.cover || undefined,
    hidden: meta.hidden === 'true',
    body: bodyWithoutTitle,
  }
}

const postsBySlug = new Map<string, Partial<Record<BlogLocale, BlogPost>>>()

for (const [path, raw] of Object.entries(markdownModules)) {
  const post = parseBlogPost(path, raw)
  if (!post) continue
  const versions = postsBySlug.get(post.slug) ?? {}
  versions[post.locale] = post
  postsBySlug.set(post.slug, versions)
}

// Blog markdown only exists in en/zh; other UI locales (e.g. ja) fall back to en content.
const normalizeLocale = (locale: string): BlogLocale => (locale === 'zh' ? 'zh' : 'en')

// Dates still follow the UI locale even when the post body falls back to English.
const dateFormatLocales: Record<string, string> = { zh: 'zh-CN', ja: 'ja' }

const pickPost = (slug: string, locale: BlogLocale) => {
  const versions = postsBySlug.get(slug)
  if (!versions) return undefined
  return versions[locale] ?? versions.en ?? versions.zh
}

const canonicalSlug = (slug: string) => slugAliases[slug] ?? slug

export const formatBlogDate = (dateKey: string, locale: string) => {
  const match = /^(\d{4}-\d{2}-\d{2})$/.exec(dateKey)
  if (!match) return dateKey

  return new Intl.DateTimeFormat(dateFormatLocales[locale] ?? 'en', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${match[1]}T00:00:00Z`))
}

/** Names the post's language when it has no version in the reader's. */
export const otherLanguage = (post: BlogPost, locale: string) =>
  post.locale === locale ? undefined : { en: 'English', zh: '中文' }[post.locale]

export const getBlogPosts = (locale: string) => {
  const normalized = normalizeLocale(locale)
  return [...postsBySlug.keys()]
    // Legacy date slugs are aliases of a canonical post; listing them would duplicate it.
    .filter((slug) => !(slug in slugAliases))
    .map((slug) => pickPost(slug, normalized))
    .filter((post): post is BlogPost => post !== undefined && !post.hidden)
    .sort((a, b) => b.dateKey.localeCompare(a.dateKey))
}

export const getBlogPost = (slug: string, locale: string) =>
  pickPost(canonicalSlug(decodeURIComponent(slug)), normalizeLocale(locale))
