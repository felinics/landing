export type PaymentDeclineReason =
  | 'AUTHENTICATION_REQUIRED'
  | 'EXPIRED_CARD'
  | 'GENERIC_DECLINE'
  | 'INSUFFICIENT_FUNDS'
  | 'INVALID_CARD'
  | 'INVALID_CVC'
  | 'RESTRICTED_CARD'
  | 'VELOCITY_EXCEEDED'

const DECLINE_REASON_MAP: Record<string, PaymentDeclineReason> = {
  // Insufficient funds (Stripe / Airwallex / ISO-8583 51)
  insufficient_funds: 'INSUFFICIENT_FUNDS',
  not_sufficient_funds: 'INSUFFICIENT_FUNDS',
  low_balance: 'INSUFFICIENT_FUNDS',
  '51': 'INSUFFICIENT_FUNDS',

  // Expired card (Stripe / Airwallex / ISO-8583 54)
  expired_card: 'EXPIRED_CARD',
  card_expired: 'EXPIRED_CARD',
  '54': 'EXPIRED_CARD',

  // Invalid CVC / security code (Stripe / Airwallex / ISO-8583 N7, 82)
  invalid_cvc: 'INVALID_CVC',
  incorrect_cvc: 'INVALID_CVC',
  incomplete_cvc: 'INVALID_CVC',
  security_code_invalid: 'INVALID_CVC',
  invalid_security_code: 'INVALID_CVC',
  cvc_check_failed: 'INVALID_CVC',
  cvv_failure: 'INVALID_CVC',
  n7: 'INVALID_CVC',
  '82': 'INVALID_CVC',

  // Invalid card number / expiry (Stripe / Airwallex / ISO-8583 14, 15)
  invalid_card: 'INVALID_CARD',
  incorrect_number: 'INVALID_CARD',
  invalid_number: 'INVALID_CARD',
  incomplete_number: 'INVALID_CARD',
  invalid_card_number: 'INVALID_CARD',
  invalid_expiry_month: 'INVALID_CARD',
  invalid_expiry_year: 'INVALID_CARD',
  invalid_expiry_date: 'INVALID_CARD',
  incomplete_expiry: 'INVALID_CARD',
  invalid_account: 'INVALID_CARD',
  no_such_issuer: 'INVALID_CARD',
  '14': 'INVALID_CARD',
  '15': 'INVALID_CARD',

  // 3DS / SCA authentication required or failed (Stripe / Airwallex / ISO-8583 65)
  authentication_required: 'AUTHENTICATION_REQUIRED',
  authentication_failed: 'AUTHENTICATION_REQUIRED',
  card_not_authenticated: 'AUTHENTICATION_REQUIRED',
  three_d_secure_failed: 'AUTHENTICATION_REQUIRED',
  three_ds_authentication_failed: 'AUTHENTICATION_REQUIRED',
  '3ds_failed': 'AUTHENTICATION_REQUIRED',
  '3ds_authentication_failed': 'AUTHENTICATION_REQUIRED',
  '3ds_liability_shift_failed': 'AUTHENTICATION_REQUIRED',
  '3ds_not_supported': 'AUTHENTICATION_REQUIRED',
  no_3ds_liability_shift: 'AUTHENTICATION_REQUIRED',
  payment_intent_authentication_failure: 'AUTHENTICATION_REQUIRED',
  setup_intent_authentication_failure: 'AUTHENTICATION_REQUIRED',
  sca_required: 'AUTHENTICATION_REQUIRED',
  offline_pin_required: 'AUTHENTICATION_REQUIRED',
  online_pin_required: 'AUTHENTICATION_REQUIRED',
  pin_try_exceeded: 'AUTHENTICATION_REQUIRED',
  '65': 'AUTHENTICATION_REQUIRED',

  // Velocity / card limit exceeded (Stripe / Airwallex / ISO-8583 61)
  velocity_exceeded: 'VELOCITY_EXCEEDED',
  card_velocity_exceeded: 'VELOCITY_EXCEEDED',
  withdrawal_count_limit_exceeded: 'VELOCITY_EXCEEDED',
  withdrawal_amount_limit_exceeded: 'VELOCITY_EXCEEDED',
  amount_limit_exceeded: 'VELOCITY_EXCEEDED',
  transaction_limit_exceeded: 'VELOCITY_EXCEEDED',
  exceeds_withdrawal_limit: 'VELOCITY_EXCEEDED',
  '61': 'VELOCITY_EXCEEDED',

  // Restricted / issuer risk / online or cross-border blocked (Stripe / Airwallex / ISO-8583 05, 57, 59, 62, 63)
  restricted_card: 'RESTRICTED_CARD',
  do_not_honor: 'RESTRICTED_CARD',
  issuer_declined_do_not_honor: 'RESTRICTED_CARD',
  transaction_not_allowed: 'RESTRICTED_CARD',
  service_not_allowed: 'RESTRICTED_CARD',
  fraudulent: 'RESTRICTED_CARD',
  suspected_fraud: 'RESTRICTED_CARD',
  lost_card: 'RESTRICTED_CARD',
  stolen_card: 'RESTRICTED_CARD',
  pickup_card: 'RESTRICTED_CARD',
  merchant_blacklist: 'RESTRICTED_CARD',
  security_violation: 'RESTRICTED_CARD',
  card_not_supported: 'RESTRICTED_CARD',
  currency_not_supported: 'RESTRICTED_CARD',
  '05': 'RESTRICTED_CARD',
  '57': 'RESTRICTED_CARD',
  '59': 'RESTRICTED_CARD',
  '62': 'RESTRICTED_CARD',
  '63': 'RESTRICTED_CARD',

  // Explicit generic decline
  generic_decline: 'GENERIC_DECLINE',
  card_declined: 'GENERIC_DECLINE',
}

/**
 * Normalize raw Stripe, Airwallex, or ISO-8583 issuer decline codes into one of
 * the 8 canonical `PAYMENT_DECLINED__*` subkeys (isomorphic with backend `decline.go`).
 */
export function normalizeDeclineReason(rawCode?: string): PaymentDeclineReason {
  if (!rawCode) return 'GENERIC_DECLINE'
  const cleaned = rawCode
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
  if (!cleaned) return 'GENERIC_DECLINE'
  return DECLINE_REASON_MAP[cleaned] ?? 'GENERIC_DECLINE'
}

/**
 * Resolve a localized, actionable card-decline message from a raw gateway/issuer
 * failure code. Falls back to `errors.PAYMENT_DECLINED` when `rawCode` is empty.
 */
export function resolvePaymentDeclineMessage(
  rawCode: string | undefined,
  t: (key: string) => string,
): string {
  const trimmed = rawCode?.trim()
  if (!trimmed) return t('errors.PAYMENT_DECLINED')
  const reason = normalizeDeclineReason(trimmed)
  return t(`errors.PAYMENT_DECLINED__${reason}`)
}
