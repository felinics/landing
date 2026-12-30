import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const distDir = resolve('dist')
const indexPath = resolve(distDir, 'index.html')
const metaPattern = /<!-- app-meta-start -->[\s\S]*?<!-- app-meta-end -->/

// 静态 meta 必须与 src/locales 里的 seo.* 文案保持同一定位;home 同时是 index.html 的兜底内容
const pages = {
  home: {
    title: 'Memoh — The multi-agent platform',
    description: 'Every agent gets its own cloud computer with a desktop, filesystem, and network. Always on, always there.',
    socialDescription: 'Every agent gets its own cloud computer with a desktop, filesystem, and network. Always on, always there.',
    url: 'https://memoh.ai/',
  },
  // /desktop 已重定向到 /download,但保留静态入口让旧链接拿到 200 而不是 404
  desktop: {
    title: 'Memoh Desktop - Download for macOS, Windows & Linux',
    description: 'Download the Memoh desktop app for macOS, Windows, and Linux. Run your agent workspace natively on your computer.',
    socialDescription: 'Download Memoh Desktop for macOS, Windows, and Linux.',
    url: 'https://memoh.ai/desktop',
  },
  download: {
    title: 'Download Memoh Desktop - macOS, Windows & Linux',
    description: 'Pick the Memoh desktop installer for your system. Available for macOS (Apple Silicon & Intel), Windows, and Linux.',
    socialDescription: 'Download Memoh Desktop for macOS, Windows, and Linux.',
    url: 'https://memoh.ai/download',
  },
  waitlist: {
    title: 'Join the Memoh waitlist',
    description: 'Join the Memoh waitlist for early access to cloud agent workspaces.',
    socialDescription: 'Join the Memoh waitlist for early access to cloud agent workspaces.',
    url: 'https://memoh.ai/waitlist',
  },
  blogs: {
    title: 'Memoh Blog',
    description: 'Field notes, architecture writeups, and product updates from the Memoh team.',
    socialDescription: 'Field notes, architecture writeups, and product updates from the Memoh team.',
    url: 'https://memoh.ai/blogs',
  },
  guides: {
    title: 'Memoh Guides',
    description: 'Getting-started tutorials for Memoh: set up your agents and put them to work.',
    socialDescription: 'Getting-started tutorials for Memoh: set up your agents and put them to work.',
    url: 'https://memoh.ai/guides',
  },
  'guides/memoh-101': {
    title: 'Memoh 101 | Memoh Guides',
    description: 'Memoh is an agent with its own computer. A six-minute walkthrough covers pricing, bringing your own API key, files and memory, and a scheduled task that keeps running with your laptop closed.',
    socialDescription: 'Memoh is an agent with its own computer. A six-minute walkthrough covers pricing, bringing your own API key, files and memory, and a scheduled task that keeps running with your laptop closed.',
    url: 'https://memoh.ai/guides/memoh-101',
  },
  'guides/memoh-1-5-tour': {
    title: 'Memoh 1.5: A Tour of the New Layout | Memoh Guides',
    description: 'If you used Memoh 1.0, here is where everything went in 1.5: the bot and session lists, scheduled tasks, bot faces, Bot Settings, and files. With a four-minute video.',
    socialDescription: 'If you used Memoh 1.0, here is where everything went in 1.5: the bot and session lists, scheduled tasks, bot faces, Bot Settings, and files. With a four-minute video.',
    url: 'https://memoh.ai/guides/memoh-1-5-tour',
  },
  'guides/real-workflows': {
    title: 'Four real Memoh workflows, explained by our DevRel | Memoh Guides',
    description: 'A flight price monitor, a news trading bot, a Feishu doc edited from one prompt, and an arrival card that fills itself in. Four workflows running on Memoh, each with the exact prompt and a six-minute video.',
    socialDescription: 'A flight price monitor, a news trading bot, a Feishu doc edited from one prompt, and an arrival card that fills itself in. Four workflows running on Memoh, each with the exact prompt and a six-minute video.',
    url: 'https://memoh.ai/guides/real-workflows',
  },
  // A post that needs its own share card gets a static entry here; other posts fall back to 404.html.
  'blogs/memoh-1-5': {
    title: 'Introducing Memoh 1.5 | Memoh Blog',
    description: 'Memoh 1.5 is our first major release since 1.0. Bots can now answer with interfaces you can use, every Bot has a face of its own, and your teammates can join you.',
    socialDescription: 'Our first major release since 1.0: answers you can work in, a face for every Bot, and room for your team.',
    url: 'https://memoh.ai/blogs/memoh-1-5',
    image: 'https://memoh.ai/blogs/memoh-1-5/og.jpg',
    imageAlt: 'Introducing Memoh 1.5',
  },
  changelog: {
    title: 'Memoh Changelog',
    description: 'Everything that shipped in Memoh since January 2026: new channels, the desktop app, cloud computers, and the road to 1.0 and beyond.',
    socialDescription: 'Everything that shipped in Memoh since January 2026, from the first commit to 1.5.',
    url: 'https://memoh.ai/changelog',
  },
  help: {
    title: 'Memoh Help Center',
    description: 'Answers about Memoh: cloud computers for agents, channels, scheduled tasks, plans and billing, desktop apps, privacy and security.',
    socialDescription: 'Answers about Memoh: cloud computers for agents, channels, scheduled tasks, plans and billing, desktop apps, privacy and security.',
    url: 'https://memoh.ai/help',
  },
}

