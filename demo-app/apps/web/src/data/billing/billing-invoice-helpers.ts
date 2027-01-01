import { currencyMinorUnitDigits, minorToMajorAmount } from './currency'
import { formatMoney } from './billing-formatters'
import type {
  BillingProfile,
  Int64WireValue,
  Invoice,
  InvoiceDocument,
  InvoiceLineItem,
  InvoiceReceiptItem,
  PaymentInstrumentType,
} from './billing-models'
import { normalizePaymentBrandKey, resolveKnownBrandDisplayName } from './payment-brands'

export type BillingBadgeVariant = 'neutral' | 'surface' | 'accent' | 'ok' | 'warning' | 'danger'

export type InvoiceTranslateFn = (key: string, named?: Record<string, unknown>) => string

const CANONICAL_EN_PAPER_STRINGS: Record<string, string> = {
  'billing.invoiceStatus.draft': 'Draft',
  'billing.invoiceStatus.open': 'Open',
  'billing.invoiceStatus.paid': 'Paid',
  'billing.invoiceStatus.refunded': 'Refunded',
  'billing.invoiceStatus.partiallyRefunded': 'Partially refunded',
  'billing.invoiceStatus.void': 'Void',
  'billing.invoiceStatus.uncollectible': 'Uncollectible',
  'billing.invoiceStatus.unknown': 'Unknown',
  'billing.invoices.correlation.subscription': 'Plan subscription',
  'billing.invoices.correlation.renewal': 'Auto-renewal',
  'billing.invoices.correlation.upgrade': 'Plan upgrade',
  'billing.invoices.correlation.topUp': 'Wallet balance top-up',
  'billing.invoices.correlation.default': 'Platform charge',
  'billing.pay.methodWechatPay': 'WeChat Pay',
  'billing.paymentMethods.cardFallback': 'Card',
}

export const canonicalEnglishPaperT: InvoiceTranslateFn = (key) =>
  CANONICAL_EN_PAPER_STRINGS[key] ?? key

export const COMMON_BILLING_TAX_TYPES = [
  'VAT',
  'GST',
  'EIN',
  'UEN',
  'BRN',
  'USCC',
  'OTHER',
] as const

export const COMMON_BILLING_COUNTRY_CODES = [
  'SG',
  'US',
  'HK',
  'CN',
  'JP',
  'TW',
  'KR',
  'GB',
  'DE',
  'FR',
  'NL',
  'CA',
  'AU',
  'IN',
  'AE',
] as const

export function shortInvoiceNumber(invoice: Pick<Invoice, 'invoice_no'> | null | undefined): string {
  const no = (invoice?.invoice_no ?? '').trim()
  return no || '—'
}

export function resolveInvoiceStatusMeta(
  invoice: Pick<Invoice, 'status' | 'paid_amount' | 'refunded_amount'> | null | undefined,
  t: InvoiceTranslateFn,
): { variant: BillingBadgeVariant; label: string; state: string } {
  const status = invoice?.status
  const paid = Math.max(0, Number(invoice?.paid_amount ?? 0))
  const refunded = Math.max(0, Number(invoice?.refunded_amount ?? 0))

  if (status === 'INVOICE_STATUS_PAID' && paid > 0 && refunded >= paid) {
    return {
      variant: 'neutral',
      label: t('billing.invoiceStatus.refunded'),
      state: 'refunded',
    }
  }
  if (status === 'INVOICE_STATUS_PAID' && refunded > 0 && refunded < paid) {
    return {
      variant: 'warning',
      label: t('billing.invoiceStatus.partiallyRefunded'),
      state: 'partially_refunded',
    }
  }

  switch (status) {
    case 'INVOICE_STATUS_PAID':
      return { variant: 'ok', label: t('billing.invoiceStatus.paid'), state: 'paid' }
    case 'INVOICE_STATUS_OPEN':
      return { variant: 'warning', label: t('billing.invoiceStatus.open'), state: 'open' }
    case 'INVOICE_STATUS_DRAFT':
      return { variant: 'neutral', label: t('billing.invoiceStatus.draft'), state: 'draft' }
    case 'INVOICE_STATUS_VOID':
      return { variant: 'neutral', label: t('billing.invoiceStatus.void'), state: 'void' }
    case 'INVOICE_STATUS_UNCOLLECTIBLE':
      return {
        variant: 'danger',
        label: t('billing.invoiceStatus.uncollectible'),
        state: 'uncollectible',
      }
    default:
      return { variant: 'neutral', label: t('billing.invoiceStatus.unknown'), state: 'unknown' }
  }
}

