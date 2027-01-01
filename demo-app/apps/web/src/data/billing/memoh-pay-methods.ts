import { useState } from 'react'
import {
  filterSubscriptionProviders,
  pickDefaultSubscriptionProvider,
} from './billing-formatters'
import type { PaymentInstrument, PaymentOption } from './billing-models'
import { normalizePaymentBrandKey, resolveKnownBrandDisplayName } from './payment-brands'

export interface MemohPayBreakdownLine {
  key: string
  label: string
  value: string
  tone?: 'default' | 'muted' | 'success' | 'strong'
  dividerAbove?: boolean
}

export interface MemohPayPromoBreakdownItem {
  key: string
  label: string
  amountText: string
}

export interface MemohPayStateBanner {
  tone: 'neutral' | 'warning' | 'destructive'
  title?: string
  description: string
  error?: unknown
}

export type MemohPayMode = 'recurring' | 'one-time' | 'recurring-existing-only'

export type MemohPayUnavailableReason = 'provider-disabled' | 'expired' | 'revoked' | 'inactive'

export type MemohPaySelection =
  | {
      kind: 'instrument'
      key: string
      instrument: PaymentInstrument
    }
  | {
      kind: 'provider'
      key: string
      provider: PaymentOption
    }

export type MemohPayTranslateFn = (key: string, named?: Record<string, unknown>) => string

export function formatProviderDisplayName(
  option: PaymentOption,
  localizedLabels?: { wechatPay?: string },
): string {
  const brand = normalizePaymentBrandKey(option.provider_type)
  if (brand === 'wechat' && localizedLabels?.wechatPay) {
    return localizedLabels.wechatPay
  }
  return option.provider_name?.trim() || option.provider_code || ''
}

function isAmountRangeUnavailableReason(reason: string | undefined): boolean {
  return reason === 'minimum amount not met' || reason === 'exceeds maximum amount'
}

export function isCardNaturallyExpired(
  pm: Pick<PaymentInstrument, 'exp_month' | 'exp_year'>,
  now: Date = new Date(),
): boolean {
  const year = Number(pm.exp_year ?? 0)
  const month = Number(pm.exp_month ?? 0)
  if (!Number.isFinite(year) || !Number.isFinite(month) || year <= 0 || month <= 0) {
    return false
  }
  const nowYear = now.getUTCFullYear()
  const nowMonth = now.getUTCMonth() + 1
  return year < nowYear || (year === nowYear && month < nowMonth)
}

export function resolveEffectiveSupportsMit(
  pm: PaymentInstrument,
  providers: readonly PaymentOption[] = [],
): boolean | undefined {
  if (typeof pm.supports_mit === 'boolean') return pm.supports_mit
  const providerCode = (pm.provider_code ?? '').trim()
  const providerId = (pm.provider_id ?? '').trim()
  const matchedProvider = providers.find((opt) => {
    const optCode = (opt.provider_code ?? '').trim()
    if (providerCode && optCode === providerCode) return true
    const optId = ((opt as { provider_id?: string }).provider_id ?? '').trim()
    return Boolean(providerId && optId && optId === providerId)
  })
  return typeof matchedProvider?.supports_mit === 'boolean'
    ? matchedProvider.supports_mit
    : undefined
}

export function isUsablePaymentInstrument(
  pm: PaymentInstrument,
  providers: readonly PaymentOption[] = [],
): boolean {
  const effectiveSupportsMit = resolveEffectiveSupportsMit(pm, providers)
  return (
    Boolean(pm.payment_instrument_id)
    && pm.status === 'PAYMENT_INSTRUMENT_STATUS_ACTIVE'
    && typeof pm.mandate_id === 'string' && Boolean(pm.mandate_id.trim())
    && pm.mandate_status === 'PAYMENT_MANDATE_STATUS_ACTIVE'
    && pm.provider_active !== false
    && !isCardNaturallyExpired(pm)
    && effectiveSupportsMit !== false
  )
}

