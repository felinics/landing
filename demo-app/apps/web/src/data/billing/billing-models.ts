// ─── Wallet (finance.models.v1) ───

export type WalletFundingType =
  | 'WALLET_FUNDING_TYPE_UNSPECIFIED'
  | 'WALLET_FUNDING_TYPE_PAID'
  | 'WALLET_FUNDING_TYPE_PROMOTIONAL'
  | (string & {})

/** protojson serializes int64 as a STRING; fixtures may still carry a number. */
export type Int64WireValue = string | number

export interface TeamWallet {
  wallet_id?: string
  team_id?: string
  currency?: string
  /** LLM-spendable amount: remaining credit blocks minus holds, never below 0. */
  available?: Int64WireValue
  /** Remaining credit blocks, paid plus promotional. */
  balance?: Int64WireValue
  reserved_minor_units?: Int64WireValue
  /** Alias for reserved/frozen minor units if returned by newer gateways. */
  frozen_balance_minor_units?: Int64WireValue
  paid_balance_minor_units?: Int64WireValue
  promotional_balance_minor_units?: Int64WireValue
  /** Earliest expiry of the promotional balance; unset when none of it expires. */
  promotional_next_expiry_at?: string | null
  promotional_next_expiry_minor_units?: Int64WireValue
  debt_outstanding_minor_units?: Int64WireValue
  /** Balance shown to the user: remaining credit blocks minus outstanding debt. May be negative. */
  display_balance_minor_units?: Int64WireValue
}

export interface LLMUsageDetail {
  model?: string
  input_tokens?: Int64WireValue
  output_tokens?: Int64WireValue
}

export interface WalletTransaction {
  wallet_txn_id?: string
  funding_type?: WalletFundingType
  type?: string
  direction?: 'CREDIT' | 'DEBIT' | (string & {})
  amount?: Int64WireValue
  reference_type?: string
  reference_id?: string
  idempotency_key?: string
  occurred_at?: string | null
  /** Present only for LLM overage charges (reference_type=spend_session), enriched server-side. */
  llm_details?: LLMUsageDetail | null
  /** Human-readable operator note for manual adjustments, promo grants, or revocations. */
  reason?: string | null
  /** Standard invoice number (e.g. K7M4P9X2-0001) populated server-side when reference_type=invoice. */
  invoice_no?: string | null
}

export type WalletTransactionCategory = 'ALL' | 'TOPUP' | 'PROMO' | 'CHARGE' | 'REFUND'

export interface ListWalletTransactionsResponse {
  transactions: WalletTransaction[]
  total?: Int64WireValue
  has_more?: boolean
  has_prev?: boolean
  next_cursor?: string
  prev_cursor?: string
}

export type PromoCreditOrigin =
  | 'PROMO_CREDIT_ORIGIN_REWARD'
  | 'PROMO_CREDIT_ORIGIN_MANUAL'
  | 'PROMO_CREDIT_ORIGIN_MIGRATION'
  | (string & {})

export type PromoCreditStatus =
  | 'PROMO_CREDIT_BLOCK_STATUS_AVAILABLE'
  | 'PROMO_CREDIT_BLOCK_STATUS_DEPLETED'
  | 'PROMO_CREDIT_BLOCK_STATUS_EXPIRED'
  | 'PROMO_CREDIT_BLOCK_STATUS_REVOKED'
  | (string & {})

/** One complimentary credit grant on the team wallet (finance.models.v1.PortalPromoCredit). */
export interface PromoCredit {
  block_id?: string
  currency?: string
  amount_minor_units?: Int64WireValue
  remaining_minor_units?: Int64WireValue
  /** Absent when the credit does not expire. */
  expires_at?: string | null
  origin?: PromoCreditOrigin
  granted_at?: string | null
  status?: PromoCreditStatus
  reason?: string | null
}

export interface ListMyPromoCreditsResponse {
  credits: PromoCredit[]
  total?: Int64WireValue
}

// ─── Invoice (finance.models.v1) ───

