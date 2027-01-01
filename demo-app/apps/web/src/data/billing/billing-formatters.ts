import { currencyMinorUnitDigits, minorToMajorAmount } from './currency'
import type {
  ActiveSubscriptionDiscount,
  BillingSettings,
  DiscountDisplayContext,
  DiscountTranslateFn,
  IncludedBudgetUsage,
  Int64WireValue,
  MeterSegments,
  PaymentOption,
  PlanPrice,
  PlanVersionPrice,
  StorefrontCard,
  StorefrontResponse,
  Subscription,
  SubscriptionItem,
  SubscriptionNextRenewalQuote,
  TeamWallet,
  UpdateBillingSettingsInput,
} from './billing-models'

/** Format a minor-unit amount with its ISO 4217 currency precision (0/2/3 decimals). */
export function formatMoney(
  minorUnits: Int64WireValue | undefined,
  currency: string | undefined,
  decimalPlaces?: number,
): string {
  const digits = currencyMinorUnitDigits(currency, decimalPlaces)
  const value = minorToMajorAmount(minorUnits, currency, digits)
  if (!currency) {
    return value.toLocaleString(undefined, {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    })
  }
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency,
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }).format(value)
  } catch {
    return `${value.toLocaleString(undefined, { minimumFractionDigits: digits, maximumFractionDigits: digits })} ${currency}`
  }
}

const creditNumber = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 })
const CREDIT_HUNDREDTH_MICROS = 10_000n

/**
 * Credits read to two decimals. A single request can cost one micro, so a
 * positive amount below 0.01 reads "<0.01" instead of 0. Remaining allowance
 * passes `floor` so a plan that has been used never reads as full.
 */
export function formatCreditMicros(
  micros: string | number | undefined,
  rounding: 'nearest' | 'floor' = 'nearest',
): string {
  const value = String(micros)
  if (!/^\d+$/.test(value)) return '—'
  const exact = BigInt(value)
  if (exact > 0n && exact < CREDIT_HUNDREDTH_MICROS) return `<${creditNumber.format(0.01)}`
  const hundredths = rounding === 'floor'
    ? exact / CREDIT_HUNDREDTH_MICROS
    : (exact + CREDIT_HUNDREDTH_MICROS / 2n) / CREDIT_HUNDREDTH_MICROS
  const decimal = `${hundredths / 100n}.${(hundredths % 100n).toString().padStart(2, '0')}`
  return creditNumber.format(decimal as Intl.StringNumericLiteral)
}

export function creditMicrosToInput(micros: string | number): string {
  const value = BigInt(micros)
  const fraction = (value % 1_000_000n).toString().padStart(6, '0').replace(/0+$/, '')
  return `${value / 1_000_000n}${fraction ? `.${fraction}` : ''}`
}

export function creditInputToMicros(value: string): string {
  if (!/^\d+(?:\.\d{1,6})?$/.test(value)) throw new Error('invalid Credit amount')
  const [whole, fraction = ''] = value.split('.')
  const micros = BigInt(whole!) * 1_000_000n + BigInt(fraction.padEnd(6, '0'))
  if (micros > 9_223_372_036_854_775_807n) throw new Error('Credit amount exceeds int64')
  return micros.toString()
}

export function toBillingSettingsInput(
  overageEnabled: boolean,
  capCredits: string,
  expectedRevision: string,
): UpdateBillingSettingsInput {
  return {
    expected_revision: expectedRevision,
    overage_enabled: overageEnabled,
    overage_cap_credit_micros: creditInputToMicros(capCredits),
  }
}

export function billingSettingsChanged(
  settings: BillingSettings,
  overageEnabled: boolean,
  capCredits: string,
): boolean {
  return (
    (settings.overage_enabled ?? false) !== overageEnabled
    || String(settings.overage_cap_credit_micros ?? '0') !== creditInputToMicros(capCredits)
  )
}

/** Parse int64 wire value safely to a finite number; invalid values return 0. */
export function centsOf(value: Int64WireValue | undefined): number {
  const parsed = Number(value ?? 0)
  return Number.isFinite(parsed) ? parsed : 0
}

/** Check whether `amountCents` falls within a provider's server-reported [min, max] window. */
export function amountWithinProviderRange(
  option: PaymentOption | undefined,
  amountCents: number,
): boolean {
  if (!option) return false
  const min = centsOf(option.min_amount_cents)
  const max = centsOf(option.max_amount_cents)
  if (amountCents < Math.max(min, 1)) return false
  // 0 means no upper cap.
  return max <= 0 || amountCents <= max
}