export function buildInvoiceDocumentPath(
  invoiceNo: string,
  options?: { tab?: 'invoice' | 'receipt'; teamId?: string },
): string {
  const search = new URLSearchParams()
  if (options?.tab === 'receipt') {
    search.set('tab', 'receipt')
  }
  if (options?.teamId?.trim()) {
    search.set('team_id', options.teamId.trim())
  }
  const qs = search.toString()
  const base = `/billing/invoices/${encodeURIComponent(invoiceNo)}`
  return qs ? `${base}?${qs}` : base
}

const CANONICAL_WALLET_TOPUP_DESCRIPTION = 'wallet balance top-up'

export function resolveInvoiceSummaryTitle(
  invoice: Pick<Invoice, 'summary_description' | 'correlation_type'> | null | undefined,
  t: InvoiceTranslateFn,
): string {
  const summary = (invoice?.summary_description ?? '').trim()
  if (summary.toLowerCase() === CANONICAL_WALLET_TOPUP_DESCRIPTION) {
    return t('billing.invoices.correlation.topUp')
  }
  if (summary) return summary

  switch ((invoice?.correlation_type ?? '').trim().toLowerCase()) {
    case 'wallet_topup':
      return t('billing.invoices.correlation.topUp')
    case 'subscription_renewal':
      return t('billing.invoices.correlation.renewal')
    case 'subscription_upgrade':
      return t('billing.invoices.correlation.upgrade')
    case 'subscription_initial':
    case 'subscription_order':
    case 'stripe_subscription':
    case 'stripe_invoice':
      return t('billing.invoices.correlation.subscription')
    default:
      return t('billing.invoices.correlation.default')
  }
}

export function resolveInvoiceLineDescription(
  line: Pick<InvoiceLineItem, 'line_type' | 'description'> | null | undefined,
  invoice: Pick<Invoice, 'summary_description' | 'correlation_type'> | null | undefined,
  t: InvoiceTranslateFn,
): string {
  const lineType = (line?.line_type ?? '').trim().toUpperCase()
  const desc = (line?.description ?? '').trim()
  if (lineType === 'WALLET_TOPUP' || desc.toLowerCase() === CANONICAL_WALLET_TOPUP_DESCRIPTION) {
    return t('billing.invoices.correlation.topUp')
  }
  return desc || resolveInvoiceSummaryTitle(invoice, t)
}

export function outstandingInvoiceMinor(
  invoice: Pick<Invoice, 'status' | 'outstanding_amount'> | null | undefined,
): number {
  if (!invoice) return 0
  if (invoice.status === 'INVOICE_STATUS_PAID' || invoice.status === 'INVOICE_STATUS_VOID') {
    return 0
  }
  return Math.max(0, Number(invoice.outstanding_amount ?? 0))
}

function normalizeReceiptInstrumentType(raw: string | undefined): PaymentInstrumentType | undefined {
  switch ((raw ?? '').trim().toUpperCase()) {
    case 'CARD':
    case 'PAYMENT_INSTRUMENT_TYPE_CARD':
      return 'PAYMENT_INSTRUMENT_TYPE_CARD'
    case 'APPLE_PAY':
    case 'PAYMENT_INSTRUMENT_TYPE_APPLE_PAY':
      return 'PAYMENT_INSTRUMENT_TYPE_APPLE_PAY'
    case 'GOOGLE_PAY':
    case 'PAYMENT_INSTRUMENT_TYPE_GOOGLE_PAY':
      return 'PAYMENT_INSTRUMENT_TYPE_GOOGLE_PAY'
    case 'WECHAT_PAY':
    case 'PAYMENT_INSTRUMENT_TYPE_WECHAT_PAY':
      return 'PAYMENT_INSTRUMENT_TYPE_WECHAT_PAY'
    case 'WECHAT_AGREEMENT':
    case 'PAYMENT_INSTRUMENT_TYPE_WECHAT_AGREEMENT':
      return 'PAYMENT_INSTRUMENT_TYPE_WECHAT_AGREEMENT'
    case 'WALLET':
    case 'PAYMENT_INSTRUMENT_TYPE_WALLET':
      return 'PAYMENT_INSTRUMENT_TYPE_WALLET'
    case 'BANK_ACCOUNT':
    case 'PAYMENT_INSTRUMENT_TYPE_BANK_ACCOUNT':
      return 'PAYMENT_INSTRUMENT_TYPE_BANK_ACCOUNT'
    default:
      return undefined
  }
}