export type InvoiceStatus =
  | 'INVOICE_STATUS_DRAFT'
  | 'INVOICE_STATUS_OPEN'
  | 'INVOICE_STATUS_PAID'
  | 'INVOICE_STATUS_VOID'
  | 'INVOICE_STATUS_UNCOLLECTIBLE'
  | (string & {})

export interface Invoice {
  updated_at?: string | null
  team_id?: string
  subscription_id?: string
  invoice_id?: string
  invoice_no?: string
  summary_description?: string
  correlation_type?: string
  status?: InvoiceStatus
  subtotal_amount?: Int64WireValue
  discount_amount?: Int64WireValue
  credit_applied_amount?: Int64WireValue
  tax_amount?: Int64WireValue
  total_amount?: Int64WireValue
  amount_due?: Int64WireValue
  paid_amount?: Int64WireValue
  outstanding_amount?: Int64WireValue
  payable?: boolean
  refunded_amount?: Int64WireValue
  currency?: string
  due_at?: string | null
  issued_at?: string | null
  paid_at?: string | null
  created_at?: string | null
  /** PLATFORM | STRIPE. Stripe-sourced invoices are settled by Stripe, never paid from the portal. */
  source?: 'PLATFORM' | 'STRIPE' | (string & {})
  hosted_invoice_url?: string
  period_start?: string | null
  period_end?: string | null
}

export interface ListInvoicesResponse {
  invoices: Invoice[]
  total?: Int64WireValue
}

// ─── Workspace Buyer Billing Profile & Printable Invoice Document ───

export interface BillingProfile {
  team_id?: string
  legal_name?: string
  billing_email?: string
  tax_type?: string
  tax_id?: string
  country_code?: string
  address_line1?: string
  address_line2?: string
  city?: string
  region?: string
  postal_code?: string
  updated_at?: string | null
}

export interface GetBillingProfileResponse {
  profile?: BillingProfile | null
  team_display_name?: string
}

export interface UpsertBillingProfileInput {
  legal_name: string
  billing_email: string
  tax_type: string
  tax_id: string
  country_code: string
  address_line1: string
  address_line2: string
  city: string
  region: string
  postal_code: string
}

export interface SellerProfile {
  legal_name?: string
  brand_name?: string
  registration_label?: string
  registration_no?: string
  tax_id_label?: string
  tax_id?: string
  support_email?: string
  website?: string
  address_line1?: string
  address_line2?: string
  city?: string
  region?: string
  postal_code?: string
  country_code?: string
  invoice_footer_note?: string
}

export interface InvoiceDiscountItem {
  invoice_discount_id: string
  promotion_code_text?: string
  coupon_name?: string
  discount_type?: string
  percent_off_bps?: number
  amount_off_minor?: Int64WireValue
  deducted_minor?: Int64WireValue
}

export interface InvoiceLineItem {
  invoice_line_id: string
  line_type?: string
  description?: string
  item_code?: string
  quantity?: number | string
  unit_amount?: Int64WireValue
  line_amount?: Int64WireValue
  period_start?: string | null
  period_end?: string | null
}

export interface InvoiceReceiptItem {
  receipt_id: string
  invoice_id: string
  receipt_no?: string
  method?: string
  amount?: Int64WireValue
  currency?: string
  provider_code?: string
  external_id?: string
  status?: 'RECEIPT_STATUS_POSTED' | 'RECEIPT_STATUS_REVERSED' | (string & {})
  received_at?: string | null
  intent_id?: string
  provider_type?: string
  instrument_type?: string
  instrument_brand?: string
  instrument_last4?: string
  wallet_type?: string
}

export interface InvoiceCreditNoteItem {
  credit_note_id?: string
  invoice_id?: string
  amount?: Int64WireValue
  reason?: string | null
  status?:
    | 'CREDIT_NOTE_STATUS_UNSPECIFIED'
    | 'CREDIT_NOTE_STATUS_DRAFT'
    | 'CREDIT_NOTE_STATUS_ISSUED'
    | 'CREDIT_NOTE_STATUS_VOID'
    | (string & {})
  issued_by_user_id?: string | null
  created_at?: string | null
}

