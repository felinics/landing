import {
  isPlatformApiErrorReason,
  shouldPreserveIdempotencyKeyOnError,
  type StorefrontCard,
  type StorefrontResponse,
  type Subscription,
} from '@/data'
import type { Messages } from '@/infra/i18n'
import { formatLocalizedApiError } from '@/shared/feedback/toast-error'
import { formatDate } from '@/shared/format'

const PAST_DUE_GRACE_PERIOD_MS = 72 * 60 * 60 * 1000

export function pastDueDescription(subscription: Subscription, locale: string, m: Messages) {
  const date = resolvePastDueGraceDeadlineText(subscription, locale)
  return date ? m.billing_pastDue_descriptionWithDeadline({ date }) : m.billing_pastDue_description()
}

export function resolvePastDueGraceDeadlineText(
  subscription: Subscription | null | undefined,
  locale: string,
): string {
  const since = subscription?.past_due_since
  if (!since) return ''
  const parsed = Date.parse(since)
  if (Number.isNaN(parsed)) return ''
  return formatDate(new Date(parsed + PAST_DUE_GRACE_PERIOD_MS).toISOString(), { locale })
}

export function shouldPreservePaymentAttempt(error: unknown): boolean {
  return shouldPreserveIdempotencyKeyOnError(error)
    || isPlatformApiErrorReason(error, 'PAYMENT_IN_PROGRESS_PLEASE_WAIT')
}

export function randomBillingUUID(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  const bytes = new Uint8Array(16)
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes)
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256)
    }
  }
  bytes[6] = (bytes[6]! & 0x0f) | 0x40
  bytes[8] = (bytes[8]! & 0x3f) | 0x80
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

export function resolveBillingErrorMessage(
  error: unknown,
  fallback: string,
  m?: Messages,
): string {
  const view = formatLocalizedApiError(error, fallback, { m })
  return view.message || fallback
}

const UPGRADE_CODES: Readonly<Record<string, readonly string[]>> = {
  free: ['go-monthly', 'go'],
  go: ['pro-monthly', 'pro'],
  'go-monthly': ['pro-monthly', 'pro'],
}

export function menuUpgradeTarget(storefront: StorefrontResponse | undefined): StorefrontCard | undefined {
  const cards = storefront?.cards ?? []
  const current = storefront?.current_listing_id
    ? cards.find((card) => card.listing_id === storefront.current_listing_id)
    : cards.find((card) => card.state === 'STOREFRONT_CARD_STATE_CURRENT')
  if (!current?.code || current.state !== 'STOREFRONT_CARD_STATE_CURRENT') return undefined
  if (!Object.hasOwn(UPGRADE_CODES, current.code)) return undefined
  const targets = UPGRADE_CODES[current.code]
  if (!targets) return undefined
  for (const code of targets) {
    const target = cards.find((card) => card.code === code)
    if (
      target?.name
      && target.state === 'STOREFRONT_CARD_STATE_AVAILABLE'
      && target.eligibility?.eligible !== false
    ) {
      return target
    }
  }
  return undefined
}

export function requestedPlanCard(
  cards: readonly StorefrontCard[],
  plan: string,
): StorefrontCard | undefined {
  if (!plan) return undefined
  return cards.find((card) => card.code === plan)
}