/** Filter providers that support subscription/MIT auto-debit and are available. */
export function filterSubscriptionProviders(providers: readonly PaymentOption[]): PaymentOption[] {
  return providers.filter(
    (option) =>
      Boolean(option.provider_code)
      && option.supports_mit === true
      && option.available !== false,
  )
}

/** Pick default subscription provider: prefer `is_default_subscription`, otherwise first. */
export function pickDefaultSubscriptionProvider(
  providers: readonly PaymentOption[],
): PaymentOption | undefined {
  return providers.find((option) => option.is_default_subscription === true) ?? providers[0]
}

export function currentStorefrontCard(
  response: StorefrontResponse | undefined,
): StorefrontCard | undefined {
  return response?.cards?.find((card) => card.state === 'STOREFRONT_CARD_STATE_CURRENT')
}

export function sandboxMeterSegments(
  used: number | undefined,
  quota: number | undefined,
  overage: number | undefined,
): MeterSegments {
  const consumed = Math.max(0, Number(used ?? 0))
  const limit = Math.max(0, Number(quota ?? 0))
  const past = Math.max(0, Number(overage ?? 0))
  const span = limit + past
  if (span <= 0) return { used: consumed > 0 ? 100 : 0, overage: 0 }
  return {
    used: Math.round((Math.min(consumed, limit) / span) * 100),
    overage: Math.round((past / span) * 100),
  }
}

/** Pick the most relevant subscription for "current plan" display. */
export function pickPrimarySubscription(subscriptions: Subscription[]): Subscription | undefined {
  if (subscriptions.length === 0) return undefined
  const effectiveBase = subscriptions.find((s) => s.effective_base === true)
  if (effectiveBase) return effectiveBase
  const active = subscriptions.find((s) => s.status === 'SUBSCRIPTION_STATUS_ACTIVE')
  return active ?? subscriptions[0]
}

function currentSubscriptionItem(subscription: Subscription | undefined): SubscriptionItem | undefined {
  return (
    subscription?.items?.find((item) => item.status === 'SUBSCRIPTION_ITEM_STATUS_ACTIVE')
    ?? subscription?.items?.find(
      (item) =>
        item.status !== 'SUBSCRIPTION_ITEM_STATUS_CANCELLED'
        && item.status !== 'SUBSCRIPTION_ITEM_STATUS_EXPIRED',
    )
  )
}

/** Resolve the current plan name, ignoring historical items retained after upgrades. */
export function planNameOf(subscription: Subscription | undefined): string {
  const item = currentSubscriptionItem(subscription)
  return item?.plan?.name || item?.plan?.code || ''
}

/** Resolve the plan description enriched onto the subscription item by the platform. */
export function planDescriptionOf(subscription: Subscription | undefined): string {
  return currentSubscriptionItem(subscription)?.plan?.description ?? ''
}

function pickVersionPrice(
  prices: PlanVersionPrice[],
  preferredCurrency?: string,
): PlanVersionPrice | undefined {
  const preferred = preferredCurrency
    ? prices.find((p) => p.currency_code === preferredCurrency)
    : undefined
  return preferred ?? prices[0]
}

export function planPriceOf(
  subscription: Subscription | undefined,
  preferredCurrency?: string,
): PlanPrice | null {
  const item = currentSubscriptionItem(subscription)
  const chosen = item?.price?.currency_code
    ? item.price
    : pickVersionPrice(item?.plan?.current_version?.prices ?? [], preferredCurrency)
  if (!chosen?.currency_code) return null
  const cents = Number.parseInt(chosen.list_price_cents ?? '0', 10)
  return {
    cents: Number.isFinite(cents) ? cents : 0,
    currency: chosen.currency_code,
    interval: chosen.billing_interval_iso8601 || undefined,
  }
}

/** Wallet figures as the server computed them; never summed on the client. */
export function walletFigures(wallet: TeamWallet | null | undefined) {
  return {
    display: wallet?.display_balance_minor_units,
    debt: Number(wallet?.debt_outstanding_minor_units ?? 0),
    reserved: Number(wallet?.reserved_minor_units ?? wallet?.frozen_balance_minor_units ?? 0),
    promotional: Number(wallet?.promotional_balance_minor_units ?? 0),
    promotionalExpiresAt: wallet?.promotional_next_expiry_at || undefined,
    promotionalExpiring: wallet?.promotional_next_expiry_minor_units,
  }
}

