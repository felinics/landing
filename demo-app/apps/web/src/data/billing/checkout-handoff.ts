import type { Stripe } from '@stripe/stripe-js'
import { getBrowserHost, redirectWindowLocation } from '@/infra/browser-host'
import { getPublicOrigin } from '../transport/client'
import { safeHttpsUrl } from '../transport/platform'
import type { ClientCheckoutDescriptor } from './billing-models'
import { BILLING_CHECKOUT_RETURN_PATH } from './subscription-helpers'

export interface HostedCheckoutRedirectOptions {
  returnPath?: string
  locale?: string
  savePaymentMethod?: boolean
  isCancelled?: () => boolean
}

export function normalizeMountKind(descriptor: ClientCheckoutDescriptor | null | undefined): string {
  return (descriptor?.mount_kind ?? '').trim().toUpperCase()
}

export function isDesktopCheckoutRedirect(descriptor: ClientCheckoutDescriptor | null): descriptor is ClientCheckoutDescriptor {
  return normalizeMountKind(descriptor) === 'REDIRECT_URL' && getBrowserHost().kind === 'desktop'
}

/**
 * Single source of truth for full-page hosted redirect checkout descriptors
 * (`AIRWALLEX_HPP` / `REDIRECT_URL`) vs embedded interactive elements.
 */
export function isHostedRedirectDescriptor(
  descriptor: ClientCheckoutDescriptor | null | undefined,
): boolean {
  const kind = normalizeMountKind(descriptor)
  return kind === 'AIRWALLEX_HPP' || kind === 'REDIRECT_URL'
}

function normalizeHttpOrigin(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, '')
  if (!trimmed) return ''
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.origin
    }
    return ''
  } catch {
    return ''
  }
}

export function resolveCheckoutPathUrl(rawPath: string): string {
  const path = rawPath.startsWith('/') ? rawPath : `/${rawPath}`
  const origin = normalizeHttpOrigin(getPublicOrigin())
  if (!origin) return `https://localhost${path}`
  return `${origin}${path}`
}

export function normalizeAirwallexEnv(raw?: string): 'demo' | 'prod' {
  const env = (raw ?? '').trim().toLowerCase()
  if (env === 'demo' || env === 'sandbox' || env === 'dev' || env === 'staging') return 'demo'
  return 'prod'
}

export function normalizeAirwallexLocale(raw?: string): 'en' | 'zh' | 'ja' {
  if (raw === 'zh' || raw === 'ja') return raw
  return 'en'
}

export function buildAirwallexDropInOptions(
  descriptor: ClientCheckoutDescriptor,
  options: { savePaymentMethod?: boolean } = {},
) {
  const clientSecret = (descriptor.client_secret ?? '').trim()
  const currency = (descriptor.currency ?? 'USD').trim().toUpperCase() || 'USD'
  const intentId = (descriptor.intent_id ?? '').trim()
  const customerId = (descriptor.customer_id ?? '').trim()
  const isRecurringSetup = !intentId
  const shouldIncludeConsent =
    isRecurringSetup
    || Boolean(descriptor.consent_id)
    || (Boolean(options.savePaymentMethod) && Boolean(customerId))

  return {
    mode: (isRecurringSetup ? 'recurring' : 'payment') as 'recurring' | 'payment',
    client_secret: clientSecret,
    currency,
    ...(intentId ? { intent_id: intentId } : {}),
    ...(customerId ? { customer_id: customerId } : {}),
    ...(descriptor.country_code ? { country_code: descriptor.country_code } : {}),
    ...(shouldIncludeConsent
      ? {
          payment_consent: {
            next_triggered_by: 'merchant' as const,
            merchant_trigger_reason: 'scheduled' as const,
          },
        }
      : {}),
    autoCapture: true,
  }
}

const stripePromiseCache = new Map<string, Promise<Stripe | null>>()

/** Lazy-load and cache a Stripe.js instance keyed by publishable key. */
export async function loadStripeClient(publishableKey: string): Promise<Stripe | null> {
  const trimmed = publishableKey.trim()
  if (!trimmed) return null
  const existing = stripePromiseCache.get(trimmed)
  if (existing) return existing
  // The test-mode assistant floats over our own UI and is not for customers.
  const promise = import('@stripe/stripe-js').then(({ loadStripe }) =>
    loadStripe(trimmed, { developerTools: { assistant: { enabled: false } } }))
  stripePromiseCache.set(trimmed, promise)
  // Share the in-flight load, but let a later user action retry a failed SDK download.
  try {
    const client = await promise
    if (!client) stripePromiseCache.delete(trimmed)
    return client
  } catch (error) {
    stripePromiseCache.delete(trimmed)
    throw error
  }
}