export interface InvoiceRefundItem {
  refund_id: string
  credit_note_id?: string
  amount?: Int64WireValue
  method?: string
  status?: 'REFUND_STATUS_SUCCEEDED' | (string & {})
  succeeded_at?: string | null
  currency?: string
}

export interface InvoiceBillingAddress {
  name?: string
  email?: string
  line1?: string
  line2?: string
  city?: string
  region?: string
  postal_code?: string
  country_code?: string
}

export interface InvoiceBuyerTaxInfo {
  legal_name?: string
  tax_type?: string
  tax_id?: string
  country_code?: string
}

export interface InvoiceDocument extends Invoice {
  billing_address?: InvoiceBillingAddress | null
  buyer_tax_info?: InvoiceBuyerTaxInfo | null
  seller?: SellerProfile | null
  discounts?: InvoiceDiscountItem[]
}

export interface InvoiceDocumentResponse {
  invoice: InvoiceDocument
  lines?: InvoiceLineItem[]
  receipts?: InvoiceReceiptItem[]
  credit_notes?: InvoiceCreditNoteItem[]
  refunds?: InvoiceRefundItem[]
  team_display_name?: string
}

export interface UpdateInvoiceBuyerInfoInput extends UpsertBillingProfileInput {
  save_as_workspace_default: boolean
}

export interface UpdateInvoiceBuyerInfoResponse {
  invoice: InvoiceDocument
}

// ─── Subscription / Plan (subscription.models.v1) ───

export type SubscriptionStatus =
  | 'SUBSCRIPTION_STATUS_PENDING_ACTIVATION'
  | 'SUBSCRIPTION_STATUS_PROVISIONING'
  | 'SUBSCRIPTION_STATUS_ACTIVE'
  | 'SUBSCRIPTION_STATUS_PAST_DUE'
  | 'SUBSCRIPTION_STATUS_SUSPENDED'
  | 'SUBSCRIPTION_STATUS_CANCELLED'
  | 'SUBSCRIPTION_STATUS_EXPIRED'
  | (string & {})

export type RenewalMode =
  | 'RENEWAL_MODE_AUTO_RENEW'
  | 'RENEWAL_MODE_EXPIRE_AT_PERIOD_END'
  | (string & {})

export interface PlanVersionPrice {
  plan_version_price_id?: string
  currency_code?: string
  /** int64-as-string, minor units (cents). "2000" = $20.00. */
  list_price_cents?: string
  /** ISO-8601 duration of one billing cycle, e.g. "P1M" (monthly), "P1Y" (yearly). */
  billing_interval_iso8601?: string
}

export interface PlanVersion {
  prices?: PlanVersionPrice[]
}

export interface Plan {
  plan_id?: string
  name?: string
  description?: string
  code?: string
  current_version?: PlanVersion
}

export interface SubscriptionItem {
  subscription_item_id?: string
  status?: string
  plan_id?: string
  quantity?: number
  plan?: Plan
  price_id?: string
  /** The price row this item is billed on (grandfathered prices included). Absent for granted items. */
  price?: PlanVersionPrice
}

/** One pending plan change that takes effect at `effective_at`. Protojson omits it when unset. */
export interface PendingChange {
  target_plan_version_id?: string
  target_plan_name?: string
  /** ISO-8601 billing interval of the target price row, e.g. "P1Y". */
  target_billing_interval?: string
  effective_at?: string | null
}

export type SubscriptionDriver =
  | 'SUBSCRIPTION_DRIVER_STRIPE'
  | 'SUBSCRIPTION_DRIVER_PLATFORM_FIXED_TERM'
  | 'SUBSCRIPTION_DRIVER_PLATFORM_BILLING'
  | (string & {})