/** Remaining vs. total plan allowance in integer Credit micros; missing/invalid budget is unknown, never zeroed. */
export function includedBudgetRemaining(
  budget: IncludedBudgetUsage | null | undefined,
): { remaining: bigint; limit: bigint } | null {
  if (
    !budget?.has_budget
    || !/^\d+$/.test(budget.limit_micros ?? '')
    || !/^\d+$/.test(budget.used_micros ?? '')
  ) {
    return null
  }
  const limit = BigInt(budget.limit_micros!)
  if (limit === 0n) return null
  const used = BigInt(budget.used_micros!)
  return { remaining: used >= limit ? 0n : limit - used, limit }
}

/** Remaining plan allowance in percent, derived from the same micros core. */
export function includedBudgetRemainingPercent(
  budget: IncludedBudgetUsage | null | undefined,
): number | null {
  const core = includedBudgetRemaining(budget)
  if (!core) return null
  // Only an untouched or exhausted allowance may read 100% or 0%.
  if (core.remaining === core.limit) return 100
  if (core.remaining === 0n) return 0
  const percent = Number((core.remaining * 100n + core.limit / 2n) / core.limit)
  return Math.min(99, Math.max(1, percent))
}

/** Format the discount amount of an active subscription discount (e.g. "-50%" or "-$10.00"). */
export function formatActiveSubscriptionDiscountOff(
  discount: ActiveSubscriptionDiscount | undefined,
  fallbackCurrency?: string,
): string {
  if (!discount) return ''
  if (
    discount.discount_type === 'COUPON_DISCOUNT_TYPE_PERCENTAGE'
    && typeof discount.percent_off_bps === 'number'
    && discount.percent_off_bps > 0
  ) {
    const pct = Number((discount.percent_off_bps / 100).toFixed(2))
    return `-${pct}%`
  }
  if (discount.amount_off_minor !== undefined && Number(discount.amount_off_minor) > 0) {
    return `-${formatMoney(discount.amount_off_minor, discount.currency_code || fallbackCurrency)}`
  }
  return ''
}

export function formatActiveDiscountDuration(
  discount: ActiveSubscriptionDiscount | undefined,
  t: DiscountTranslateFn,
  context: DiscountDisplayContext = 'renewal',
): string {
  if (!discount) return ''
  if (discount.duration === 'COUPON_DURATION_FOREVER') {
    return t('billing.discount.durationForever')
  }
  if (typeof discount.remaining_cycles === 'number') {
    if (discount.remaining_cycles > 1) {
      return t('billing.discount.durationRepeating', { count: discount.remaining_cycles })
    }
    if (discount.remaining_cycles === 1) {
      return context === 'standby'
        ? t('billing.discount.durationOnceStandby')
        : t('billing.discount.durationOnceRenewal')
    }
    if (discount.remaining_cycles <= 0) return ''
  }
  if (discount.duration === 'COUPON_DURATION_ONCE') {
    return context === 'standby'
      ? t('billing.discount.durationOnceStandby')
      : t('billing.discount.durationOnceRenewal')
  }
  return ''
}

function formatActiveSubscriptionDiscountSummary(
  discount: ActiveSubscriptionDiscount | undefined,
  fallbackCurrency?: string,
  options?: { t?: DiscountTranslateFn; context?: DiscountDisplayContext },
): string {
  if (!discount) return ''
  const name = discount.coupon_name?.trim() || discount.promotion_code?.trim() || ''
  const off = formatActiveSubscriptionDiscountOff(discount, fallbackCurrency)
  const duration = options?.t
    ? formatActiveDiscountDuration(discount, options.t, options.context ?? 'renewal')
    : ''
  const meta = [off, duration].filter(Boolean).join(', ')
  if (name && meta) {
    return options?.t
      ? options.t('billing.discount.itemWithMeta', { name, meta })
      : `${name} (${meta})`
  }
  return name || meta
}