/** Lazy-initialize Airwallex embedded payments SDK. */
export async function initAirwallexPayments(options: {
  env?: string
  locale?: string
}) {
  const sdk = await import('@airwallex/components-sdk')
  return sdk.init({
    env: normalizeAirwallexEnv(options.env),
    locale: normalizeAirwallexLocale(options.locale),
    enabledElements: ['payments'],
  })
}

/**
 * Validate and prepare an imperative redirect function for `REDIRECT_URL` or
 * `AIRWALLEX_HPP`. Returns `null` if cancelled while awaiting SDK init.
 */
export async function prepareHostedCheckoutRedirect(
  descriptor: ClientCheckoutDescriptor,
  options: HostedCheckoutRedirectOptions = {},
): Promise<(() => void | Promise<void>) | null> {
  const kind = normalizeMountKind(descriptor)
  const returnPath = options.returnPath || BILLING_CHECKOUT_RETURN_PATH

  if (kind === 'REDIRECT_URL') {
    const safe = safeHttpsUrl(descriptor.redirect_url)
    if (!safe) {
      throw new Error('UNSAFE_REDIRECT_URL')
    }
    return () => {
      const host = getBrowserHost()
      if (host.kind === 'desktop') {
        return host.openExternal(safe)
      }
      redirectWindowLocation(safe)
    }
  }

  if (kind === 'AIRWALLEX_HPP') {
    const clientSecret = (descriptor.client_secret ?? '').trim()
    const intentId = (descriptor.intent_id ?? '').trim()
    const customerId = (descriptor.customer_id ?? '').trim()
    const currency = (descriptor.currency ?? 'USD').trim().toUpperCase() || 'USD'
    const countryCode = (descriptor.country_code ?? 'US').trim().toUpperCase() || 'US'

    if (!clientSecret || (!intentId && !customerId)) {
      throw new Error('INVALID_AIRWALLEX_HPP_DESCRIPTOR')
    }

    const env = normalizeAirwallexEnv(descriptor.env)
    const hppEnv: 'sandbox' | 'prod' = env === 'demo' ? 'sandbox' : 'prod'
    const initResult = await initAirwallexPayments({
      env,
      locale: options.locale,
    })
    if (options.isCancelled?.()) return null

    const payments = initResult?.payments
    if (!payments?.redirectToCheckout) {
      throw new Error('AIRWALLEX_HPP_UNAVAILABLE')
    }

    const returnUrl = resolveCheckoutPathUrl(returnPath)
    const isRecurringSetup = !intentId
    const shouldSaveConsent =
      !isRecurringSetup
      && Boolean(customerId)
      && (Boolean(options.savePaymentMethod) || Boolean(descriptor.consent_id))

    return () => {
      if (isRecurringSetup) {
        payments.redirectToCheckout({
          env: hppEnv,
          mode: 'recurring',
          customer_id: customerId,
          client_secret: clientSecret,
          currency,
          country_code: countryCode,
          payment_consent: {
            next_triggered_by: 'merchant',
            merchant_trigger_reason: 'scheduled',
          },
          successUrl: returnUrl,
        })
        return
      }

      payments.redirectToCheckout({
        env: hppEnv,
        mode: 'payment',
        intent_id: intentId,
        client_secret: clientSecret,
        currency,
        country_code: countryCode,
        customer_id: customerId || undefined,
        submitType: shouldSaveConsent ? 'subscribe' : 'pay',
        ...(shouldSaveConsent
          ? {
              payment_consent: {
                next_triggered_by: 'merchant',
                merchant_trigger_reason: 'scheduled',
              },
            }
          : {}),
        successUrl: returnUrl,
      })
    }
  }

  throw new Error(`UNSUPPORTED_HOSTED_REDIRECT_KIND:${kind || 'EMPTY'}`)
}

/**
 * Imperatively validate and execute a full-page hosted redirect checkout
 * (`REDIRECT_URL` or `AIRWALLEX_HPP`).
 */
export async function performHostedCheckoutRedirect(
  descriptor: ClientCheckoutDescriptor,
  options: HostedCheckoutRedirectOptions = {},
): Promise<boolean> {
  const trigger = await prepareHostedCheckoutRedirect(descriptor, options)
  if (!trigger || options.isCancelled?.()) return false
  await trigger()
  return true
}