export interface ActiveSubscriptionDiscount {
  applied_discount_id?: string
  coupon_id?: string
  coupon_name?: string
  promotion_code?: string
  discount_type?: 'COUPON_DISCOUNT_TYPE_PERCENTAGE' | 'COUPON_DISCOUNT_TYPE_FIXED_AMOUNT' | (string & {})
  percent_off_bps?: number
  amount_off_minor?: Int64WireValue
  currency_code?: string
  duration?: 'COUPON_DURATION_ONCE' | 'COUPON_DURATION_REPEATING' | 'COUPON_DURATION_FOREVER' | (string & {})
  remaining_cycles?: number
  applies_to_next_renewal?: boolean
}

export interface Subscription {
  subscription_id?: string
  team_id?: string
  namespace?: string
  status?: SubscriptionStatus
  renewal_mode?: RenewalMode
  current_period_start?: string | null
  current_period_end?: string | null
  activated_at?: string | null
  origin?: string
  driver?: SubscriptionDriver
  items?: SubscriptionItem[]
  /** True for the team's current BASE plan in this namespace. ADDON subscriptions are always false. */
  effective_base?: boolean
  pending_change?: PendingChange | null
  cancel_at?: string | null
  past_due_since?: string | null
  cancel_at_period_end?: boolean
  billing_cycle_anchor?: string | null
  billed_through?: string | null
  default_mandate_id?: string
  dunning_attempt_count?: number
  next_dunning_at?: string | null
  active_renewal_invoice_id?: string
  active_upgrade_invoice_id?: string
  active_discounts?: ActiveSubscriptionDiscount[]
  next_renewal_subtotal_minor?: Int64WireValue
  next_renewal_amount_due_minor?: Int64WireValue
  next_renewal_currency?: string
}

// ─── Billing usage & settings (llm.portal.v1) ───

export interface IncludedBudgetUsage {
  /** false when the workspace has no metered token entitlement (pay-as-you-go / no plan). */
  has_budget?: boolean
  limit_micros?: string
  used_micros?: string
  remaining_micros?: string
}

export interface OverageUsage {
  /** Accrued overage usage charged to the wallet this period (Credit micros). */
  total_micros?: string
}

export interface BillingModelUsage {
  model?: string
  requests?: string
  input_tokens?: string
  output_tokens?: string
  included_micros?: string
  wallet_micros?: string
}

export interface BillingUsage {
  /** Current billing window [period_start, period_end); period_end is the reset time. */
  period_start?: string | null
  period_end?: string | null
  included?: IncludedBudgetUsage | null
  overage?: OverageUsage | null
  models?: BillingModelUsage[]
  total_requests?: string
  total_input_tokens?: string
  total_output_tokens?: string
}

export interface BillingSettings {
  /** When true, exhausting the included budget spills over to the wallet (pay-as-you-go). */
  overage_enabled: boolean
  /** Monthly overage cap in Credit micros; "0" means no cap (wallet balance is the only ceiling). */
  overage_cap_credit_micros?: string
  updated_at?: string | null
  revision: string
}

export interface UpdateBillingSettingsInput {
  expected_revision: string
  overage_enabled: boolean
  overage_cap_credit_micros?: string
}

// ─── Bot Sandbox resource metrics ───

export type SandboxMetricKey = 'cpu' | 'disk' | 'memory'

export interface SandboxMetricUsage {
  key: SandboxMetricKey
  /** Effective capacity limit, in cores or GiB; absent means unknown. */
  quota?: number
  /** Actual resource usage; absent until Team-level telemetry is available. */
  used?: number
  /** Reserved for resource overage billing, which is not yet available. */
  overage?: number
}

export interface SandboxMetricsUsage {
  metrics?: SandboxMetricUsage[]
}

export interface ComputerAmounts {
  cpuMillicores?: number
  memoryBytes?: number
  storageBytes?: number
}

// ─── Activation code & renewal discount presentation models ───