// Keep legal documents out of search until the operational details are complete.
for (const [route, title] of Object.entries({
  legal: 'Service Agreement',
  'legal/terms': 'Service Agreement',
  'legal/privacy': 'Privacy Policy',
  'legal/cross-border': 'Cross-Border Data Transfer Terms',
})) {
  pages[route] = {
    title: `${title} | Memoh`,
    description: 'Memoh legal documents.',
    socialDescription: 'Memoh legal documents.',
    url: `https://memoh.ai/${route}`,
    robots: 'noindex, nofollow',
  }
}

const escapeHtml = (value) => {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

const renderMeta = ({
  title,
  description,
  socialDescription,
  url,
  robots = 'index, follow',
  // 横版分享图 2400×1260(1200×630 的 2 倍)。X 用 summary_large_image 才会整幅显示。
  // 单页可以传自己的 image,尺寸必须同为 2400×1260。
  image = 'https://memoh.ai/og.jpg',
  imageAlt = 'Memoh — Give your agent a cloud computer',
}) => {
  return `<!-- app-meta-start -->
    <title>${escapeHtml(title)}</title>
    <meta name="description" content="${escapeHtml(description)}" />
    <meta name="robots" content="${escapeHtml(robots)}" />
    <link rel="canonical" href="${escapeHtml(url)}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Memoh" />
    <meta property="og:title" content="${escapeHtml(title)}" />
    <meta property="og:description" content="${escapeHtml(socialDescription)}" />
    <meta property="og:url" content="${escapeHtml(url)}" />
    <meta property="og:image" content="${escapeHtml(image)}" />
    <meta property="og:image:width" content="2400" />
    <meta property="og:image:height" content="1260" />
    <meta property="og:image:alt" content="${escapeHtml(imageAlt)}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escapeHtml(title)}" />
    <meta name="twitter:description" content="${escapeHtml(socialDescription)}" />
    <meta name="twitter:image" content="${escapeHtml(image)}" />
    <!-- app-meta-end -->`
}

const withMeta = (html, page) => {
  if (!metaPattern.test(html)) {
    throw new Error('Missing app metadata markers in dist/index.html')
  }

  return html.replace(metaPattern, renderMeta(page))
}

const indexHtml = await readFile(indexPath, 'utf8')
await writeFile(indexPath, withMeta(indexHtml, pages.home))
await writeFile(resolve(distDir, '404.html'), withMeta(indexHtml, pages.home))

// 每个 SPA 路由都必须在这里有静态入口,否则 GitHub Pages 用 404.html 兜底、返回 404 状态码(SEO 直接判死)
for (const route of Object.keys(pages).filter((route) => route !== 'home')) {
  const routeDir = resolve(distDir, route)
  await mkdir(routeDir, { recursive: true })
  await writeFile(resolve(routeDir, 'index.html'), withMeta(indexHtml, pages[route]))
}

console.log('Created SPA fallback files')
