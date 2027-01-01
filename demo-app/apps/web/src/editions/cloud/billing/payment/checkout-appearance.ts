import type { Appearance, StripeElementLocale } from '@stripe/stripe-js'

type Rgba = readonly [number, number, number, number]

/**
 * Payment providers render in their own iframes and cannot read our CSS
 * variables, so theme tokens are resolved here into plain colours they parse.
 */
function createTokenReader(host: HTMLElement) {
  const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
  const probe = document.createElement('span')
  probe.style.display = 'none'
  host.appendChild(probe)

  // Painting through a canvas pixel resolves any CSS colour, including the
  // color() values that color-mix() tokens compute to, into sRGB bytes.
  function paint(...colors: string[]): Rgba {
    if (!ctx) return [0, 0, 0, 0]
    ctx.clearRect(0, 0, 1, 1)
    for (const color of colors) {
      ctx.fillStyle = color
      ctx.fillRect(0, 0, 1, 1)
    }
    const [r = 0, g = 0, b = 0, a = 0] = ctx.getImageData(0, 0, 1, 1).data
    return [r, g, b, a / 255]
  }

  // The nearest painted ancestor is what a translucent token sits on.
  let base = 'rgb(255, 255, 255)'
  for (let node: HTMLElement | null = host; node; node = node.parentElement) {
    const color = getComputedStyle(node).backgroundColor
    if (paint(color)[3] === 1) {
      base = color
      break
    }
  }

  return {
    base: toCss(paint(base)),
    read(name: string): string {
      probe.style.color = `var(${name})`
      return toCss(paint(base, getComputedStyle(probe).color))
    },
    dispose() {
      probe.remove()
    },
  }
}

function toCss([r, g, b]: Rgba): string {
  return `rgb(${r}, ${g}, ${b})`
}

/** Matches the Payment Element to the dialog it is mounted in. */
export function stripeAppearance(host: HTMLElement, isDark: boolean): Appearance {
  const tokens = createTokenReader(host)
  const control = tokens.read('--control')
  const controlBorder = tokens.read('--control-border')
  const accent = tokens.read('--accent')
  const appearance: Appearance = {
    theme: isDark ? 'night' : 'stripe',
    variables: {
      colorPrimary: accent,
      colorBackground: tokens.base,
      colorText: tokens.read('--ink'),
      colorTextSecondary: tokens.read('--ink-2'),
      colorTextPlaceholder: tokens.read('--ink-3'),
      colorDanger: tokens.read('--danger'),
      fontFamily: getComputedStyle(host).fontFamily,
      fontSizeBase: '14px',
      borderRadius: '10px',
    },
    rules: {
      '.AccordionItem': {
        backgroundColor: tokens.read('--inset'),
        border: `1px solid ${tokens.read('--line')}`,
        boxShadow: 'none',
      },
      '.Input': { backgroundColor: control, border: `1px solid ${controlBorder}`, boxShadow: 'none' },
      '.Input:focus': { border: `1px solid ${accent}`, boxShadow: 'none' },
      '.Tab': { backgroundColor: control, border: `1px solid ${controlBorder}`, boxShadow: 'none' },
      '.Tab--selected': { border: `1px solid ${accent}`, boxShadow: 'none' },
    },
  }
  tokens.dispose()
  return appearance
}

export function stripeLocale(locale: string): StripeElementLocale {
  return locale === 'zh' || locale === 'ja' ? locale : 'en'
}
