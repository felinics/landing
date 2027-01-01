export type CanonicalPaymentBrandKey =
  | 'airwallex'
  | 'stripe'
  | 'wechat'
  | 'visa'
  | 'mastercard'
  | 'amex'
  | 'unionpay'
  | 'jcb'
  | 'discover'
  | 'diners'
  | 'apple_pay'
  | 'google_pay'

const BRAND_ALIASES: Record<string, CanonicalPaymentBrandKey> = {
  airwallex: 'airwallex',
  stripe: 'stripe',
  link: 'stripe',
  stripe_link: 'stripe',
  wechat: 'wechat',
  wechat_pay: 'wechat',
  wechatpay: 'wechat',
  visa: 'visa',
  mastercard: 'mastercard',
  master_card: 'mastercard',
  amex: 'amex',
  american_express: 'amex',
  unionpay: 'unionpay',
  union_pay: 'unionpay',
  chinaunionpay: 'unionpay',
  china_unionpay: 'unionpay',
  china_union_pay: 'unionpay',
  cup: 'unionpay',
  jcb: 'jcb',
  discover: 'discover',
  diners: 'diners',
  diners_club: 'diners',
  apple_pay: 'apple_pay',
  applepay: 'apple_pay',
  google_pay: 'google_pay',
  googlepay: 'google_pay',
}

const CANONICAL_BRAND_NAMES: Record<CanonicalPaymentBrandKey, string> = {
  airwallex: 'Airwallex',
  stripe: 'Stripe',
  wechat: 'WeChat Pay',
  visa: 'Visa',
  mastercard: 'Mastercard',
  amex: 'American Express',
  unionpay: 'UnionPay',
  jcb: 'JCB',
  discover: 'Discover',
  diners: 'Diners Club',
  apple_pay: 'Apple Pay',
  google_pay: 'Google Pay',
}

const RAW_BRAND_NAME_OVERRIDES: Record<string, string> = {
  link: 'Stripe Link',
  stripe_link: 'Stripe Link',
  paypal: 'PayPal',
  cashapp: 'Cash App',
  cash_app: 'Cash App',
}

function normalizeRawToken(raw: string | null | undefined): string {
  return (raw ?? '').trim().toLowerCase().replace(/[\s-]+/g, '_')
}

export function normalizePaymentBrandKey(raw: string | null | undefined): CanonicalPaymentBrandKey | '' {
  const token = normalizeRawToken(raw)
  if (!token) return ''
  return BRAND_ALIASES[token] ?? ''
}

export function resolveKnownBrandDisplayName(raw: string | null | undefined): string {
  const token = normalizeRawToken(raw)
  if (!token) return ''
  if (RAW_BRAND_NAME_OVERRIDES[token]) return RAW_BRAND_NAME_OVERRIDES[token]!
  const canonical = BRAND_ALIASES[token]
  return canonical ? CANONICAL_BRAND_NAMES[canonical] : ''
}
