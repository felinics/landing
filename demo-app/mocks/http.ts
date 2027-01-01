import { agentModels } from './agent-models'
import { conversation } from './conversations'
import {
  botIds, bots, defaultModel, directories, files, installedSkills, mainSessionIds, models, now, providers, remoteComputers, sessions,
  demoAgents, settings, starterPrompts, user, workdirsFor, workspaceTargets, type DemoSession,
} from './data'
import { botFixtures } from './fixtures'
import { demoLocale } from './locale'

export interface DemoRequest { readonly method: string; readonly path: string; readonly status: number }

class NotFound extends Error {}

interface Context {
  readonly params: readonly string[]
  readonly query: URLSearchParams
  readonly signal: AbortSignal
  json(): Promise<Record<string, any>>
}
type Handler = (context: Context) => unknown

export const requests: DemoRequest[] = []
let reportUnavailable = () => {}
export function onUnavailable(report: () => void) { reportUnavailable = report }

const nativeFetch = globalThis.fetch?.bind(globalThis)
const required = <T>(value: T | undefined): T => {
  if (value === undefined) throw new NotFound()
  return value
}
const items = <T>(values: T[]) => ({ items: values })

// --- Files -----------------------------------------------------------------

const encoder = new TextEncoder()
const normalizePath = (path: string | null | undefined) => `/${(path || '/data').split('/').filter(Boolean).join('/')}`
const isDirectory = (path: string) => path === '/' || directories.has(path) || Object.keys(files).some((file) => file.startsWith(`${path}/`))
const revision = (content: string) => `${content.length}-${[...content].reduce((hash, char) => (hash * 31 + char.codePointAt(0)!) | 0, 7)}`
const fileInfo = (path: string) => {
  const directory = isDirectory(path)
  return {
    name: path.slice(path.lastIndexOf('/') + 1), path, isDir: directory, mode: directory ? '0755' : '0644', modTime: now,
    size: directory ? 0 : encoder.encode(files[path] ?? '').length,
  }
}

function listFiles(path: string) {
  if (!isDirectory(path)) throw new NotFound()
  const prefix = path === '/' ? '/' : `${path}/`
  const children = new Set<string>()
  for (const entry of [...Object.keys(files), ...directories]) {
    if (entry.startsWith(prefix)) children.add(prefix + entry.slice(prefix.length).split('/')[0])
  }
  return { path, entries: [...children].map(fileInfo) }
}

function readFile(path: string) {
  const content = required(files[path])
  return { path, content, size: encoder.encode(content).length, revision: revision(content) }
}

function removePath(path: string) {
  for (const entry of Object.keys(files)) if (entry === path || entry.startsWith(`${path}/`)) delete files[entry]
  for (const entry of [...directories]) if (entry === path || entry.startsWith(`${path}/`)) directories.delete(entry)
}

function renamePath(from: string, to: string) {
  if (!isDirectory(from)) required(files[from])
  const move = (entry: string) => to + entry.slice(from.length)
  for (const entry of Object.keys(files)) {
    if (entry !== from && !entry.startsWith(`${from}/`)) continue
    files[move(entry)] = files[entry]!
    delete files[entry]
  }
  for (const entry of [...directories]) {
    if (entry !== from && !entry.startsWith(`${from}/`)) continue
    directories.delete(entry)
    directories.add(move(entry))
  }
}

// --- Sessions --------------------------------------------------------------

const findSession = (id: string) => required(sessions.find((session) => session.id === id))
const unread = new Map([['session-brief', { kind: 'completed', at: now }]])
const withAttention = (session: DemoSession) => {
  const mark = unread.get(session.id)
  return mark ? { ...session, unread: true, attention_kind: mark.kind, attention_at: mark.at } : session
}
const unreadItems = () => [...unread].map(([id, { kind, at }]) => ({
  bot_id: findSession(id).bot_id, session_id: id, kind, attention_at: at, unread: true,
}))

/** Server-sent events that stay open and silent, as they do while nothing happens. */
function quietStream(signal: AbortSignal) {
  return new Response(new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(encoder.encode(': connected\n\n'))
      signal.addEventListener('abort', () => { try { controller.close() } catch { /* already closed */ } }, { once: true })
    },
  }), { headers: { 'content-type': 'text/event-stream' } })
}

// --- Routes ----------------------------------------------------------------