// A team default can change without invalidating the card the user reviewed.
// A different authorization or card descriptor requires a new selection.
export function samePaymentInstrument(previous: PaymentInstrument, current: PaymentInstrument) {
  return previous.payment_instrument_id === current.payment_instrument_id
    && previous.team_id === current.team_id && previous.mandate_id === current.mandate_id
    && previous.provider_id === current.provider_id && previous.provider_code === current.provider_code
    && previous.display_last4 === current.display_last4 && previous.display_brand === current.display_brand
    && previous.exp_month === current.exp_month && previous.exp_year === current.exp_year
}

export function resolveInstrumentUnavailableReason(pm: PaymentInstrument): MemohPayUnavailableReason {
  if (pm.provider_active === false) return 'provider-disabled'
  if (
    pm.status === 'PAYMENT_INSTRUMENT_STATUS_EXPIRED'
    || pm.mandate_status === 'PAYMENT_MANDATE_STATUS_EXPIRED'
    || isCardNaturallyExpired(pm)
  ) {
    return 'expired'
  }
  if (
    pm.mandate_status === 'PAYMENT_MANDATE_STATUS_REVOKED'
    || pm.status === 'PAYMENT_INSTRUMENT_STATUS_REVOKED'
  ) {
    return 'revoked'
  }
  return 'inactive'
}

export function resolveInstrumentBrandKey(method: PaymentInstrument | null | undefined): string {
  if (!method) return ''
  if (method.wallet_type?.trim()) return method.wallet_type.trim()
  if (method.instrument_type === 'PAYMENT_INSTRUMENT_TYPE_APPLE_PAY') return 'apple_pay'
  if (method.instrument_type === 'PAYMENT_INSTRUMENT_TYPE_GOOGLE_PAY') return 'google_pay'
  if (method.display_brand?.trim()) return method.display_brand.trim()
  switch (method.instrument_type) {
    case 'PAYMENT_INSTRUMENT_TYPE_WECHAT_PAY':
    case 'PAYMENT_INSTRUMENT_TYPE_WECHAT_AGREEMENT':
      return 'wechat_pay'
    default:
      return ''
  }
}

function formatRawBrandLabel(raw: string | null | undefined): string {
  const known = resolveKnownBrandDisplayName(raw)
  if (known) return known
  const trimmed = (raw ?? '').trim()
  if (!trimmed) return ''
  return trimmed.replace(/_/g, ' ').replace(/\b\w/g, (ch) => ch.toUpperCase())
}

function resolveWalletBrandName(method: PaymentInstrument): string {
  const fromWallet = resolveKnownBrandDisplayName(method.wallet_type)
  if (fromWallet) return fromWallet
  if (method.instrument_type === 'PAYMENT_INSTRUMENT_TYPE_APPLE_PAY') return 'Apple Pay'
  if (method.instrument_type === 'PAYMENT_INSTRUMENT_TYPE_GOOGLE_PAY') return 'Google Pay'
  return ''
}

function formatInstrumentBrandName(method: PaymentInstrument, fallbackLabel: string): string {
  const walletBrand = resolveWalletBrandName(method)
  if (walletBrand) return walletBrand
  const displayBrand = formatRawBrandLabel(method.display_brand)
  if (displayBrand) return displayBrand
  switch (method.instrument_type) {
    case 'PAYMENT_INSTRUMENT_TYPE_WECHAT_PAY':
    case 'PAYMENT_INSTRUMENT_TYPE_WECHAT_AGREEMENT':
      return 'WeChat Pay'
    default:
      return method.display_name || fallbackLabel
  }
}