export interface ActivationCodeRedemption {
  team_id?: string
  redeemed_by_user_id?: string
  idempotency_key?: string
  activation_code_redemption_id?: string
  activation_code_id?: string
  subscription_id?: string
  redeemed_at?: string | null
  wallet_status?: string
  wallet_amount_minor?: Int64WireValue
  wallet_currency?: string
  wallet_expires_at?: string | null
}

export interface RedeemCodeResponse {
  outcome?: string
  redemption?: ActivationCodeRedemption | null
  applied_discount?: ActiveSubscriptionDiscount | null
}

export type DiscountDisplayContext = 'renewal' | 'standby'

export type DiscountTranslateFn = (key: string, named?: Record<string, unknown>) => string

export interface SubscriptionNextRenewalQuote {
  subtotalMinor: number
  amountDueMinor: number
  currency: string
}

export interface MeterSegments {
  /** Percent of the bar filled by usage inside the quota. */
  used: number
  /** Percent of the bar filled by usage past the quota. */
  overage: number
}

export interface PlanPrice {
  /** Minor units (cents) as a number. 0 means a free plan. */
  cents: number
  currency: string
  /** Raw ISO-8601 billing interval ("P1M" / "P1Y"), if the version carries one. */
  interval?: string
}

// ─── Storefront (subscription.portal.v1) ───

export type StorefrontSurface =
  | 'STOREFRONT_SURFACE_UNSPECIFIED'
  | 'STOREFRONT_SURFACE_DEFAULT'
  | 'STOREFRONT_SURFACE_NEW_TEAM'

export type StorefrontCardState =
  | 'STOREFRONT_CARD_STATE_UNSPECIFIED'
  | 'STOREFRONT_CARD_STATE_AVAILABLE'
  | 'STOREFRONT_CARD_STATE_CURRENT'
  | 'STOREFRONT_CARD_STATE_INCLUDED'
  | (string & {})

export type StorefrontCtaKind =
  | 'STOREFRONT_CTA_KIND_UNSPECIFIED'
  | 'STOREFRONT_CTA_KIND_SUBSCRIBE'
  | 'STOREFRONT_CTA_KIND_CONTACT'
  | 'STOREFRONT_CTA_KIND_EXTERNAL'
  | 'STOREFRONT_CTA_KIND_NONE'
  | 'STOREFRONT_CTA_KIND_START_FREE_TEAM'
  | (string & {})

export type StorefrontChangeTiming =
  | 'STOREFRONT_CHANGE_TIMING_UNSPECIFIED'
  | 'STOREFRONT_CHANGE_TIMING_NONE'
  | 'STOREFRONT_CHANGE_TIMING_IMMEDIATE'
  | 'STOREFRONT_CHANGE_TIMING_PERIOD_END'
  | (string & {})

export interface StorefrontFeature {
  text?: string
  entitlement_key?: string
  emphasis?: boolean
}

export interface StorefrontGrant {
  granted?: boolean
  expires_at?: string | null
}

export interface StorefrontEligibility {
  eligible?: boolean
  reason?: string
}

export interface StorefrontCard {
  listing_id?: string
  code?: string
  target_plan_id?: string
  target_offer_package_id?: string
  locale?: string
  name?: string
  tagline?: string
  description?: string
  features?: StorefrontFeature[]
  currency_code?: string
  price_cents?: Int64WireValue
  original_price_cents?: Int64WireValue
  period_iso8601?: string
  price_suffix?: string
  price_note?: string
  cta_kind?: StorefrontCtaKind
  cta_url?: string
  cta_label?: string
  highlighted?: boolean
  state?: StorefrontCardState
  grant?: StorefrontGrant | null
  eligibility?: StorefrontEligibility | null
  is_default_plan?: boolean
  scheduled_at?: string | null
  change_timing?: StorefrontChangeTiming
  change_effective_at?: string | null
}

export interface StorefrontResponse {
  cards?: StorefrontCard[]
  current_listing_id?: string
  resolved_locale?: string
  region_code?: string
  [key: string]: unknown
}