const routes: { method: string; pattern: RegExp; handle: Handler }[] = []
/** `:name` matches one path segment; `:bot` must name a seeded bot. */
function on(method: string, path: string, handle: Handler) {
  const names = [...path.matchAll(/:(\w+)/g)].map(([, name]) => name)
  const pattern = new RegExp(`^${path.replace(/:\w+/g, '([^/]+)')}$`)
  routes.push({
    method, pattern,
    handle: (context) => {
      const botIndex = names.indexOf('bot')
      if (botIndex >= 0 && !botIds.has(context.params[botIndex]!)) throw new NotFound()
      return handle(context)
    },
  })
}
const get = (path: string, handle: Handler) => on('GET', path, handle)

get('/v1/users/me', () => user)
get('/users/me', () => user)
get('/users/me/unread', () => items(unreadItems()))
get('/users/me/attention/events', ({ signal }) => quietStream(signal))
on('PUT', '/users/me/read-state', async ({ json }) => {
  const changes = (await json()).items as { session_id: string; unread?: boolean }[] | undefined
  for (const { session_id, unread: next } of changes ?? []) if (!next) unread.delete(session_id)
  return items((changes ?? []).map((change) => ({ ...change, unread: false })))
})
get('/users/me/runtimes', () => remoteComputers)
get('/users/me/computer-access', () => ({
  grants: remoteComputers.flatMap(({ id }) => bots.map((bot) => ({ bot_id: bot.id, runtime_id: id, target_id: id }))),
}))
get('/ping', () => ({ version: '1.5.0', container_backend: 'docker', snapshot_supported: false, connectors: true }))

get('/models', () => models)
get('/providers', () => providers)
for (const path of ['/provider-templates', '/search-providers', '/search-providers/meta', '/fetch-providers', '/fetch-providers/meta', '/speech-providers', '/transcription-providers', '/video-providers', '/memory-providers', '/channels']) {
  get(path, () => [])
}
get('/supermarket/categories', () => ({ data: [] }))
get('/supermarket/registries', () => ({ registries: [] }))

get('/bots', () => items(bots))
get('/bots/:bot', ({ params: [id] }) => bots.find((bot) => bot.id === id))
get('/bots/:bot/settings', () => settings)
get('/bots/:bot/starter-prompts', () => ({ hash: `demo-${demoLocale}`, items: starterPrompts, unchanged: false }))
on('POST', '/bots/:bot/starter-prompts/refresh', () => ({ hash: `demo-${demoLocale}`, items: starterPrompts, unchanged: false }))
get('/bots/:bot/workdirs', ({ params: [id] }) => ({ workdirs: workdirsFor(id!) }))
get('/bots/:bot/workdirs/:workdir/git-branch', () => ({ branch: 'main', branches: ['main'], busy: false }))
get('/bots/:bot/workspace-targets', () => ({ targets: workspaceTargets }))
get('/bots/:bot/agents', ({ params: [id] }) => items(demoAgents.map((agent) => ({ ...agent, bot_id: id }))))
get('/bots/:bot/agents/:agent/models', ({ params: [, agent] }) => required(agentModels[agent!]))
get('/bots/:bot/agents/:agent/runtime-controls', () => ({
  capabilities: { compact: false, goal: false, permission_modes: false, plan_mode: false }, commands: [],
  modes: { supported: false, available_modes: [] }, plan_mode: { supported: false, available_modes: [] },
}))
get('/bots/:bot/skills/catalog', () => ({ skills: installedSkills }))
get('/bots/:bot/container/skills', () => ({ skills: installedSkills }))

get('/bots/:bot/sessions', ({ params: [id], query }) => {
  const parent = query.get('parent_session_id') ?? ''
  const types = query.get('types')?.split(',')
  const workdir = query.get('workdir_id')
  const rows = sessions.filter((session) => session.bot_id === id
    && (session.parent_session_id ?? '') === parent
    && (!types || types.includes(session.type))
    && (!workdir || session.workdir_id === (workdir === 'none' ? '' : workdir)))
  return { items: query.get('cursor') ? [] : rows.map(withAttention), main_session_id: mainSessionIds[id!], next_cursor: '' }
})
get('/bots/:bot/sessions/events', ({ signal }) => quietStream(signal))
get('/bots/:bot/sessions/model-preference-seed', () => ({ model_id: defaultModel.id, reasoning_effort: 'high' }))
get('/bots/:bot/sessions/:session', ({ params: [, id] }) => findSession(id!))
on('PATCH', '/bots/:bot/sessions/:session', async ({ params: [, id], json }) => Object.assign(findSession(id!), await json()))
on('DELETE', '/bots/:bot/sessions/:session', ({ params: [, id] }) => {
  sessions.splice(sessions.indexOf(findSession(id!)), 1)
  unread.delete(id!)
})
get('/bots/:bot/sessions/:session/queue', () => ({ follow_up: [], steer: [] }))
get('/bots/:bot/sessions/:session/status', ({ params: [, id] }) => ({
  message_count: conversation(id!).length, skills: [],
  context_usage: { used_tokens: 18_400, context_window: defaultModel.config.context_window },
}))
get('/bots/:bot/messages', ({ query }) => items(
  query.has('before') || query.has('before_message_id') || query.has('cursor') ? [] : conversation(query.get('session_id') ?? ''),
))