export function formatInstrumentTitle(method: PaymentInstrument, fallbackLabel: string): string {
  const walletBrand = resolveWalletBrandName(method)
  const last4 = (method.display_last4 ?? '').trim()

  if (walletBrand === 'Apple Pay' || walletBrand === 'Google Pay') {
    const cardBrand = formatRawBrandLabel(method.display_brand)
    if (cardBrand && cardBrand.toLowerCase() !== walletBrand.toLowerCase()) {
      return last4
        ? `${walletBrand} (${cardBrand} •••• ${last4})`
        : `${walletBrand} (${cardBrand})`
    }
    return last4 ? `${walletBrand} •••• ${last4}` : walletBrand
  }

  const brand = formatInstrumentBrandName(method, fallbackLabel)
  if (last4) {
    return `${brand} •••• ${last4}`
  }
  const displayName = (method.display_name ?? '').trim()
  if (
    displayName
    && method.instrument_type !== 'PAYMENT_INSTRUMENT_TYPE_CARD'
    && displayName.toLowerCase() !== brand.toLowerCase()
  ) {
    return `${brand} (${displayName})`
  }
  return brand
}

export function formatInstrumentShortExpiry(method: PaymentInstrument): string {
  if (!method.exp_month || !method.exp_year) return ''
  const mm = String(method.exp_month).padStart(2, '0')
  const yy = String(method.exp_year).slice(-2)
  return `${mm}/${yy}`
}

export interface InstrumentOriginHint {
  isSandbox: boolean
  providerLabel: string
}

export function resolveInstrumentOriginHint(
  instrument: PaymentInstrument,
  allInstruments: readonly PaymentInstrument[],
  providers: readonly PaymentOption[] = [],
): InstrumentOriginHint | null {
  const providerCode = (instrument.provider_code ?? '').trim()
  const providerId = (instrument.provider_id ?? '').trim()
  const matchedOption = providerCode
    ? providers.find((opt) => (opt.provider_code ?? '').trim() === providerCode)
    : undefined

  const isSandbox = instrument.provider_is_prod === false || matchedOption?.is_prod === false

  const normalizedBrand = normalizePaymentBrandKey(resolveInstrumentBrandKey(instrument))
  const normalizedCardBrand = normalizePaymentBrandKey(instrument.display_brand)
  const last4 = (instrument.display_last4 ?? '').trim()

  const collidingInstruments =
    normalizedBrand && last4
      ? allInstruments.filter((other) => {
          if (
            !other.payment_instrument_id
            || other.payment_instrument_id === instrument.payment_instrument_id
          ) {
            return false
          }
          const otherBrand = normalizePaymentBrandKey(resolveInstrumentBrandKey(other))
          const otherCardBrand = normalizePaymentBrandKey(other.display_brand)
          const otherLast4 = (other.display_last4 ?? '').trim()
          if (
            otherBrand !== normalizedBrand
            || otherCardBrand !== normalizedCardBrand
            || otherLast4 !== last4
          ) {
            return false
          }

          const otherCode = (other.provider_code ?? '').trim()
          const otherProviderId = (other.provider_id ?? '').trim()
          if (providerCode && otherCode) return providerCode !== otherCode
          if (providerId && otherProviderId) return providerId !== otherProviderId
          return (
            (other.provider_type ?? '').trim().toUpperCase()
            !== (instrument.provider_type ?? '').trim().toUpperCase()
          )
        })
      : []

  const hasCollision = collidingInstruments.length > 0
  if (!isSandbox && !hasCollision) {
    return null
  }

  const rawType = (instrument.provider_type || matchedOption?.provider_type || '').trim()
  const sameTypeCollision =
    hasCollision
    && rawType !== ''
    && collidingInstruments.some(
      (other) => (other.provider_type ?? '').trim().toUpperCase() === rawType.toUpperCase(),
    )

  const specificName = (
    instrument.provider_name
    || matchedOption?.provider_name
    || providerCode
  ).trim()
  const canonicalBrandLabel = resolveKnownBrandDisplayName(rawType || providerCode)
  const providerLabel =
    (sameTypeCollision ? specificName : canonicalBrandLabel || specificName) || rawType

  if (!providerLabel) return null
  return { isSandbox, providerLabel }
}