function normalizeReceiptToken(raw: string | undefined): string {
  return (raw ?? '').trim().toLowerCase().replace(/[\s-]+/g, '_')
}

function resolveReceiptCardBrandName(raw: string | undefined): string {
  const canonical = normalizePaymentBrandKey(raw)
  if (!canonical) return ''
  if (
    canonical === 'airwallex'
    || canonical === 'stripe'
    || canonical === 'wechat'
    || canonical === 'apple_pay'
    || canonical === 'google_pay'
  ) {
    return ''
  }
  if (canonical === 'amex') return 'Amex'
  return resolveKnownBrandDisplayName(raw)
}

function resolveReceiptWrapperWalletName(
  instType: PaymentInstrumentType | undefined,
  walletToken: string,
): string {
  if (
    instType === 'PAYMENT_INSTRUMENT_TYPE_APPLE_PAY'
    || walletToken === 'apple_pay'
    || walletToken === 'applepay'
  ) {
    return 'Apple Pay'
  }
  if (
    instType === 'PAYMENT_INSTRUMENT_TYPE_GOOGLE_PAY'
    || walletToken === 'google_pay'
    || walletToken === 'googlepay'
  ) {
    return 'Google Pay'
  }
  if (walletToken === 'link' || walletToken === 'stripe_link') {
    return 'Link'
  }
  return ''
}

function resolveStandaloneWalletLabel(
  instType: PaymentInstrumentType | undefined,
  tokens: (string | undefined)[],
  t: InvoiceTranslateFn,
): string {
  if (
    instType === 'PAYMENT_INSTRUMENT_TYPE_WECHAT_PAY'
    || instType === 'PAYMENT_INSTRUMENT_TYPE_WECHAT_AGREEMENT'
  ) {
    return t('billing.pay.methodWechatPay')
  }
  for (const raw of tokens) {
    const canonical = normalizePaymentBrandKey(raw)
    if (canonical === 'wechat') return t('billing.pay.methodWechatPay')
  }
  return ''
}

export function resolveReceiptPaymentMethodDisplay(
  receipt:
    | Pick<
        InvoiceReceiptItem,
        | 'instrument_type'
        | 'wallet_type'
        | 'instrument_brand'
        | 'instrument_last4'
        | 'method'
        | 'provider_type'
      >
    | null
    | undefined,
  t: InvoiceTranslateFn,
): string {
  const fallbackCard = t('billing.paymentMethods.cardFallback')
  if (!receipt) return fallbackCard

  const instType = normalizeReceiptInstrumentType(receipt.instrument_type)
  const walletToken = normalizeReceiptToken(receipt.wallet_type)
  const last4 = (receipt.instrument_last4 ?? '').trim()

  const standaloneWallet = resolveStandaloneWalletLabel(
    instType,
    [receipt.wallet_type, receipt.instrument_brand, receipt.method, receipt.provider_type],
    t,
  )
  if (standaloneWallet) return standaloneWallet

  const cardBrand = resolveReceiptCardBrandName(receipt.instrument_brand)
  const wrapperWallet = resolveReceiptWrapperWalletName(instType, walletToken)

  if (wrapperWallet) {
    if (cardBrand && last4) return `${wrapperWallet} (${cardBrand} - ${last4})`
    if (last4) return `${wrapperWallet} (${fallbackCard} - ${last4})`
    if (cardBrand) return `${wrapperWallet} (${cardBrand})`
    return wrapperWallet
  }

  if (cardBrand && last4) return `${cardBrand} - ${last4}`
  if (last4) return `${fallbackCard} - ${last4}`
  if (cardBrand) return cardBrand
  return fallbackCard
}

export function hasConfiguredBillingProfile(profile: BillingProfile | null | undefined): boolean {
  if (!profile) return false
  return Boolean(
    (profile.legal_name ?? '').trim()
    || (profile.billing_email ?? '').trim()
    || (profile.tax_id ?? '').trim()
    || (profile.address_line1 ?? '').trim()
    || (profile.address_line2 ?? '').trim()
    || (profile.city ?? '').trim()
    || (profile.region ?? '').trim()
    || (profile.postal_code ?? '').trim()
    || (profile.country_code ?? '').trim(),
  )
}