export function formatActiveSubscriptionDiscountsList(
  discounts: readonly ActiveSubscriptionDiscount[] | undefined,
  fallbackCurrency: string | undefined,
  t: DiscountTranslateFn,
  context: DiscountDisplayContext = 'renewal',
): string {
  if (!discounts || discounts.length === 0) return ''
  return discounts
    .map((item) => formatActiveSubscriptionDiscountSummary(item, fallbackCurrency, { t, context }))
    .filter(Boolean)
    .join(', ')
}

function isRecurringSubscriptionDriver(driver: Subscription['driver']): boolean {
  return (
    driver === 'SUBSCRIPTION_DRIVER_PLATFORM_BILLING'
    || driver === 'SUBSCRIPTION_DRIVER_STRIPE'
  )
}

export function isDefaultPlanSubscription(subscription: Subscription | undefined): boolean {
  if (!subscription) return false
  const origin = (subscription.origin ?? '').trim().toUpperCase()
  return origin === 'SUBSCRIPTION_ORIGIN_DEFAULT_PLAN' || origin === 'DEFAULT_PLAN'
}

export function isSubscriptionPausedAtPeriodEnd(subscription: Subscription | undefined): boolean {
  if (!subscription) return false
  if (!isRecurringSubscriptionDriver(subscription.driver) || isDefaultPlanSubscription(subscription)) {
    return false
  }
  return (
    Boolean(subscription.cancel_at_period_end)
    || subscription.renewal_mode === 'RENEWAL_MODE_EXPIRE_AT_PERIOD_END'
  )
}

export function resolveSubscriptionNextRenewalQuote(
  subscription: Subscription | undefined,
  preferredCurrency?: string,
): SubscriptionNextRenewalQuote | null {
  if (!subscription || subscription.driver !== 'SUBSCRIPTION_DRIVER_PLATFORM_BILLING') return null
  if (isSubscriptionPausedAtPeriodEnd(subscription)) return null
  const allDiscounts = subscription.active_discounts ?? []
  if (allDiscounts.length === 0) return null

  const hasExplicitFlag = allDiscounts.some((d) => typeof d.applies_to_next_renewal === 'boolean')
  const applicable = hasExplicitFlag
    ? allDiscounts.filter((d) => d.applies_to_next_renewal === true)
    : allDiscounts
  if (applicable.length === 0) return null

  const planPrice = planPriceOf(subscription, preferredCurrency)
  const currency = subscription.next_renewal_currency || planPrice?.currency || preferredCurrency || ''

  if (
    subscription.next_renewal_subtotal_minor !== undefined
    && subscription.next_renewal_amount_due_minor !== undefined
  ) {
    const subtotalMinor = Number(subscription.next_renewal_subtotal_minor)
    const amountDueMinor = Number(subscription.next_renewal_amount_due_minor)
    if (
      currency
      && Number.isFinite(subtotalMinor)
      && Number.isFinite(amountDueMinor)
      && subtotalMinor > 0
      && amountDueMinor >= 0
      && amountDueMinor < subtotalMinor
    ) {
      return { subtotalMinor, amountDueMinor, currency }
    }
    return null
  }

  if (
    subscription.pending_change
    || applicable.length !== 1
    || !planPrice
    || planPrice.cents <= 0
    || !planPrice.currency
  ) {
    return null
  }
  const discount = applicable[0]!
  let amountDueMinor: number | null = null
  if (
    discount.discount_type === 'COUPON_DISCOUNT_TYPE_PERCENTAGE'
    && typeof discount.percent_off_bps === 'number'
    && discount.percent_off_bps > 0
  ) {
    const deducted = Math.round((planPrice.cents * Math.min(10_000, discount.percent_off_bps)) / 10_000)
    amountDueMinor = Math.max(0, planPrice.cents - deducted)
  } else if (
    discount.discount_type === 'COUPON_DISCOUNT_TYPE_FIXED_AMOUNT'
    && discount.amount_off_minor !== undefined
    && Number(discount.amount_off_minor) > 0
    && (!discount.currency_code || discount.currency_code.toUpperCase() === planPrice.currency.toUpperCase())
  ) {
    const deducted = Math.round(Number(discount.amount_off_minor))
    amountDueMinor = Math.max(0, planPrice.cents - deducted)
  }

  if (amountDueMinor !== null && amountDueMinor < planPrice.cents) {
    return {
      subtotalMinor: planPrice.cents,
      amountDueMinor,
      currency: planPrice.currency,
    }
  }
  return null
}
