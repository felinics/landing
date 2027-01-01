import { botIds, now } from './data'
import { runTerminal } from './terminal'

/** What a handler can do with its connection. */
export interface Connection {
  send(data: string | ArrayBuffer): void
}
type Receive = (data: string | ArrayBuffer | ArrayBufferView) => void

/**
 * Chat channel. A subscription must be answered with a snapshot before the app shows a
 * transcript. The app is stopped before it starts a run, so refusing one is a safeguard.
 */
function runChat({ send }: Connection, botId: string): Receive {
  let seq = 0
  return (data) => {
    if (typeof data !== 'string') return
    const message = JSON.parse(data) as { type?: string; session_id?: string; invocation_id?: string }
    if (message.invocation_id) {
      const { session_id = '', invocation_id } = message
      send(JSON.stringify({ type: 'run_rejected', session_id, invocation_id, code: 'demo_unsupported', message: 'This preview does not run agents.' }))
      return
    }
    if (message.type !== 'runtime_subscribe' || !message.session_id) return
    seq += 1
    const position = { session_id: message.session_id, epoch: 'demo', seq }
    send(JSON.stringify({ type: 'runtime_snapshot', ...position, snapshot: { bot_id: botId, ...position, updated_at: now } }))
  }
}

const channels: [RegExp, (connection: Connection, botId: string) => Receive][] = [
  [/^\/api\/bots\/([^/]+)\/web\/ws$/, runChat],
  [/^\/api\/bots\/([^/]+)\/container\/terminal\/ws$/, runTerminal],
]

/** Stands in for WebSocket. Unknown addresses fail the way an unreachable server does. */
export class DemoSocket extends EventTarget {
  static readonly CONNECTING = 0
  static readonly OPEN = 1
  static readonly CLOSING = 2
  static readonly CLOSED = 3
  readonly CONNECTING = 0
  readonly OPEN = 1
  readonly CLOSING = 2
  readonly CLOSED = 3
  readonly url: string
  readonly protocol = ''
  readonly extensions = ''
  readonly bufferedAmount = 0
  binaryType = 'blob'
  readyState: number = DemoSocket.CONNECTING
  onopen: ((event: Event) => void) | null = null
  onmessage: ((event: MessageEvent) => void) | null = null
  onclose: ((event: Event) => void) | null = null
  onerror: ((event: Event) => void) | null = null
  private receive: Receive = () => {}

  constructor(url: string | URL) {
    super()
    this.url = String(url)
    const { pathname } = new URL(this.url, 'ws://demo.invalid')
    const channel = channels.find(([pattern]) => pattern.test(pathname))
    const botId = channel?.[0].exec(pathname)?.[1]
    setTimeout(() => {
      if (this.readyState !== DemoSocket.CONNECTING) return
      if (!channel || !botId || !botIds.has(botId)) {
        this.emit('error', new Event('error'))
        this.finish(1006)
        return
      }
      this.readyState = DemoSocket.OPEN
      // Clients subscribe from inside their open handler, so listen first.
      this.receive = channel[1]({ send: (data) => this.deliver(data) }, botId)
      this.emit('open', new Event('open'))
    })
  }

  send(data: string | ArrayBuffer | ArrayBufferView) {
    if (this.readyState === DemoSocket.OPEN) this.receive(data)
  }

  close(code = 1000) {
    if (this.readyState >= DemoSocket.CLOSING) return
    this.readyState = DemoSocket.CLOSING
    setTimeout(() => this.finish(code))
  }

  private deliver(data: string | ArrayBuffer) {
    setTimeout(() => {
      if (this.readyState === DemoSocket.OPEN) this.emit('message', new MessageEvent('message', { data }))
    })
  }

  private finish(code: number) {
    this.readyState = DemoSocket.CLOSED
    this.emit('close', Object.assign(new Event('close'), { code, reason: '', wasClean: code === 1000 }))
  }

  private emit(type: 'open' | 'message' | 'close' | 'error', event: Event) {
    this[`on${type}`]?.(event as MessageEvent)
    this.dispatchEvent(event)
  }
}