export function resolveCountryDisplayName(code: string | undefined, locale: string): string {
  const upper = (code ?? '').trim().toUpperCase()
  if (!upper) return ''
  if (!/^[A-Z]{2}$/.test(upper)) return upper
  try {
    const dn = new Intl.DisplayNames([locale, 'en'], { type: 'region' })
    const name = dn.of(upper)
    return name || upper
  } catch {
    return upper
  }
}

function resolveCountryShortDisplayName(code: string | undefined, locale: string): string {
  const upper = (code ?? '').trim().toUpperCase()
  if (!upper || !/^[A-Z]{2}$/.test(upper)) return ''
  try {
    const dn = new Intl.DisplayNames([locale, 'en'], { type: 'region', style: 'short' })
    return dn.of(upper) || ''
  } catch {
    return ''
  }
}

export function formatPostalAddressLines(
  addr:
    | {
        line1?: string
        line2?: string
        city?: string
        region?: string
        postal_code?: string
        country_code?: string
      }
    | null
    | undefined,
  locale = 'en',
): string[] {
  if (!addr) return []
  const lines: string[] = []
  const line1 = (addr.line1 ?? '').trim()
  const line2 = (addr.line2 ?? '').trim()
  if (line1) lines.push(line1)
  if (line2) lines.push(line2)

  const city = (addr.city ?? '').trim()
  const rawRegion = (addr.region ?? '').trim()
  const postal = (addr.postal_code ?? '').trim()
  const country = resolveCountryDisplayName(addr.country_code, locale)
  const countryShort = resolveCountryShortDisplayName(addr.country_code, locale)

  const region =
    rawRegion && city && rawRegion.toLowerCase() === city.toLowerCase() ? '' : rawRegion

  const countryNames = [country, countryShort]
    .filter(Boolean)
    .map((name) => name.toLowerCase())
  const matchesCountry = (value: string) =>
    Boolean(value) && countryNames.includes(value.toLowerCase())

  if (matchesCountry(city) && (!region || matchesCountry(region))) {
    const label =
      countryShort && city.toLowerCase() === countryShort.toLowerCase()
        ? countryShort
        : country || city
    lines.push([label, postal].filter(Boolean).join(' '))
    return lines
  }

  const localityParts = [city, [region, postal].filter(Boolean).join(' ')].filter(Boolean)
  if (localityParts.length > 0) {
    lines.push(localityParts.join(', '))
  }

  if (country) lines.push(country)
  return lines
}

export function formatTokensCompact(tokens: string | number | undefined): string {
  const n = Number(tokens ?? 0)
  if (n >= 1_000_000) {
    return `${(n / 1_000_000).toLocaleString(undefined, { maximumFractionDigits: 1 })}M`
  }
  if (n >= 10_000) {
    return `${(n / 1_000).toLocaleString(undefined, { maximumFractionDigits: 1 })}K`
  }
  return n.toLocaleString()
}

export function formatMoneyWithCode(
  minorUnits: Int64WireValue | undefined,
  currency: string | undefined,
): string {
  const code = (currency ?? '').trim().toUpperCase()
  if (!code) return formatMoney(minorUnits, undefined)
  const digits = currencyMinorUnitDigits(code)
  const value = minorToMajorAmount(minorUnits, code, digits)
  try {
    const formatted = new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: code,
      currencyDisplay: 'narrowSymbol',
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }).format(value)
    return formatted.endsWith(code) ? formatted : `${formatted} ${code}`
  } catch {
    return `${value.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })} ${code}`
  }
}

export function isStatutoryTaxInvoice(
  invoice: Pick<InvoiceDocument, 'tax_amount' | 'seller'> | null | undefined,
): boolean {
  if (!invoice) return false
  const hasSellerTaxId = Boolean((invoice.seller?.tax_id ?? '').trim())
  const taxMinor = Math.max(0, Number(invoice.tax_amount ?? 0))
  return hasSellerTaxId && taxMinor > 0
}

export interface InvoiceItemizedDiscount {
  id?: string
  label: string
  amountMinor: number
}

export function formatDocumentDate(value: string | null | undefined): string {
  if (!value) return ''
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return value
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(parsed)
}