export function formatInstrumentOriginSuffix(
  hint: InstrumentOriginHint | null,
  formatSandbox: (provider: string) => string,
): string {
  if (!hint) return ''
  return hint.isSandbox ? formatSandbox(hint.providerLabel) : hint.providerLabel
}

const UNAVAILABLE_OPTION_KEYS: Record<string, string> = {
  'currency not supported': 'billing.topUp.unavailable.currency',
  'minimum amount not met': 'billing.topUp.unavailable.belowMin',
  'exceeds maximum amount': 'billing.topUp.unavailable.aboveMax',
}

export function resolveUnavailableOptionText(
  option: PaymentOption,
  t: MemohPayTranslateFn,
): string {
  const key = UNAVAILABLE_OPTION_KEYS[option.unavailable_reason ?? '']
  return key ? t(key) : t('billing.topUp.unavailable.other')
}

export function resolveProviderDisplayName(option: PaymentOption, t: MemohPayTranslateFn): string {
  return formatProviderDisplayName(option, {
    wechatPay: t('billing.pay.methodWechatPay'),
  })
}

export function resolveProviderOptionSubtitle(
  _option: PaymentOption,
  params: { mode: MemohPayMode; hasResolvedAmount: boolean; amountMinor: number },
  t: MemohPayTranslateFn,
): string {
  if (params.mode === 'recurring') {
    if (params.hasResolvedAmount && params.amountMinor <= 0) {
      return t('billing.pay.providerRecurringZeroDueSubtitle')
    }
    return t('billing.pay.providerRecurringSubtitle')
  }
  return t('billing.pay.providerCardOneTimeSubtitle')
}

export function resolveInstrumentOriginSuffix(
  method: PaymentInstrument,
  allInstruments: readonly PaymentInstrument[],
  providers: readonly PaymentOption[],
  t: MemohPayTranslateFn,
): string {
  const hint = resolveInstrumentOriginHint(method, allInstruments, providers)
  return formatInstrumentOriginSuffix(hint, (provider) =>
    t('billing.paymentMethods.sandboxOriginHint', { provider }),
  )
}

export function resolveMemohPayPrimaryCtaLabel(
  params: {
    mode: MemohPayMode
    redirecting: boolean
    ctaLabelOverride?: string
    requiresPaymentMethod: boolean
    hasResolvedAmount: boolean
    amountMinor: number
    formattedTotal: string
    zeroDueCtaLabel?: string
    selection: MemohPaySelection | null
  },
  t: MemohPayTranslateFn,
): string {
  if (params.redirecting) return t('billing.checkout.redirecting')
  if (params.ctaLabelOverride) return params.ctaLabelOverride
  if (!params.requiresPaymentMethod) return t('billing.pay.ctaScheduleChange')
  if (!params.hasResolvedAmount) return t('billing.pay.ctaContinueToPayIdle')

  const isSavedCard =
    params.selection?.kind === 'instrument' || params.mode === 'recurring-existing-only'
  if (params.mode === 'one-time') {
    if (params.amountMinor > 0 && params.formattedTotal) {
      return isSavedCard
        ? t('billing.pay.ctaConfirmPay', { amount: params.formattedTotal })
        : t('billing.pay.ctaContinueToPay', { amount: params.formattedTotal })
    }
    return isSavedCard
      ? t('billing.pay.ctaConfirmPayIdle')
      : t('billing.pay.ctaContinueToPayIdle')
  }

  if (params.amountMinor <= 0) {
    return isSavedCard
      ? params.zeroDueCtaLabel || t('billing.pay.ctaActivateFree')
      : t('billing.pay.ctaSetupAndActivate')
  }

  return isSavedCard
    ? t('billing.pay.ctaConfirmPay', { amount: params.formattedTotal })
    : t('billing.pay.ctaContinueToPay', { amount: params.formattedTotal })
}

