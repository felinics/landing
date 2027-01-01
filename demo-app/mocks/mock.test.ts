import assert from 'node:assert/strict'
import { test } from 'node:test'
import { conversation } from './conversations'
import { bots, mainSessionIds, sessions, workdirsFor } from './data'
import { demoFetch, onUnavailable, requests } from './http'
import { DemoSocket } from './socket'

const api = (path: string, init?: RequestInit) => demoFetch(`http://demo.invalid/api${path}`, init)
const json = async (path: string) => (await api(path)).json()
const send = (method: string, body?: unknown): RequestInit => ({
  method, ...(body ? { body: JSON.stringify(body), headers: { 'content-type': 'application/json' } } : {}),
})
const nextMessage = (socket: DemoSocket) => new Promise<string | ArrayBuffer>((resolve) => {
  socket.onmessage = ({ data }) => resolve(data)
})
const opened = (socket: DemoSocket) => new Promise<void>((resolve) => { socket.onopen = () => resolve() })

test('every session belongs to a bot and has a conversation with a user and an assistant', () => {
  for (const session of sessions) {
    assert.ok(bots.some(({ id }) => id === session.bot_id), session.id)
    assert.deepEqual(conversation(session.id).map(({ role }) => role), ['user', 'assistant'], session.id)
    if (session.workdir_id) assert.ok(workdirsFor(session.bot_id).some(({ id }) => id === session.workdir_id), session.id)
  }
  for (const bot of bots) assert.equal(sessions.find(({ id }) => id === mainSessionIds[bot.id])?.bot_id, bot.id)
})

test('generated interfaces are valid patches whose elements all exist', () => {
  const specs = sessions.flatMap(({ id }) => conversation(id)).flatMap(({ messages = [] }) => messages)
    .flatMap(({ content }) => [...String(content ?? '').matchAll(/```spec\n([\s\S]+?)\n```/g)].map(([, body]) => body!))
  assert.ok(specs.length >= 2)
  for (const body of specs) {
    const patches = body.split('\n').map((line) => JSON.parse(line) as { path: string; value: any })
    const elements = new Map(patches.filter(({ path }) => path.startsWith('/elements/')).map(({ path, value }) => [path.slice(10), value]))
    assert.ok(elements.has(patches.find(({ path }) => path === '/root')!.value))
    for (const { children } of elements.values()) for (const child of children) assert.ok(elements.has(child), child)
  }
})

test('bots only list their own sessions', async () => {
  const { items, main_session_id } = await json('/bots/bot-developer/sessions?limit=100')
  assert.ok(items.length > 1)
  assert.ok(items.every(({ bot_id }: { bot_id: string }) => bot_id === 'bot-developer'))
  assert.equal(main_session_id, 'session-tracker')
  assert.equal((await api('/bots/bot-nobody/sessions')).status, 404)
})

test('reading a session clears its unread mark', async () => {
  assert.equal((await json('/users/me/unread')).items.length, 1)
  await api('/users/me/read-state', send('PUT', { items: [{ session_id: 'session-brief', unread: false }] }))
  assert.equal((await json('/users/me/unread')).items.length, 0)
})

test('file changes last for the visit', async () => {
  const fs = '/bots/bot-memoh/container/fs'
  await api(`${fs}/mkdir`, send('POST', { path: '/data/drafts' }))
  await api(`${fs}/write`, send('POST', { path: '/data/drafts/idea.md', content: 'hello' }))
  await api(`${fs}/rename`, send('POST', { oldPath: '/data/drafts', newPath: '/data/ideas' }))
  assert.equal((await json(`${fs}/read?path=/data/ideas/idea.md`)).content, 'hello')
  assert.equal((await api(`${fs}/list?path=/data/drafts`)).status, 404)
  await api(`${fs}/delete`, send('POST', { path: '/data/ideas', recursive: true }))
  assert.equal((await api(`${fs}/read?path=/data/ideas/idea.md`)).status, 404)
})

test('unknown calls fail locally and only actions raise a notice', async () => {
  let notices = 0
  onUnavailable(() => { notices += 1 })
  assert.equal((await api('/not/a/route')).status, 501)
  assert.equal(notices, 0)
  assert.equal((await api('/bots', send('POST', { name: 'new' }))).status, 403)
  assert.equal(notices, 1)
  assert.deepEqual(requests.at(-1), { method: 'POST', path: '/bots', status: 403 })
})

test('requests to other origins are refused', async () => {
  await assert.rejects(demoFetch('https://example.com/data.json'), /blocked/)
})

test('the chat channel answers a subscription made while opening', async () => {
  const socket = new DemoSocket('ws://demo.invalid/api/bots/bot-memoh/web/ws')
  const reply = nextMessage(socket)
  socket.onopen = () => socket.send(JSON.stringify({ type: 'runtime_subscribe', session_id: 'session-week' }))
  const message = JSON.parse(String(await reply))
  assert.equal(message.type, 'runtime_snapshot')
  assert.equal(message.snapshot.session_id, 'session-week')
  assert.equal(message.snapshot.current_run_view, undefined)
})

test('the chat channel turns down every run', async () => {
  const socket = new DemoSocket('ws://demo.invalid/api/bots/bot-memoh/web/ws')
  await opened(socket)
  const reply = nextMessage(socket)
  socket.send(JSON.stringify({ type: 'retry_message', session_id: 'session-week', turn_id: 't', invocation_id: 'run-1' }))
  const message = JSON.parse(String(await reply))
  assert.equal(message.type, 'run_rejected')
  assert.equal(message.invocation_id, 'run-1')
})

test('the terminal runs commands against the demo files', async () => {
  const socket = new DemoSocket('ws://demo.invalid/api/bots/bot-memoh/container/terminal/ws')
  let output = ''
  socket.onmessage = ({ data }) => { output += new TextDecoder().decode(data) }
  await opened(socket)
  socket.send(new TextEncoder().encode('cd reading-tracker\rls\rcat ../README.md\rconstructor\r'))
  await new Promise((resolve) => setTimeout(resolve, 50))
  assert.match(output, /src/)
  assert.match(output, /My workspace/)
  assert.match(output, /constructor: command not found/)
})

test('unknown sockets close without opening', async () => {
  const socket = new DemoSocket('ws://demo.invalid/api/elsewhere')
  socket.onopen = () => assert.fail('opened')
  await new Promise<void>((resolve) => { socket.onclose = () => resolve() })
  assert.equal(socket.readyState, DemoSocket.CLOSED)
})
