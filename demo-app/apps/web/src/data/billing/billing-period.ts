// Billing periods arrive as single-unit ISO-8601 durations (P1M, P3M, P1Y, P2W,
// P7D) — the only form a recurring price can express. A compound duration such
// as P1M15D has no honest "per …" wording, so it renders nothing rather than a
// guess.
const SINGLE_UNIT = /^P(\d+)([DWMY])$/

export type PeriodUnit = 'D' | 'W' | 'M' | 'Y'

export interface ParsedBillingPeriod {
  count: number
  unit: PeriodUnit
  normalized: string
}

export interface PeriodPricingCardLike {
  target_plan_id?: string
  currency_code?: string
  price_cents?: string | number
  period_iso8601?: string
  state?: string
  scheduled_at?: string | null
  is_default_plan?: boolean
  cta_kind?: string
}

export interface VisibleStorefrontCardEntry<T> {
  card: T
  crossPeriodFallback: boolean
}

const UNIT_ORDER: Record<PeriodUnit, number> = {
  D: 0,
  W: 1,
  M: 2,
  Y: 3,
}

const SUFFIX_KEYS: Record<PeriodUnit, string> = {
  D: 'billing.periodSuffix.day',
  W: 'billing.periodSuffix.week',
  M: 'billing.periodSuffix.month',
  Y: 'billing.periodSuffix.year',
}

const NAME_KEYS: Record<PeriodUnit, string> = {
  D: 'billing.periodName.day',
  W: 'billing.periodName.week',
  M: 'billing.periodName.month',
  Y: 'billing.periodName.year',
}

export type BillingPeriodTranslate = (
  key: string,
  named: Record<string, unknown>,
  plural: number,
) => string

export function parseBillingPeriod(period: string | null | undefined): ParsedBillingPeriod | undefined {
  const match = SINGLE_UNIT.exec((period ?? '').trim().toUpperCase())
  if (!match) return undefined
  const count = Number(match[1])
  if (!Number.isSafeInteger(count) || count <= 0) return undefined
  const unit = match[2] as PeriodUnit
  return { count, unit, normalized: `P${count}${unit}` }
}

export function compareBillingPeriods(a: ParsedBillingPeriod, b: ParsedBillingPeriod): number {
  if (UNIT_ORDER[a.unit] !== UNIT_ORDER[b.unit]) {
    return UNIT_ORDER[a.unit] - UNIT_ORDER[b.unit]
  }
  return a.count - b.count
}

function periodMonths(period: ParsedBillingPeriod): number | null {
  if (period.unit === 'M') return period.count
  if (period.unit === 'Y') return period.count * 12
  return null
}

function periodStandardDays(period: ParsedBillingPeriod): number {
  switch (period.unit) {
    case 'D':
      return period.count
    case 'W':
      return period.count * 7
    case 'M':
      return period.count * 30
    case 'Y':
      return period.count * 365
  }
}

function periodMultiplier(longer: ParsedBillingPeriod, shorter: ParsedBillingPeriod): number {
  const longerMonths = periodMonths(longer)
  const shorterMonths = periodMonths(shorter)
  if (longerMonths !== null && shorterMonths !== null && shorterMonths > 0) {
    return longerMonths / shorterMonths
  }
  const shorterDays = periodStandardDays(shorter)
  return shorterDays > 0 ? periodStandardDays(longer) / shorterDays : 0
}

/**
 * Extract unique valid single-unit ISO-8601 billing periods from storefront cards,
 * sorted from shortest to longest cadence (D < W < M < Y, then count ascending).
 */
export function extractSortedBillingPeriods(cards: readonly { period_iso8601?: string }[]): string[] {
  const byKey = new Map<string, ParsedBillingPeriod>()
  for (const card of cards) {
    const parsed = parseBillingPeriod(card.period_iso8601)
    if (parsed && !byKey.has(parsed.normalized)) {
      byKey.set(parsed.normalized, parsed)
    }
  }
  return [...byKey.values()]
    .sort(compareBillingPeriods)
    .map((item) => item.normalized)
}

/**
 * Resolve the initial active billing period on the pricing page:
 * 1. Deep-linked `?plan=xxx` card's period
 * 2. Current active paid card or scheduled target card in `manage` mode
 * 3. `'P1M'` when available, otherwise `distinctPeriods[0]`
 */