get('/bots/:bot/container/fs/list', ({ query }) => listFiles(normalizePath(query.get('path'))))
get('/bots/:bot/container/fs', ({ query }) => {
  const path = normalizePath(query.get('path'))
  if (!isDirectory(path)) required(files[path])
  return fileInfo(path)
})
get('/bots/:bot/container/fs/read', ({ query }) => readFile(normalizePath(query.get('path'))))
get('/bots/:bot/container/fs/download', ({ query }) => new Response(readFile(normalizePath(query.get('path'))).content))
on('POST', '/bots/:bot/container/fs/write', async ({ json }) => {
  const { path, content = '' } = await json()
  const target = normalizePath(path)
  files[target] = String(content)
  return { ok: true, path: target, revision: revision(files[target]), size: encoder.encode(files[target]).length }
})
on('POST', '/bots/:bot/container/fs/mkdir', async ({ json }) => {
  directories.add(normalizePath((await json()).path))
  return { ok: true }
})
on('POST', '/bots/:bot/container/fs/delete', async ({ json }) => {
  removePath(normalizePath((await json()).path))
  return { ok: true }
})
on('POST', '/bots/:bot/container/fs/rename', async ({ json }) => {
  const { oldPath, newPath } = await json()
  renamePath(normalizePath(oldPath), normalizePath(newPath))
  return { ok: true }
})

// The stream itself comes from DemoPeerConnection in desktop.ts.
on('POST', '/bots/:bot/container/display/webrtc/offer', () => ({ type: 'answer', sdp: 'demo', session_id: 'demo-display' }))
on('DELETE', '/bots/:bot/container/display/sessions/:display', () => undefined)

for (const [path, value] of Object.entries(botFixtures)) get(`/bots/:bot${path}`, () => value)

// --- Transport -------------------------------------------------------------

const API_PREFIX = '/api'
const error = (status: number, code: string, message: string) => Response.json({ code, message, error: message }, { status })

async function respond(request: Request, path: string, query: URLSearchParams): Promise<Response> {
  const route = routes.find(({ method, pattern }) => method === request.method && pattern.test(path))
  if (!route) {
    if (request.method === 'GET') return error(501, 'demo_unsupported', `The demo does not implement GET ${path}`)
    // An action the visitor took. 403 is final, so the app does not offer to resume it.
    reportUnavailable()
    return error(403, 'demo_unsupported', `The demo does not run ${request.method} ${path}`)
  }
  try {
    const params = route.pattern.exec(path)!.slice(1).map(decodeURIComponent)
    const result = await route.handle({ params, query, signal: request.signal, json: async () => await request.json() })
    if (result instanceof Response) return result
    return result === undefined ? new Response(null, { status: 204 }) : Response.json(structuredClone(result))
  } catch (cause) {
    if (cause instanceof NotFound) return error(404, 'not_found', `Not found: ${path}`)
    throw cause
  }
}

export async function demoFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const base = globalThis.location?.href ?? 'http://demo.invalid/'
  const request = new Request(input instanceof Request ? input : new URL(input, base), init)
  const url = new URL(request.url)
  request.signal.throwIfAborted()
  if (url.protocol === 'blob:' || url.protocol === 'data:') return nativeFetch(request)
  if (url.origin !== new URL(base).origin) throw new TypeError(`The demo blocked a request to ${url.origin}`)
  if (url.pathname !== API_PREFIX && !url.pathname.startsWith(`${API_PREFIX}/`)) return nativeFetch(request)
  const path = url.pathname.slice(API_PREFIX.length) || '/'
  const response = await respond(request, path, url.searchParams)
  requests.push({ method: request.method, path, status: response.status })
  return response
}