// ─── Payments, Instruments, Intents & Subscription Checkout ───

export type PaymentUnavailableReason =
  | 'currency not supported'
  | 'minimum amount not met'
  | 'exceeds maximum amount'
  | (string & {})

export interface PaymentOption {
  provider_code?: string
  provider_type?: string
  provider_name?: string
  payment_mode?: 'redirect' | 'embedded' | (string & {})
  is_default_topup?: boolean
  supports_mit?: boolean
  is_default_subscription?: boolean
  available?: boolean
  unavailable_reason?: PaymentUnavailableReason
  min_amount_cents?: Int64WireValue
  max_amount_cents?: Int64WireValue
  is_prod?: boolean
}

export interface PaymentOptions {
  providers: PaymentOption[]
  self_serve_billing_open: boolean
}

export type CheckoutMountKind =
  | 'AIRWALLEX_HPP'
  | 'AIRWALLEX_DROPIN'
  | 'STRIPE_PAYMENT_ELEMENT'
  | 'STRIPE_SETUP_ELEMENT'
  | 'REDIRECT_URL'
  | (string & {})

export interface ClientCheckoutDescriptor {
  mount_kind?: CheckoutMountKind
  provider_code?: string
  env?: string
  publishable_key?: string
  intent_id?: string
  consent_id?: string
  client_secret?: string
  customer_id?: string
  currency?: string
  country_code?: string
  redirect_url?: string
  apple_pay_merchant?: string
}

export interface PaymentCheckoutResult {
  mountKind: string
  providerCode?: string
  intentId?: string
  consentId?: string
}

export type PaymentInstrumentType =
  | 'PAYMENT_INSTRUMENT_TYPE_UNSPECIFIED'
  | 'PAYMENT_INSTRUMENT_TYPE_WALLET'
  | 'PAYMENT_INSTRUMENT_TYPE_CARD'
  | 'PAYMENT_INSTRUMENT_TYPE_WECHAT_AGREEMENT'
  | 'PAYMENT_INSTRUMENT_TYPE_BANK_ACCOUNT'
  | 'PAYMENT_INSTRUMENT_TYPE_APPLE_PAY'
  | 'PAYMENT_INSTRUMENT_TYPE_GOOGLE_PAY'
  | 'PAYMENT_INSTRUMENT_TYPE_WECHAT_PAY'
  | (string & {})

export type PaymentInstrumentStatus =
  | 'PAYMENT_INSTRUMENT_STATUS_UNSPECIFIED'
  | 'PAYMENT_INSTRUMENT_STATUS_ACTIVE'
  | 'PAYMENT_INSTRUMENT_STATUS_DISABLED'
  | 'PAYMENT_INSTRUMENT_STATUS_EXPIRED'
  | 'PAYMENT_INSTRUMENT_STATUS_REVOKED'
  | (string & {})

export type PaymentMandateStatus =
  | 'PAYMENT_MANDATE_STATUS_UNSPECIFIED'
  | 'PAYMENT_MANDATE_STATUS_PENDING'
  | 'PAYMENT_MANDATE_STATUS_REQUIRES_ACTION'
  | 'PAYMENT_MANDATE_STATUS_ACTIVE'
  | 'PAYMENT_MANDATE_STATUS_REVOKED'
  | 'PAYMENT_MANDATE_STATUS_EXPIRED'
  | (string & {})

export type PaymentIntentStatus =
  | 'PAYMENT_INTENT_STATUS_UNSPECIFIED'
  | 'PAYMENT_INTENT_STATUS_CREATED'
  | 'PAYMENT_INTENT_STATUS_DISPATCHING'
  | 'PAYMENT_INTENT_STATUS_PENDING'
  | 'PAYMENT_INTENT_STATUS_REQUIRES_ACTION'
  | 'PAYMENT_INTENT_STATUS_UNKNOWN'
  | 'PAYMENT_INTENT_STATUS_SUCCEEDED'
  | 'PAYMENT_INTENT_STATUS_FAILED'
  | 'PAYMENT_INTENT_STATUS_CANCELLED'
  | (string & {})