export function resolveDefaultBillingPeriod(
  cards: readonly PeriodPricingCardLike[],
  distinctPeriods: readonly string[],
  options: { mode?: 'manage' | 'select'; requestedCard?: PeriodPricingCardLike } = {},
): string {
  if (distinctPeriods.length === 0) return ''

  const requestedPeriod = parseBillingPeriod(options.requestedCard?.period_iso8601)?.normalized
  if (requestedPeriod && distinctPeriods.includes(requestedPeriod)) {
    return requestedPeriod
  }

  if (options.mode !== 'select') {
    const currentPeriod = cards
      .map((card) =>
        card.state === 'STOREFRONT_CARD_STATE_CURRENT'
          ? parseBillingPeriod(card.period_iso8601)?.normalized
          : undefined,
      )
      .find((period): period is string => Boolean(period && distinctPeriods.includes(period)))
    if (currentPeriod) return currentPeriod

    const scheduledPeriod = cards
      .map((card) =>
        card.scheduled_at ? parseBillingPeriod(card.period_iso8601)?.normalized : undefined,
      )
      .find((period): period is string => Boolean(period && distinctPeriods.includes(period)))
    if (scheduledPeriod) return scheduledPeriod
  }

  if (distinctPeriods.includes('P1M')) return 'P1M'
  return distinctPeriods[0]!
}

export interface PeriodSavingsBadge {
  maxPercent: number
  uniform: boolean
}

function findShortestBaselinePrice(
  cards: readonly PeriodPricingCardLike[],
  planId: string,
  currency: string,
  targetParsed: ParsedBillingPeriod,
): { parsed: ParsedBillingPeriod; priceCents: number } | undefined {
  return cards
    .map((other) => {
      if (other.target_plan_id !== planId) return null
      if ((other.currency_code || 'USD').trim().toUpperCase() !== currency) return null
      if (other.price_cents == null) return null
      const otherPrice = Number(other.price_cents)
      if (!Number.isFinite(otherPrice) || otherPrice <= 0) return null
      const otherParsed = parseBillingPeriod(other.period_iso8601)
      if (!otherParsed || compareBillingPeriods(otherParsed, targetParsed) >= 0) return null
      return { parsed: otherParsed, priceCents: otherPrice }
    })
    .filter((item): item is { parsed: ParsedBillingPeriod; priceCents: number } => item !== null)
    .sort((a, b) => compareBillingPeriods(a.parsed, b.parsed))[0]
}

export function normalizePriceToMonthlyMinor(
  priceMinor: string | number | null | undefined,
  periodIso: string | null | undefined,
): number | null {
  if (priceMinor == null) return null
  const amount = Number(priceMinor)
  if (!Number.isFinite(amount) || amount <= 0) return null
  const parsed = parseBillingPeriod(periodIso)
  if (!parsed) return amount
  switch (parsed.unit) {
    case 'D':
      return (amount / parsed.count) * 30
    case 'W':
      return (amount / (parsed.count * 7)) * 30
    case 'M':
      return amount / parsed.count
    case 'Y':
      return amount / (parsed.count * 12)
  }
}

export function computePeriodSavings(
  cards: readonly PeriodPricingCardLike[],
  period: string,
): PeriodSavingsBadge {
  const targetParsed = parseBillingPeriod(period)
  if (!targetParsed) return { maxPercent: 0, uniform: true }

  const paidCardPcts: number[] = []
  for (const card of cards) {
    const cardPeriod = parseBillingPeriod(card.period_iso8601)
    if (!cardPeriod || cardPeriod.normalized !== targetParsed.normalized) continue
    if (card.price_cents == null) continue
    const priceCents = Number(card.price_cents)
    if (!Number.isFinite(priceCents) || priceCents <= 0) continue

    let cardPct = 0
    const currency = (card.currency_code || 'USD').trim().toUpperCase()

    if (card.target_plan_id) {
      const baseline = findShortestBaselinePrice(cards, card.target_plan_id, currency, targetParsed)
      if (baseline) {
        const multiplier = periodMultiplier(targetParsed, baseline.parsed)
        const baselineTotal = baseline.priceCents * multiplier
        if (baselineTotal > priceCents && baselineTotal > 0) {
          cardPct = Math.floor(((baselineTotal - priceCents) / baselineTotal) * 100)
        }
      }
    }

    const clamped = Math.max(0, Math.min(100, cardPct))
    paidCardPcts.push(clamped)
  }

  if (paidCardPcts.length === 0) return { maxPercent: 0, uniform: true }
  const maxPercent = Math.max(...paidCardPcts)
  if (maxPercent < 1) return { maxPercent: 0, uniform: true }
  const uniform = paidCardPcts.every((pct) => pct === maxPercent)
  return { maxPercent, uniform }
}