export function resolveMemohPayFooterNotice(
  params: {
    mode: MemohPayMode
    footerNotice?: string
    requiresPaymentMethod: boolean
    hasResolvedAmount: boolean
    amountMinor: number
    selection: MemohPaySelection | null
  },
  t: MemohPayTranslateFn,
): string {
  if (params.footerNotice) return params.footerNotice
  if (!params.requiresPaymentMethod || params.mode === 'recurring-existing-only') return ''
  const sel = params.selection
  if (params.mode === 'one-time') {
    if (sel?.kind === 'instrument') return t('billing.pay.topUpSavedCardNotice')
    return t('billing.topUp.hostedRedirectHint')
  }
  if (params.hasResolvedAmount && params.amountMinor <= 0) {
    return sel?.kind === 'instrument'
      ? t('billing.checkout.autoRenewNotice')
      : t('billing.checkout.setupZeroDueNotice')
  }
  return sel?.kind === 'instrument'
    ? t('billing.checkout.autoRenewNotice')
    : t('billing.checkout.autoRenewSaveMethodNotice')
}

export function canSubmitMemohPayOrder(params: {
  mode: MemohPayMode
  busy: boolean
  stateLoading: boolean
  hasStateBanner: boolean
  canSubmit: boolean
  requiresPaymentMethod: boolean
  amountMinor: number
  usableInstrumentCount?: number
  disabledInstrumentCount: number
  selection: MemohPaySelection | null
}): boolean {
  if (params.busy || params.stateLoading || params.hasStateBanner || !params.canSubmit) return false
  if (!params.requiresPaymentMethod) return true

  const sel = params.selection
  if (params.mode === 'one-time') {
    if (!sel) return false
    if (sel.kind === 'provider' && sel.provider.available === false) return false
    return params.amountMinor > 0
  }
  if (!sel && (params.usableInstrumentCount ?? 0) > 0) {
    return false
  }
  if (params.mode === 'recurring-existing-only') {
    if (!sel && params.disabledInstrumentCount > 0 && params.amountMinor > 0) return false
    return true
  }
  if (sel?.kind === 'provider' && sel.provider.available === false) return false
  return true
}

export interface UseMemohPayMethodsOptions {
  mode: MemohPayMode
  instruments: readonly PaymentInstrument[]
  providers: readonly PaymentOption[]
  preferredMandateId?: string
}