export interface PaymentInstrument {
  payment_instrument_id?: string
  team_id?: string
  instrument_type?: PaymentInstrumentType
  provider_code?: string
  provider_type?: string
  provider_name?: string
  provider_is_prod?: boolean
  provider_active?: boolean
  provider_reference?: string
  currency?: string
  status?: PaymentInstrumentStatus
  display_name?: string
  expires_at?: string | null
  created_at?: string | null
  updated_at?: string | null
  provider_id?: string
  display_brand?: string
  display_last4?: string
  exp_month?: number
  exp_year?: number
  wallet_type?: string
  is_team_default?: boolean
  mandate_id?: string
  mandate_status?: PaymentMandateStatus | string
  supports_mit?: boolean
  bound_to_active_subscription?: boolean
}

export interface PaymentIntent {
  team_id?: string
  intent_id?: string
  invoice_id?: string
  amount_cents?: Int64WireValue
  currency?: string
  status?: PaymentIntentStatus
  provider_code?: string
  failure_category?: string
  failure_code?: string
  payment_url?: string
  checkout?: ClientCheckoutDescriptor | null
  created_at?: string | null
  updated_at?: string | null
}

export interface WalletTopup {
  /** SUCCEEDED (saved-card direct debit) | REQUIRES_ACTION (3DS challenge) | REQUIRES_PAYMENT */
  status?: 'SUCCEEDED' | 'REQUIRES_ACTION' | 'REQUIRES_PAYMENT' | (string & {})
  invoice_id?: string
  intent_id?: string
  /** Redirect mode: non-empty HTTPS URL. */
  payment_url?: string
  /** Provider-neutral checkout descriptor (embedded or hosted redirect). */
  checkout?: ClientCheckoutDescriptor | null
}

export type WalletTopupResult = WalletTopup

export interface CreateWalletTopupInput {
  amountCents?: number
  amount_cents?: Int64WireValue
  providerCode?: string
  provider_code?: string
  paymentInstrumentId?: string
  payment_instrument_id?: string
  idempotencyKey?: string
  idempotency_key?: string
  returnPath?: string
  return_path?: string
  teamId?: string
}

export type WalletTopupInput = CreateWalletTopupInput

export interface CheckoutDiscountBreakdown {
  coupon_id?: string
  coupon_name?: string
  promotion_code?: string
  discount_type?: 'COUPON_DISCOUNT_TYPE_PERCENTAGE' | 'COUPON_DISCOUNT_TYPE_FIXED_AMOUNT' | (string & {})
  percent_off_bps?: number
  amount_off_minor?: Int64WireValue
  sequence_order?: number
  base_amount_minor?: Int64WireValue
  deducted_minor?: Int64WireValue
}

export interface PreviewSubscriptionCheckoutInput {
  planId: string
  billingInterval: string
  promotionCode?: string
}

export interface SubscriptionCheckoutPreview {
  subtotal_minor?: Int64WireValue
  discount_minor?: Int64WireValue
  tax_minor?: Int64WireValue
  amount_due_minor?: Int64WireValue
  currency?: string
  currency_decimal_places?: number
  discount_breakdown?: CheckoutDiscountBreakdown[]
}

export interface CreateSubscriptionCheckoutInput {
  planId: string
  billingInterval: string
  promotionCode?: string
  providerCode?: string
  paymentInstrumentId?: string
  idempotencyKey: string
}

export interface CreateSubscriptionCheckoutResult {
  status?: 'ACTIVATED' | 'REQUIRES_PAYMENT' | 'REQUIRES_ACTION' | 'REQUIRES_SETUP' | (string & {})
  subscription_id?: string
  invoice_id?: string
  intent_id?: string
  mandate_id?: string
  checkout?: ClientCheckoutDescriptor | null
}

export interface PreviewSubscriptionChangeInput {
  subscriptionId: string
  targetPlanId: string
  targetBillingInterval: string
  timing?: 'IMMEDIATE' | 'PERIOD_END'
}