export function computeCardSavingsMinor(
  cards: readonly PeriodPricingCardLike[],
  card: PeriodPricingCardLike,
): number {
  if (card.price_cents == null) return 0
  const priceCents = Number(card.price_cents)
  if (!Number.isFinite(priceCents) || priceCents <= 0) return 0

  const cardPeriod = parseBillingPeriod(card.period_iso8601)
  const currency = (card.currency_code || 'USD').trim().toUpperCase()

  if (cardPeriod && card.target_plan_id) {
    const baseline = findShortestBaselinePrice(cards, card.target_plan_id, currency, cardPeriod)
    if (baseline) {
      const multiplier = periodMultiplier(cardPeriod, baseline.parsed)
      const baselineTotal = baseline.priceCents * multiplier
      const saved = Math.round(baselineTotal - priceCents)
      if (saved > 0) return saved
    }
  }

  return 0
}

function isPeriodGroupedPaidTier(card: PeriodPricingCardLike): boolean {
  if (!card.target_plan_id) return false
  if (!parseBillingPeriod(card.period_iso8601)) return false
  if (card.is_default_plan) return false
  if (
    card.cta_kind === 'STOREFRONT_CTA_KIND_CONTACT'
    || card.cta_kind === 'STOREFRONT_CTA_KIND_EXTERNAL'
  ) {
    return false
  }
  if (card.price_cents == null) return false
  const price = Number(card.price_cents)
  return Number.isFinite(price) && price > 0
}

function pickTierRepresentative<T extends PeriodPricingCardLike>(group: readonly T[]): T {
  const current = group.find((card) => card.state === 'STOREFRONT_CARD_STATE_CURRENT')
  if (current) return current
  const scheduled = group.find((card) => Boolean(card.scheduled_at))
  if (scheduled) return scheduled
  return [...group].sort((a, b) => {
    const pa = parseBillingPeriod(a.period_iso8601)
    const pb = parseBillingPeriod(b.period_iso8601)
    if (!pa || !pb) return 0
    return compareBillingPeriods(pa, pb)
  })[0]!
}

export function resolveVisibleStorefrontCards<T extends PeriodPricingCardLike>(
  cards: readonly T[],
  distinctPeriods: readonly string[],
  activePeriod: string,
): VisibleStorefrontCardEntry<T>[] {
  const activeNormalized = parseBillingPeriod(activePeriod)?.normalized
  if (distinctPeriods.length <= 1 || !activeNormalized) {
    return cards.map((card) => ({ card, crossPeriodFallback: false }))
  }

  const slots: { anchorIndex: number; entry: VisibleStorefrontCardEntry<T> }[] = []
  const groupedByPlan = new Map<string, { anchorIndex: number; items: T[] }>()

  cards.forEach((card, index) => {
    if (!isPeriodGroupedPaidTier(card)) {
      slots.push({ anchorIndex: index, entry: { card, crossPeriodFallback: false } })
      return
    }
    const planId = card.target_plan_id!
    const existing = groupedByPlan.get(planId)
    if (existing) {
      existing.items.push(card)
    } else {
      groupedByPlan.set(planId, { anchorIndex: index, items: [card] })
    }
  })

  for (const { anchorIndex, items } of groupedByPlan.values()) {
    const matching = items.filter(
      (card) => parseBillingPeriod(card.period_iso8601)?.normalized === activeNormalized,
    )
    if (matching.length > 0) {
      slots.push({
        anchorIndex,
        entry: { card: pickTierRepresentative(matching), crossPeriodFallback: false },
      })
    } else {
      slots.push({
        anchorIndex,
        entry: { card: pickTierRepresentative(items), crossPeriodFallback: true },
      })
    }
  }

  return slots
    .sort((a, b) => a.anchorIndex - b.anchorIndex)
    .map((slot) => slot.entry)
}

export function billingPeriodSuffix(
  period: string | null | undefined,
  t: BillingPeriodTranslate,
): string {
  const parsed = parseBillingPeriod(period)
  if (!parsed) return ''
  return t(SUFFIX_KEYS[parsed.unit], { count: parsed.count }, parsed.count)
}

export function billingPeriodName(
  period: string | null | undefined,
  t: BillingPeriodTranslate,
): string {
  const parsed = parseBillingPeriod(period)
  if (!parsed) return ''
  if (parsed.unit === 'M' && parsed.count === 3) return t('billing.periodName.quarter', {}, 1)
  return t(NAME_KEYS[parsed.unit], { count: parsed.count }, parsed.count)
}

export function billingPeriodOnlyLabel(
  period: string | null | undefined,
  t: BillingPeriodTranslate,
): string {
  const parsed = parseBillingPeriod(period)
  if (!parsed) return ''
  if (parsed.normalized === 'P1M') return t('billing.plans.monthlyOnly', {}, 1)
  if (parsed.normalized === 'P3M') return t('billing.plans.quarterlyOnly', {}, 1)
  if (parsed.normalized === 'P1Y') return t('billing.plans.yearlyOnly', {}, 1)
  const label = billingPeriodName(parsed.normalized, t) || parsed.normalized
  return t('billing.plans.periodOnly', { period: label }, parsed.count)
}
