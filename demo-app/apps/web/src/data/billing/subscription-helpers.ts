import {
  isDefaultPlanSubscription,
  isSubscriptionPausedAtPeriodEnd,
  pickPrimarySubscription,
  planNameOf,
} from './billing-formatters'
import type {
  ConfirmPaymentMethodSetupResult,
  Invoice,
  SetupConfirmationOutcome,
  StorefrontCard,
  Subscription,
} from './billing-models'
import type { TeamSummary } from '../account/teams.queries'
import { billingPeriodName, type BillingPeriodTranslate } from './billing-period'

export const BILLING_PAGE_PATH = '/#settings/billing'
export const BILLING_CHECKOUT_RETURN_PATH = '/settings/billing/return'

function formatLocalDate(value: string | null | undefined): string {
  if (!value) return ''
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime()) || parsed.getUTCFullYear() <= 1) return ''
  return parsed.toLocaleDateString()
}

// Older provider redirects may omit the team. With multiple memberships, only
// a local record matching the exact intent or mandate can disambiguate them.
export function resolveBillingReturnTeam(
  query: URLSearchParams | Record<string, unknown> | string,
  teams: readonly TeamSummary[],
  boundTeamId?: string | null,
): TeamSummary | undefined {
  if (boundTeamId === null) return undefined
  const source = typeof query === 'string' ? new URLSearchParams(query) : query
  const values = (key: string) => source instanceof URLSearchParams
    ? source.getAll(key)
    : source[key] === undefined ? [] : [source[key]].flat()
  // TanStack may serialize repeated query parameters as one JSON array.
  // Order identifiers, team and setup instructions must all be scalar.
  for (const key of [
    'team_id', 'intent_id', 'setup_mandate_id', 'invoice_id', 'subscription_invoice_id',
    'flow', 'set_as_default', 'retry_open_invoice',
    'checkout', 'status', 'type', 'redirect_status', 'canceled', 'cancelled',
  ]) {
    const items = values(key)
    if (items.some((item) => item !== items[0]
      || (typeof item === 'string' && /^[\[{]/.test(item.trim())))) return undefined
  }
  const [invoice] = values('invoice_id')
  const [subscriptionInvoice] = values('subscription_invoice_id')
  if (invoice && subscriptionInvoice && invoice !== subscriptionInvoice) return undefined
  // A card setup and a payment are separate callbacks. A matching setup ID
  // must not let an unrelated payment or invoice select the action or team.
  if (values('setup_mandate_id')[0] && (invoice || subscriptionInvoice || values('intent_id')[0])) return undefined
  const [explicit] = values('team_id')
  if (explicit !== undefined && (typeof explicit !== 'string' || !explicit.trim())) return undefined
  const requested = typeof explicit === 'string' ? explicit.trim() : ''
  if (boundTeamId && requested && requested !== boundTeamId) return undefined
  const id = requested || boundTeamId || (teams.length === 1 ? teams[0]?.team_id : '')
  return id ? teams.find((team) => team.team_id === id) : undefined
}

export function buildBillingCheckoutReturnPath(params: {
  teamId: string
  intentId?: string
  subscriptionInvoiceId?: string
  flow?: 'topup' | 'subscription' | 'change-plan' | 'past-due'
}): string {
  const search = new URLSearchParams({ team_id: params.teamId })
  if (params.intentId) search.set('intent_id', params.intentId)
  if (params.subscriptionInvoiceId) search.set('subscription_invoice_id', params.subscriptionInvoiceId)
  if (params.flow) search.set('flow', params.flow)
  return `${BILLING_CHECKOUT_RETURN_PATH}?${search.toString()}`
}

// A rolling deployment can send the payer back to 1.0. Its billing page
// treats retry_open_invoice=1 as permission to charge the current invoice.
// Only pass the flow. The one-shot quote stays with the originating tab.
export function buildPaymentMethodSetupBaseReturnPath(
  params: {
    teamId: string
    setAsDefault?: boolean
    flow?: 'setup' | 'subscription' | 'past-due'
  },
): string {
  const search = new URLSearchParams({ team_id: params.teamId })
  if (params.setAsDefault === false) search.set('set_as_default', '0')
  if (params.flow && params.flow !== 'setup') search.set('flow', params.flow)
  return `${BILLING_CHECKOUT_RETURN_PATH}?${search.toString()}`
}

export function buildPaymentMethodSetupReturnPath(params: {
  teamId: string
  mandateId: string
  setAsDefault?: boolean
  flow?: 'setup' | 'subscription' | 'past-due'
}): string {
  const search = new URLSearchParams({ team_id: params.teamId, setup_mandate_id: params.mandateId })
  if (params.setAsDefault === false) search.set('set_as_default', '0')
  if (params.flow && params.flow !== 'setup') search.set('flow', params.flow)
  return `${BILLING_CHECKOUT_RETURN_PATH}?${search.toString()}`
}

export interface ParsedPaymentMethodSetupReturnQuery {
  mandateId: string
  setAsDefault: boolean
  retryOpenInvoice: boolean
  flow: string
}

function firstQueryValue(val: unknown): string {
  const item = Array.isArray(val) ? val[0] : val
  return typeof item === 'string' ? item.trim() : ''
}

export function parsePaymentMethodSetupReturnQuery(
  query: Record<string, unknown>,
): ParsedPaymentMethodSetupReturnQuery | null {
  const mandateId = firstQueryValue(query.setup_mandate_id)
  if (!mandateId) return null
  return {
    mandateId,
    setAsDefault: firstQueryValue(query.set_as_default) !== '0',
    retryOpenInvoice: firstQueryValue(query.retry_open_invoice) === '1',
    flow: firstQueryValue(query.flow) || 'setup',
  }
}

export function hasNegativeCheckoutReturnHint(query: Record<string, unknown>): boolean {
  const checkout = firstQueryValue(query.checkout).toLowerCase()
  const status = firstQueryValue(query.status).toLowerCase()
  if ([checkout, status].some((value) => ['cancel', 'canceled', 'cancelled', 'failed'].includes(value))) return true

  for (const flag of [query.canceled, query.cancelled]) {
    const canceled = firstQueryValue(flag).toLowerCase()
    if (canceled === '1' || canceled === 'true') return true
  }

  const type = firstQueryValue(query.type).toUpperCase()
  if (type === 'CANCEL_URL' || type === 'FAIL_URL') return true

  const redirectStatus = firstQueryValue(query.redirect_status).toLowerCase()
  if (
    redirectStatus === 'failed'
    || redirectStatus === 'canceled'
    || redirectStatus === 'cancelled'
  ) {
    return true
  }

  return false
}

export function hasPositiveCheckoutReturnHint(query: Record<string, unknown>): boolean {
  if (hasNegativeCheckoutReturnHint(query)) return false

  if (firstQueryValue(query.redirect_status).toLowerCase() === 'succeeded') {
    return true
  }

  const awxType = firstQueryValue(query.type).toUpperCase()
  const awxStatus = firstQueryValue(query.status).toUpperCase()
  if (
    awxType === 'SUCCESS_URL'
    || awxStatus === 'SUCCESS'
    || Boolean(firstQueryValue(query.payment_intent_id))
  ) {
    return true
  }

  return false
}

export function classifyConfirmPaymentMethodSetup(
  res: ConfirmPaymentMethodSetupResult,
  retryOpenInvoice = false,
): SetupConfirmationOutcome {
  if (
    res.mandate_status === 'PAYMENT_MANDATE_STATUS_REVOKED'
    || res.mandate_status === 'PAYMENT_MANDATE_STATUS_EXPIRED'
  ) {
    return { kind: 'mandate-failed' }
  }
  if (res.mandate_status !== 'PAYMENT_MANDATE_STATUS_ACTIVE') {
    return { kind: 'mandate-incomplete' }
  }
  if (res.open_invoice_retried || Boolean(res.retry_intent)) {
    if (res.retry_intent && !res.verifiedRetry) return { kind: 'saved-retry-unverified' }
    const retryStatus = res.retry_intent?.status
    if (retryStatus === 'PAYMENT_INTENT_STATUS_SUCCEEDED') {
      return { kind: 'saved-and-paid' }
    }
    if (retryStatus === 'PAYMENT_INTENT_STATUS_REQUIRES_ACTION') {
      return { kind: 'saved-retry-action' }
    }
    if (
      retryStatus === 'PAYMENT_INTENT_STATUS_FAILED'
      || retryStatus === 'PAYMENT_INTENT_STATUS_CANCELLED'
    ) {
      return { kind: 'saved-retry-failed', failureCode: res.retry_intent?.failure_code }
    }
    return { kind: 'saved-retry-processing' }
  }
  return retryOpenInvoice ? { kind: 'saved-retry-skipped' } : { kind: 'saved' }
}

const NON_TERMINAL_RECURRING_STATUSES = new Set<string>([
  'SUBSCRIPTION_STATUS_ACTIVE',
  'SUBSCRIPTION_STATUS_PAST_DUE',
  'SUBSCRIPTION_STATUS_SUSPENDED',
  'SUBSCRIPTION_STATUS_PROVISIONING',
])

function isRecurringSubscription(subscription: Subscription | null | undefined): boolean {
  return (
    subscription?.driver === 'SUBSCRIPTION_DRIVER_PLATFORM_BILLING'
    || subscription?.driver === 'SUBSCRIPTION_DRIVER_STRIPE'
  )
}

export function blocksNewCheckout(subscriptions: readonly Subscription[]): boolean {
  return subscriptions.some(
    (sub) => isRecurringSubscription(sub) && NON_TERMINAL_RECURRING_STATUSES.has(sub.status ?? ''),
  )
}

export function canChangePlan(subscription: Subscription | null | undefined): boolean {
  if (!isRecurringSubscription(subscription)) return false
  if (subscription?.status !== 'SUBSCRIPTION_STATUS_ACTIVE') return false
  if (subscription.active_upgrade_invoice_id?.trim()) return false
  if (subscription.active_renewal_invoice_id?.trim()) return false
  return true
}

export function isSettledPlatformSubscription(
  subscriptions: readonly Subscription[],
  target: {
    subscriptionId?: string
    subscriptionInvoiceId?: string
    expectedPlanId?: string
    expectedBillingInterval?: string
    expectedPlanName?: string
  } = {},
): boolean {
  return subscriptions.some((sub) => {
    if (target.subscriptionId && sub.subscription_id !== target.subscriptionId) return false
    if (sub.driver !== 'SUBSCRIPTION_DRIVER_PLATFORM_BILLING') return false
    if (sub.status !== 'SUBSCRIPTION_STATUS_ACTIVE') return false
    if (sub.active_upgrade_invoice_id?.trim()) return false
    if (sub.active_renewal_invoice_id?.trim()) return false
    if (
      target.subscriptionInvoiceId
      && sub.active_upgrade_invoice_id === target.subscriptionInvoiceId
    ) {
      return false
    }

    const activeItems = (sub.items ?? []).filter(
      (item) => item.status === 'SUBSCRIPTION_ITEM_STATUS_ACTIVE',
    )
    if (activeItems.length === 0) return false

    if (target.expectedPlanId) {
      const matchingItems = activeItems.filter(
        (item) =>
          item.plan_id === target.expectedPlanId || item.plan?.plan_id === target.expectedPlanId,
      )
      if (matchingItems.length === 0) return false
      if (target.expectedBillingInterval) {
        const matchesInterval = matchingItems.some(
          (item) =>
            !item.price?.billing_interval_iso8601
            || item.price.billing_interval_iso8601 === target.expectedBillingInterval,
        )
        if (!matchesInterval) return false
      }
    }
    if (target.expectedPlanName) {
      const currentName = planNameOf(sub).trim().toLowerCase()
      if (!currentName || currentName !== target.expectedPlanName.trim().toLowerCase()) {
        return false
      }
    }
    return true
  })
}

export function isSettledPastDueSubscription(
  subscriptions: readonly Subscription[],
  renewalInvoiceId?: string,
  subscriptionId?: string,
): boolean {
  return subscriptions.some((sub) => {
    if (subscriptionId) {
      if (sub.subscription_id !== subscriptionId) return false
    } else if (sub.driver !== 'SUBSCRIPTION_DRIVER_PLATFORM_BILLING') {
      return false
    }
    if (sub.status !== 'SUBSCRIPTION_STATUS_ACTIVE') return false
    if (sub.active_renewal_invoice_id?.trim()) return false
    if (renewalInvoiceId && sub.active_renewal_invoice_id === renewalInvoiceId) return false
    const activeItems = (sub.items ?? []).filter(
      (item) => item.status === 'SUBSCRIPTION_ITEM_STATUS_ACTIVE',
    )
    return activeItems.length > 0
  })
}

function isLiveSubscription(subscription: Subscription): boolean {
  return (
    subscription.status !== 'SUBSCRIPTION_STATUS_CANCELLED'
    && subscription.status !== 'SUBSCRIPTION_STATUS_EXPIRED'
  )
}

export function pickPlatformBillingSubscription(
  subscriptions: Subscription[],
): Subscription | undefined {
  const live = subscriptions.filter(
    (subscription) =>
      subscription.driver === 'SUBSCRIPTION_DRIVER_PLATFORM_BILLING'
      && isLiveSubscription(subscription),
  )
  if (live.length === 0) return undefined
  return live.find((item) => item.effective_base === true) ?? live[0]
}

export function activeSubscriptionPlanId(subscription: Subscription | null | undefined): string {
  const currentItem =
    subscription?.items?.find((item) => item.status === 'SUBSCRIPTION_ITEM_STATUS_ACTIVE')
    ?? subscription?.items?.find(
      (item) =>
        item.status !== 'SUBSCRIPTION_ITEM_STATUS_CANCELLED'
        && item.status !== 'SUBSCRIPTION_ITEM_STATUS_EXPIRED',
    )
  return currentItem?.plan_id || currentItem?.plan?.plan_id || ''
}

export function isFixedTermGrantSubscription(
  subscription: Subscription | undefined,
): subscription is Subscription {
  if (!subscription) return false
  if (
    subscription.driver !== 'SUBSCRIPTION_DRIVER_PLATFORM_FIXED_TERM'
    || subscription.status !== 'SUBSCRIPTION_STATUS_ACTIVE'
  ) {
    return false
  }
  const origin = (subscription.origin ?? '').trim().toUpperCase()
  if (origin === 'SUBSCRIPTION_ORIGIN_DEFAULT_PLAN' || origin === 'DEFAULT_PLAN') {
    return false
  }
  if (!origin) {
    const currentItem =
      subscription.items?.find((item) => item.status === 'SUBSCRIPTION_ITEM_STATUS_ACTIVE')
      ?? subscription.items?.find(
        (item) =>
          item.status !== 'SUBSCRIPTION_ITEM_STATUS_CANCELLED'
          && item.status !== 'SUBSCRIPTION_ITEM_STATUS_EXPIRED',
      )
    const code = (currentItem?.plan?.code ?? '').trim().toLowerCase()
    const name = (currentItem?.plan?.name ?? '').trim().toLowerCase()
    if (code === 'free' || name === 'free') return false
    const listPrice = Number(currentItem?.price?.list_price_cents ?? 0)
    if (!subscription.current_period_end && (!Number.isFinite(listPrice) || listPrice <= 0)) {
      return false
    }
  }
  return true
}

export function isPastDueManageableSubscription(
  subscription: Subscription | undefined,
): subscription is Subscription {
  return (
    subscription?.status === 'SUBSCRIPTION_STATUS_PAST_DUE'
    && (subscription.driver === 'SUBSCRIPTION_DRIVER_PLATFORM_BILLING'
      || subscription.driver === 'SUBSCRIPTION_DRIVER_STRIPE')
  )
}

// Proto JSON encodes int64 amounts as decimal strings, including "0".
// Missing or malformed amounts must never become a zero-due checkout.
export function validQuotedAmount(value: unknown): boolean {
  if (typeof value === 'string' && /^\d+$/.test(value)) value = Number(value)
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
}

export function resolvePastDueInvoiceAmount(
  invoice: Invoice | undefined,
  subscription: Subscription | null | undefined,
  teamId: string,
): { cents: number; currency: string } | null {
  if (!teamId || !subscription?.subscription_id || subscription.team_id !== teamId
    || !isPastDueManageableSubscription(subscription)) return null

  let rawAmount: string | number | undefined
  let currency: string | undefined
  if (subscription.driver === 'SUBSCRIPTION_DRIVER_STRIPE') {
    // HandoverPastDueLegacyStripeSubscription creates the platform invoice
    // on submit, using the subscriber's stored price, not today's catalog.
    const active = subscription.items?.filter((item) => item.status === 'SUBSCRIPTION_ITEM_STATUS_ACTIVE')
    if (active?.length !== 1 || (active[0]?.quantity ?? 1) !== 1) return null
    const price = active[0]?.price
    rawAmount = price?.list_price_cents
    currency = price?.currency_code
  } else {
    if (!invoice || !invoice.invoice_id || invoice.team_id !== teamId
      || invoice.invoice_id !== subscription.active_renewal_invoice_id
      || invoice.subscription_id !== subscription.subscription_id
      || invoice.status !== 'INVOICE_STATUS_OPEN' || invoice.correlation_type !== 'subscription_renewal'
      || invoice.source !== 'PLATFORM' || invoice.payable !== true) return null
    rawAmount = invoice.outstanding_amount
    currency = invoice.currency
  }
  if (!validQuotedAmount(rawAmount) || typeof currency !== 'string') return null
  const cents = Number(rawAmount)
  const code = currency.trim().toUpperCase()
  return cents > 0 && /^[A-Z]{3}$/.test(code)
    ? { cents, currency: code }
    : null
}

export function isPastDueCurrentCard(
  card: StorefrontCard,
  subscription: Subscription | null | undefined,
): boolean {
  if (!subscription || !isPastDueManageableSubscription(subscription)) return false
  if (card.state === 'STOREFRONT_CARD_STATE_CURRENT') return true
  const currentItem =
    subscription.items?.find((item) => item.status === 'SUBSCRIPTION_ITEM_STATUS_ACTIVE')
    ?? subscription.items?.find(
      (item) =>
        item.status !== 'SUBSCRIPTION_ITEM_STATUS_CANCELLED'
        && item.status !== 'SUBSCRIPTION_ITEM_STATUS_EXPIRED',
    )
  const planId = currentItem?.plan_id || currentItem?.plan?.plan_id
  if (!planId || card.target_plan_id !== planId) return false
  const subInterval = currentItem?.price?.billing_interval_iso8601
  if (subInterval && card.period_iso8601 && subInterval !== card.period_iso8601) return false
  return true
}

export function pickManagedSubscription(subscriptions: Subscription[]): Subscription | undefined {
  const platform = pickPlatformBillingSubscription(subscriptions)
  if (platform) return platform
  const activeStripe = subscriptions.filter(
    (subscription) =>
      subscription.driver === 'SUBSCRIPTION_DRIVER_STRIPE'
      && subscription.status === 'SUBSCRIPTION_STATUS_ACTIVE',
  )
  if (activeStripe.length === 0) return undefined
  return activeStripe.find((item) => item.effective_base === true) ?? activeStripe[0]
}

// The same request stops a past-due subscription immediately but keeps an
// active subscription until period end. Bind the decision to the state shown.
export function renewalReviewKey(sub: Subscription | null): string {
  if (!sub?.subscription_id || (sub.status !== 'SUBSCRIPTION_STATUS_ACTIVE'
    && sub.status !== 'SUBSCRIPTION_STATUS_PAST_DUE')) return ''
  return JSON.stringify([
    sub.subscription_id, sub.driver, sub.status, sub.current_period_end,
    activeSubscriptionPlanId(sub), isSubscriptionPausedAtPeriodEnd(sub),
    sub.active_renewal_invoice_id, sub.active_upgrade_invoice_id,
    sub.pending_change?.target_plan_version_id, sub.pending_change?.effective_at,
    sub.pending_change?.target_billing_interval,
  ])
}

export function pickCancelableSubscription(subscriptions: Subscription[]): Subscription | null {
  const platform = pickPlatformBillingSubscription(subscriptions)
  if (platform) return platform
  const primary = pickPrimarySubscription(subscriptions)
  if (isPastDueManageableSubscription(primary)) return primary
  const managed = pickManagedSubscription(subscriptions)
  if (managed?.driver === 'SUBSCRIPTION_DRIVER_STRIPE' && !isSubscriptionPausedAtPeriodEnd(managed)) {
    return managed
  }
  return null
}

export function canCheckout(card: StorefrontCard): boolean {
  return (
    card.cta_kind === 'STOREFRONT_CTA_KIND_SUBSCRIBE'
    && Boolean(card.target_plan_id)
    && Boolean(card.period_iso8601)
    && !card.is_default_plan
    && card.state !== 'STOREFRONT_CARD_STATE_CURRENT'
    && card.state !== 'STOREFRONT_CARD_STATE_INCLUDED'
    && card.eligibility?.eligible !== false
  )
}

export function scheduleNoteOf(
  subscription: Subscription | undefined,
  t: BillingPeriodTranslate,
): string {
  if (!subscription || subscription.status === 'SUBSCRIPTION_STATUS_PAST_DUE') return ''
  if (isDefaultPlanSubscription(subscription)) return ''
  const change = subscription.pending_change
  if (change?.target_plan_name && change.effective_at) {
    const date = formatLocalDate(change.effective_at)
    if (date) {
      const period = billingPeriodName(change.target_billing_interval, t)
      return period
        ? t(
            'billing.plans.scheduledChangeWithPeriod',
            { date, plan: change.target_plan_name, period },
            1,
          )
        : t('billing.plans.scheduledChange', { date, plan: change.target_plan_name }, 1)
    }
  }
  if (isFixedTermGrantSubscription(subscription)) {
    const end = formatLocalDate(subscription.current_period_end)
    if (end) return t('billing.plans.fixedTermExpiresOn', { date: end }, 1)
    return ''
  }
  if (isSubscriptionPausedAtPeriodEnd(subscription)) {
    return t('billing.plans.cancelAtPeriodEnd', {}, 1)
  }
  return ''
}
