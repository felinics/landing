import { files } from './data'
import { demoText as t } from './locale'

const WIDTH = 1280
const HEIGHT = 800
const PANEL = 32
const FONT = 'system-ui, "PingFang SC", "Hiragino Sans", "Noto Sans CJK SC", sans-serif'

const copy = t({
  en: { title: 'Reading Tracker', heading: 'Your reading list', count: '2 items', columns: ['Title', 'Category', 'Status'] },
  zh: { title: '阅读清单', heading: '我的阅读清单', count: '2项', columns: ['标题', '分类', '状态'] },
  ja: { title: '読書トラッカー', heading: '読書リスト', count: '2 件', columns: ['タイトル', 'カテゴリー', '状態'] },
})

/** The Linux desktop every workspace has, with the app from the sample project open in it. */
function createDesktop() {
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH
  canvas.height = HEIGHT
  const ctx = canvas.getContext('2d')!
  let pointer = { x: 840, y: 420 }

  const box = (x: number, y: number, w: number, h: number, fill: string, radius: number | number[] = 0) => {
    ctx.fillStyle = fill
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, radius)
    ctx.fill()
  }
  const label = (value: string, x: number, y: number, fill: string, size = 15, weight = 400) => {
    ctx.fillStyle = fill
    ctx.font = `${weight} ${size}px ${FONT}`
    ctx.fillText(value, x, y)
  }

  function drawWindow() {
    const [x, y, w, h] = [150, 96, 980, 600]
    ctx.save()
    ctx.shadowColor = 'rgb(0 0 0 / 45%)'
    ctx.shadowBlur = 40
    ctx.shadowOffsetY = 16
    box(x, y, w, h, '#ffffff', 10)
    ctx.restore()
    box(x, y, w, 40, '#dfe1e5', [10, 10, 0, 0])
    box(x + 12, y + 8, 230, 32, '#ffffff', [8, 8, 0, 0])
    label(copy.title, x + 28, y + 29, '#3c4043', 13)
    label('−   □   ×', x + w - 86, y + 26, '#5f6368', 14)
    box(x, y + 40, w, 42, '#ffffff')
    label('←   →   ↻', x + 18, y + 67, '#5f6368', 16)
    box(x + 116, y + 47, w - 136, 28, '#f1f3f4', 14)
    label('localhost:5173', x + 134, y + 66, '#3c4043', 13)

    const left = x + 72
    label(copy.heading, left, y + 158, '#1a1a1a', 30, 650)
    label(copy.count, left, y + 188, '#6b7280', 15)
    const columns = [left + 22, left + 480, left + 680]
    box(left, y + 220, w - 144, 46, '#f6f5fb', [12, 12, 0, 0])
    copy.columns.forEach((name, i) => label(name, columns[i]!, y + 249, '#6b7280', 14, 550))
    const rows = files['/data/reading-list.csv']!.trim().split('\n').slice(1).map((row) => row.split(','))
    rows.forEach(([title, category, status], i) => {
      const top = y + 266 + i * 68
      ctx.fillStyle = '#eceaf4'
      ctx.fillRect(left, top, w - 144, 1)
      label(title!, columns[0]!, top + 41, '#1a1a1a', 17, 500)
      label(category!, columns[1]!, top + 41, '#4b5563', 15)
      ctx.font = `500 14px ${FONT}`
      box(columns[2]! - 12, top + 20, ctx.measureText(status!).width + 24, 30, i ? '#eef0f4' : '#ece5ff', 15)
      label(status!, columns[2]!, top + 40, i ? '#4b5563' : '#6d3fe0', 14, 500)
    })
  }

  function drawPointer() {
    ctx.save()
    ctx.translate(pointer.x, pointer.y)
    ctx.beginPath()
    for (const [x, y] of [[0, 0], [0, 19], [5, 15], [8, 22], [11, 21], [8, 14], [14, 14]] as const) ctx.lineTo(x, y)
    ctx.closePath()
    ctx.fillStyle = '#111111'
    ctx.strokeStyle = '#ffffff'
    ctx.lineWidth = 1.5
    ctx.fill()
    ctx.stroke()
    ctx.restore()
  }

  function draw() {
    const wallpaper = ctx.createLinearGradient(0, 0, WIDTH, HEIGHT)
    wallpaper.addColorStop(0, '#2b2350')
    wallpaper.addColorStop(0.55, '#4f3a93')
    wallpaper.addColorStop(1, '#8a6ad6')
    ctx.fillStyle = wallpaper
    ctx.fillRect(0, 0, WIDTH, HEIGHT)
    box(0, 0, WIDTH, PANEL, '#17171c')
    label('Applications', 16, 21, '#e5e5ea', 14)
    label('Chromium', 126, 21, '#a1a1aa', 14)
    label(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }), WIDTH - 58, 21, '#e5e5ea', 14)
    drawWindow()
    drawPointer()
  }

  draw()
  const timer = setInterval(draw, 1000)
  return {
    stream: canvas.captureStream(20),
    movePointer(x: number, y: number) {
      pointer = { x, y }
      draw()
    },
    stop() { clearInterval(timer) },
  }
}

class DemoInputChannel extends EventTarget {
  readonly label = 'display-input'
  readyState: RTCDataChannelState = 'connecting'
  bufferedAmount = 0
  bufferedAmountLowThreshold = 0
  onopen: (() => void) | null = null
  onmessage: ((event: MessageEvent) => void) | null = null
  onclose: (() => void) | null = null
  onPointer: ((x: number, y: number) => void) | null = null

  open() {
    this.readyState = 'open'
    this.onopen?.()
    this.dispatchEvent(new Event('open'))
  }

  send(data: unknown) {
    if (typeof data !== 'string') return
    const message = JSON.parse(data) as { type?: string; x?: number; y?: number }
    if (message.type === 'pointer') this.onPointer?.(message.x ?? 0, message.y ?? 0)
  }

  close() {
    if (this.readyState === 'closed') return
    this.readyState = 'closed'
    this.onclose?.()
    this.dispatchEvent(new Event('close'))
  }
}

/** Stands in for the WebRTC connection that streams a workspace desktop. */
export class DemoPeerConnection extends EventTarget {
  connectionState: RTCPeerConnectionState = 'new'
  readonly iceGatheringState = 'complete'
  readonly iceConnectionState = 'connected'
  localDescription: RTCSessionDescriptionInit | null = null
  ontrack: ((event: RTCTrackEvent) => void) | null = null
  onconnectionstatechange: (() => void) | null = null
  private channel: DemoInputChannel | null = null
  private desktop: ReturnType<typeof createDesktop> | null = null

  createDataChannel() {
    this.channel = new DemoInputChannel()
    return this.channel
  }

  addTransceiver() {}
  async createOffer() { return { type: 'offer', sdp: 'demo' } }
  async setLocalDescription(description: RTCSessionDescriptionInit) { this.localDescription = description }
  async getStats() { return new Map() }

  async setRemoteDescription() {
    if (this.connectionState === 'closed') return
    const desktop = createDesktop()
    this.desktop = desktop
    this.connectionState = 'connected'
    if (this.channel) {
      this.channel.onPointer = desktop.movePointer
      this.channel.open()
    }
    this.ontrack?.({ track: desktop.stream.getVideoTracks()[0]!, streams: [desktop.stream] } as unknown as RTCTrackEvent)
    this.onconnectionstatechange?.()
  }

  close() {
    this.connectionState = 'closed'
    this.desktop?.stop()
    this.desktop?.stream.getTracks().forEach((track) => track.stop())
    this.channel?.close()
  }
}
