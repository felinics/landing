import { DemoPeerConnection } from '../../mocks/desktop'
import { demoFetch } from '../../mocks/http'
import { demoLocale } from '../../mocks/locale'
import { DemoSocket } from '../../mocks/socket'

/** The iframe shares an origin with the landing page; it must not share its state. */
class MemoryStorage implements Storage {
  private readonly values = new Map<string, string>()
  get length() { return this.values.size }
  clear() { this.values.clear() }
  getItem(key: string) { return this.values.get(String(key)) ?? null }
  key(index: number) { return [...this.values.keys()][index] ?? null }
  removeItem(key: string) { this.values.delete(String(key)) }
  setItem(key: string, value: string) { this.values.set(String(key), String(value)) }
}

/** Uploads use XHR for progress events. They end locally, as a network failure would. */
class OfflineXMLHttpRequest extends EventTarget {
  readonly upload = new EventTarget()
  readyState = 0
  status = 0
  responseText = ''
  response = null
  onerror: (() => void) | null = null
  open() {}
  setRequestHeader() {}
  getResponseHeader() { return null }
  getAllResponseHeaders() { return '' }
  abort() {}
  send() {
    queueMicrotask(() => {
      this.onerror?.()
      this.dispatchEvent(new Event('error'))
    })
  }
}

/** The app focuses its composer on load; visitors keep the keyboard until they enter the demo. */
function keepHostFocus() {
  const focus = HTMLElement.prototype.focus
  HTMLElement.prototype.focus = function (options) {
    if (window.parent === window || document.hasFocus()) focus.call(this, options)
  }
}

export function isolateBrowser() {
  keepHostFocus()
  Object.defineProperty(window, 'localStorage', { value: new MemoryStorage() })
  Object.defineProperty(window, 'sessionStorage', { value: new MemoryStorage() })
  localStorage.setItem('theme', 'dark')
  localStorage.setItem('language', demoLocale)

  window.fetch = demoFetch
  window.WebSocket = DemoSocket as unknown as typeof WebSocket
  window.XMLHttpRequest = OfflineXMLHttpRequest as unknown as typeof XMLHttpRequest
  window.RTCPeerConnection = DemoPeerConnection as unknown as typeof RTCPeerConnection
  // Two open demos must not coordinate; the app falls back to a per-tab stream.
  Object.defineProperty(window, 'BroadcastChannel', { value: undefined, configurable: true })
}