export interface SubscriptionChangePreview {
  timing?: 'IMMEDIATE' | 'PERIOD_END' | (string & {})
  proration_timestamp?: string | null
  preview_fingerprint?: string
  unused_credit_minor?: Int64WireValue
  forfeited_credit_minor?: Int64WireValue
  new_charge_minor?: Int64WireValue
  discount_minor?: Int64WireValue
  amount_due_minor?: Int64WireValue
  currency?: string
  currency_decimal_places?: number
  next_period_end?: string | null
  discount_breakdown?: CheckoutDiscountBreakdown[]
}

export interface ChangeSubscriptionPlanInput {
  subscriptionId: string
  targetPlanId: string
  targetBillingInterval: string
  timing?: 'IMMEDIATE' | 'PERIOD_END'
  paymentInstrumentId?: string
  providerCode?: string
  prorationTimestamp?: string | null
  previewFingerprint?: string
  acknowledgeForfeitedCredit?: boolean
  idempotencyKey: string
}

export interface ChangeSubscriptionPlanResult {
  timing?: 'IMMEDIATE' | 'PERIOD_END' | (string & {})
  status?: 'APPLIED' | 'SCHEDULED' | 'REQUIRES_ACTION' | 'REQUIRES_PAYMENT' | (string & {})
  subscription?: Subscription | null
  pending_change?: PendingChange | null
  invoice_id?: string
  intent_id?: string
  checkout?: ClientCheckoutDescriptor | null
}

export interface PayPastDueSubscriptionInvoiceInput {
  reviewedQuote: string
  subscriptionId: string
  mandateId?: string
  paymentInstrumentId?: string
  providerCode?: string
  idempotencyKey: string
}

export interface PayPastDueSubscriptionInvoiceResult {
  status?: 'PAID' | 'REQUIRES_ACTION' | 'REQUIRES_PAYMENT' | (string & {})
  invoice_id?: string
  intent_id?: string
  subscription?: Subscription | null
  checkout?: ClientCheckoutDescriptor | null
}

export interface PaymentMethodSetupSessionResult {
  mandate_id?: string
  status?: PaymentMandateStatus
  checkout?: ClientCheckoutDescriptor | null
  [key: string]: unknown
}

export interface ConfirmPaymentMethodSetupInput {
  mandateId: string
  setAsDefault?: boolean
  retryOpenInvoice?: boolean
  fromRedirect?: boolean
}

export interface SetupRetryIntent {
  intent_id?: string
  team_id?: string
  invoice_id?: string
  amount_cents?: Int64WireValue
  currency?: string
  status?: PaymentIntentStatus
  provider_code?: string
  external_id?: string
  payment_url?: string
  initiation_type?: string
  payment_instrument_id?: string
  mandate_id?: string
  failure_category?: string
  failure_code?: string
  failure_message?: string
  checkout?: ClientCheckoutDescriptor | null
  created_at?: string | null
  updated_at?: string | null
}

export interface SetupRetryTarget {
  intentId: string
  invoiceId: string
  subscriptionId: string
}

export interface ConfirmPaymentMethodSetupResult {
  /** Derived locally by matching the retry receipt with the approved quote. */
  verifiedRetry?: SetupRetryTarget
  payment_method?: PaymentInstrument | null
  mandate_status?: PaymentMandateStatus
  open_invoice_retried?: boolean
  retry_intent?: SetupRetryIntent | null
}

export type SetupConfirmationOutcome =
  | { kind: 'mandate-failed' }
  | { kind: 'mandate-incomplete' }
  | { kind: 'saved-retry-action' }
  | { kind: 'saved-retry-processing' }
  | { kind: 'saved-retry-failed'; failureCode?: string }
  | { kind: 'saved-and-paid' }
  | { kind: 'saved' }
  | { kind: 'saved-retry-skipped' }
  | { kind: 'saved-retry-unverified' }