export function useMemohPayMethods(options: UseMemohPayMethodsOptions) {
  const [choice, setChoice] = useState<MemohPaySelection | null>(null)
  const [seenAvailableProviderCodes, setSeenAvailableProviderCodes] = useState<readonly string[]>([])

  const { mode, instruments, providers } = options
  const preferredMandateId = options.preferredMandateId?.trim() || ''

  const missingAvailableCodes: string[] = []
  for (const provider of providers) {
    const code = provider.provider_code
    if (
      code
      && provider.available !== false
      && !seenAvailableProviderCodes.includes(code)
      && !missingAvailableCodes.includes(code)
    ) {
      missingAvailableCodes.push(code)
    }
  }
  const effectiveSeenProviderCodes =
    missingAvailableCodes.length > 0
      ? [...seenAvailableProviderCodes, ...missingAvailableCodes]
      : seenAvailableProviderCodes
  if (missingAvailableCodes.length > 0) {
    setSeenAvailableProviderCodes(effectiveSeenProviderCodes)
  }

  const isProviderSelectableForAutoDefault = (option: PaymentOption | undefined): boolean => {
    if (!option?.provider_code) return false
    if (option.available !== false) return true
    return (
      effectiveSeenProviderCodes.includes(option.provider_code)
      && isAmountRangeUnavailableReason(option.unavailable_reason)
    )
  }

  const usableInstruments = instruments.filter((pm) =>
    isUsablePaymentInstrument(pm, providers),
  )

  const disabledInstruments = instruments.filter(
    (pm) =>
      Boolean(pm.payment_instrument_id) && !isUsablePaymentInstrument(pm, providers),
  )

  const channelProviders =
    mode === 'recurring-existing-only'
      ? []
      : mode === 'recurring'
        ? filterSubscriptionProviders(providers)
        : providers.filter((opt) => Boolean(opt.provider_code))

  const resolveDefaultSelection = (): MemohPaySelection | null => {
    if (usableInstruments.length > 0) {
      const byMandate = preferredMandateId
        ? usableInstruments.find((pm) => pm.mandate_id === preferredMandateId)
        : undefined
      const byDefault = !byMandate
        ? usableInstruments.find((pm) => pm.is_team_default === true)
        : undefined
      const chosen = byMandate ?? byDefault
      if (chosen?.payment_instrument_id) {
        return {
          kind: 'instrument',
          key: `instrument:${chosen.payment_instrument_id}`,
          instrument: chosen,
        }
      }
      return null
    }

    if (mode === 'recurring-existing-only') {
      return null
    }

    const selectable = channelProviders.filter((opt) => isProviderSelectableForAutoDefault(opt))
    if (selectable.length === 0) return null

    if (mode === 'recurring') {
      const prodPool = selectable.filter((opt) => opt.is_prod !== false)
      const chosen = pickDefaultSubscriptionProvider(prodPool.length > 0 ? prodPool : selectable)
      return chosen?.provider_code
        ? { kind: 'provider', key: `provider:${chosen.provider_code}`, provider: chosen }
        : null
    }

    const defaultTopup = selectable.find((opt) => opt.is_default_topup === true)
    if (defaultTopup?.provider_code) {
      return {
        kind: 'provider',
        key: `provider:${defaultTopup.provider_code}`,
        provider: defaultTopup,
      }
    }
    const prodPool = selectable.filter((opt) => opt.is_prod !== false)
    const chosen = (prodPool.length > 0 ? prodPool : selectable)[0]
    return chosen?.provider_code
      ? {
          kind: 'provider',
          key: `provider:${chosen.provider_code}`,
          provider: chosen,
        }
      : null
  }

  const resolveExplicitKey = (key: string): MemohPaySelection | null => {
    if (key.startsWith('instrument:')) {
      const id = key.slice('instrument:'.length)
      const found = usableInstruments.find((pm) => pm.payment_instrument_id === id)
      return found ? { kind: 'instrument', key, instrument: found } : null
    }
    if (key.startsWith('provider:')) {
      const code = key.slice('provider:'.length)
      const found = channelProviders.find(
        (opt) => opt.provider_code === code && isProviderSelectableForAutoDefault(opt),
      )
      return found ? { kind: 'provider', key, provider: found } : null
    }
    return null
  }

  const resolved = choice ? resolveExplicitKey(choice.key) : resolveDefaultSelection()
  if (!choice && resolved?.kind === 'instrument') setChoice(resolved)
  const needsReselection = Boolean(choice && (!resolved
    || (choice.kind === 'instrument' && resolved.kind === 'instrument'
      && !samePaymentInstrument(choice.instrument, resolved.instrument))))
  const selection = needsReselection ? null : resolved

  function selectInstrument(instrument: PaymentInstrument) {
    if (!instrument.payment_instrument_id) return
    setChoice({ kind: 'instrument', key: `instrument:${instrument.payment_instrument_id}`, instrument })
  }

  function selectProvider(providerCode: string) {
    if (!providerCode) return
    const target = channelProviders.find((opt) => opt.provider_code === providerCode)
    if (!target || target.available === false) return
    setChoice({ kind: 'provider', key: `provider:${providerCode}`, provider: target })
  }

  function resetSelection() {
    setChoice(null)
    setSeenAvailableProviderCodes([])
  }

  return {
    usableInstruments,
    disabledInstruments,
    channelProviders,
    selection,
    needsReselection,
    selectInstrument,
    selectProvider,
    resetSelection,
  }
}
