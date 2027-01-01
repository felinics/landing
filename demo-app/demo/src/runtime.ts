import { demoText } from '../../mocks/locale'
import { onUnavailable, requests, type DemoRequest } from '../../mocks/http'

export interface DemoRuntime {
  /** True when the message must not leave the composer. The caller keeps its draft. */
  blockSend(text: string): boolean
  /** True when a settings screen must not open. Settings edit an account the demo does not have. */
  blockSettings(): boolean
  /** Every API call this page made, for automated checks. */
  readonly requests: readonly DemoRequest[]
}

type Notify = (message: string) => void

let notify: Notify = () => {}

export function setNotify(next: Notify) {
  notify = next
}

const sendUnavailable = demoText({
  en: 'This is an interactive preview, so messages aren’t sent.',
  zh: '这是交互预览，不会真正发送消息。',
  ja: 'これはインタラクティブなプレビューです。メッセージは送信されません。',
})

const actionUnavailable = demoText({
  en: 'Not available in this preview.',
  zh: '预览中暂不支持此操作。',
  ja: 'このプレビューでは利用できません。',
})


export function installRuntime() {
  onUnavailable(() => notify(actionUnavailable))
  globalThis.__memohDemo = {
    blockSend(text) {
      if (text.trim()) notify(sendUnavailable)
      return true
    },
    blockSettings() {
      notify(actionUnavailable)
      return true
    },
    requests,
  }
}