export function resolveInvoiceHeadlineStatement(params: {
  invoice: Pick<InvoiceDocument, 'status' | 'paid_at' | 'due_at'>
  isReceiptView: boolean
  statusState: string
  currencyCode: string
  amountDueMinor: number
  refundedMinor: number
  receiptPaidTotalMinor: number
  primaryReceiptReceivedAt?: string | null
}): string {
  const {
    invoice,
    isReceiptView,
    statusState,
    currencyCode,
    amountDueMinor,
    refundedMinor,
    receiptPaidTotalMinor,
    primaryReceiptReceivedAt,
  } = params
  const paidDate = formatDocumentDate(primaryReceiptReceivedAt || invoice.paid_at)
  const dueDate = formatDocumentDate(invoice.due_at)

  if (isReceiptView) {
    if (refundedMinor >= receiptPaidTotalMinor && receiptPaidTotalMinor > 0) {
      return `${formatMoneyWithCode(refundedMinor, currencyCode)} refunded`
    }
    if (refundedMinor > 0) {
      return `${formatMoneyWithCode(receiptPaidTotalMinor, currencyCode)} paid, ${formatMoneyWithCode(refundedMinor, currencyCode)} refunded`
    }
    const paidAmountFormatted = formatMoneyWithCode(receiptPaidTotalMinor, currencyCode)
    return paidDate ? `${paidAmountFormatted} paid on ${paidDate}` : `${paidAmountFormatted} paid`
  }

  if (statusState === 'refunded') {
    return `${formatMoneyWithCode(refundedMinor, currencyCode)} refunded`
  }
  if (statusState === 'partially_refunded') {
    return `${formatMoneyWithCode(amountDueMinor, currencyCode)} due, ${formatMoneyWithCode(refundedMinor, currencyCode)} refunded`
  }
  if (invoice.status === 'INVOICE_STATUS_PAID') {
    return `${formatMoneyWithCode(0, currencyCode)} due`
  }
  if (invoice.status === 'INVOICE_STATUS_VOID') {
    return `Invoice voided — ${formatMoneyWithCode(0, currencyCode)} due`
  }

  const dueFormatted = formatMoneyWithCode(amountDueMinor, currencyCode)
  return dueDate ? `${dueFormatted} due ${dueDate}` : `${dueFormatted} due`
}

export function resolveInvoiceItemizedDiscounts(
  invoice: Pick<InvoiceDocument, 'discounts'> | null | undefined,
): InvoiceItemizedDiscount[] {
  const items = invoice?.discounts ?? []
  return items
    .map((disc) => {
      const amount = Math.max(0, Number(disc.deducted_minor ?? disc.amount_off_minor ?? 0))
      const code = (disc.promotion_code_text || disc.coupon_name || '').trim()
      const pct =
        typeof disc.percent_off_bps === 'number' && disc.percent_off_bps > 0
          ? `${Number((disc.percent_off_bps / 100).toFixed(2))}%`
          : ''
      const descriptor = [code, pct].filter(Boolean).join(', ')
      const label = descriptor ? `Discount (${descriptor})` : 'Discount'
      return { id: disc.invoice_discount_id, label, amountMinor: amount }
    })
    .filter((item) => item.amountMinor > 0 || Boolean(item.label))
}

export function formatCreditNoteCode(creditNoteId: string | undefined): string {
  const id = (creditNoteId ?? '').trim()
  return id ? `CN-${id.slice(0, 8).toUpperCase()}` : ''
}

export function extractEditableInvoiceProfile(
  invoice: Pick<InvoiceDocument, 'billing_address' | 'buyer_tax_info'> | null | undefined,
  fallbackProfile?: Partial<BillingProfile> | null,
): Partial<BillingProfile> {
  const addr = invoice?.billing_address
  const tax = invoice?.buyer_tax_info
  const hasInvoiceBuyer = [...Object.values(addr ?? {}), ...Object.values(tax ?? {})]
    .some((value) => typeof value === 'string' && value.trim())
  if (hasInvoiceBuyer) {
    return {
      legal_name: addr?.name || tax?.legal_name || '',
      billing_email: addr?.email || '',
      tax_type: tax?.tax_type || '',
      tax_id: tax?.tax_id || '',
      country_code: addr?.country_code || tax?.country_code || '',
      address_line1: addr?.line1 || '',
      address_line2: addr?.line2 || '',
      city: addr?.city || '',
      region: addr?.region || '',
      postal_code: addr?.postal_code || '',
    }
  }
  return fallbackProfile ?? {}
}
