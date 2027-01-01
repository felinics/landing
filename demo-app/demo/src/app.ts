import { mountDesktopWebApp } from '@memohai/web/desktop-entry'
import { toast } from 'sonner'
import { initialPath } from '../../mocks/data'
import { createDemoHost } from './host'
import { setNotify } from './runtime'
import './shell.css'

const desktop = window.matchMedia('(min-width: 768px)').matches
const container = document.getElementById('root')!

let notifiedAt = 0
setNotify((message) => {
  notifiedAt = Date.now()
  toast(message, { id: 'memoh-demo' })
})
// The app also reports the failed request behind a notice. One explanation is enough.
const showError = toast.error
toast.error = (...args) => (Date.now() - notifiedAt < 2000 ? '' : showError(...args))

const { router } = mountDesktopWebApp(container, { host: createDemoHost(desktop), initialPath })

// Account settings are an overlay on the URL hash, so every way of opening them ends here.
const opensSettings = (href: string) => /#\/?settings(?:[/?]|$)/.test(href)
for (const method of ['push', 'replace'] as const) {
  const navigate = router.history[method]
  router.history[method] = (href, state, options) => {
    if (opensSettings(href) && globalThis.__memohDemo?.blockSettings()) return
    navigate(href, state, options)
  }
}

if (desktop) {
  const lights = document.createElement('div')
  lights.className = 'demo-traffic-lights'
  lights.setAttribute('aria-hidden', 'true')
  lights.append(...['#ff5f57', '#febc2e', '#28c840'].map((color) => {
    const light = document.createElement('i')
    light.style.background = color
    return light
  }))
  document.body.append(lights)
}
