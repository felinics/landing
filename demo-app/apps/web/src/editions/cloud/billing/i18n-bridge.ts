import type {
  BillingPeriodTranslate,
  DiscountTranslateFn,
  InvoiceTranslateFn,
  MemohPayTranslateFn,
  WalletTranslateFn,
} from '@/data'
import { getMessages, type Messages } from '@/infra/i18n'

function numArg(named: Record<string, unknown> | undefined, key: string, fallback = 1): number {
  const val = named?.[key]
  if (typeof val === 'number' && Number.isFinite(val)) return val
  if (typeof val === 'string' && val.trim() && Number.isFinite(Number(val))) return Number(val)
  return fallback
}

function strArg(named: Record<string, unknown> | undefined, key: string): string {
  const val = named?.[key]
  return val === undefined || val === null ? '' : String(val)
}

/**
 * Factory builders for 1.0-compatible formatter helpers in `@/data/billing/`
 * that accept a `t(key, named?, plural?)` callback. Binding `m` per call site
 * lets React Compiler invalidate memoized billing labels when the active locale
 * flips while keeping every message call static for Paraglide tree-shaking.
 */
export function createBillingPeriodT(m: Messages = getMessages()): BillingPeriodTranslate {
  return (key, named, plural) => {
    const count = numArg(named, 'count', plural)
    switch (key) {
      case 'billing.periodSuffix.day':
        return m.billing_periodSuffix_day({ count })
      case 'billing.periodSuffix.week':
        return m.billing_periodSuffix_week({ count })
      case 'billing.periodSuffix.month':
        return m.billing_periodSuffix_month({ count })
      case 'billing.periodSuffix.year':
        return m.billing_periodSuffix_year({ count })
      case 'billing.periodName.day':
        return m.billing_periodName_day({ count })
      case 'billing.periodName.week':
        return m.billing_periodName_week({ count })
      case 'billing.periodName.month':
        return m.billing_periodName_month({ count })
      case 'billing.periodName.quarter':
        return m.billing_periodName_quarter()
      case 'billing.periodName.year':
        return m.billing_periodName_year({ count })
      case 'billing.plans.monthlyOnly':
        return m.billing_plans_monthlyOnly()
      case 'billing.plans.quarterlyOnly':
        return m.billing_plans_quarterlyOnly()
      case 'billing.plans.yearlyOnly':
        return m.billing_plans_yearlyOnly()
      case 'billing.plans.periodOnly':
        return m.billing_plans_periodOnly({ period: strArg(named, 'period') })
      case 'billing.plans.scheduledChangeWithPeriod':
        return m.billing_plans_scheduledChangeWithPeriod({
          date: strArg(named, 'date'),
          plan: strArg(named, 'plan'),
          period: strArg(named, 'period'),
        })
      case 'billing.plans.scheduledChange':
        return m.billing_plans_scheduledChange({
          date: strArg(named, 'date'),
          plan: strArg(named, 'plan'),
        })
      case 'billing.plans.fixedTermExpiresOn':
        return m.billing_plans_fixedTermExpiresOn({ date: strArg(named, 'date') })
      case 'billing.plans.cancelAtPeriodEnd':
        return m.billing_plans_cancelAtPeriodEnd()
      default:
        return key
    }
  }
}

export function createDiscountT(m: Messages = getMessages()): DiscountTranslateFn {
  return (key, named) => {
    switch (key) {
      case 'billing.discount.durationForever':
        return m.billing_discount_durationForever()
      case 'billing.discount.durationRepeating':
        return m.billing_discount_durationRepeating({ count: numArg(named, 'count', 0) })
      case 'billing.discount.durationOnceStandby':
        return m.billing_discount_durationOnceStandby()
      case 'billing.discount.durationOnceRenewal':
        return m.billing_discount_durationOnceRenewal()
      case 'billing.discount.itemWithMeta':
        return m.billing_discount_itemWithMeta({
          name: strArg(named, 'name'),
          meta: strArg(named, 'meta'),
        })
      default:
        return key
    }
  }
}

export function createInvoiceT(m: Messages = getMessages()): InvoiceTranslateFn {
  return (key) => {
    switch (key) {
      case 'billing.invoiceStatus.draft':
        return m.billing_invoiceStatus_draft()
      case 'billing.invoiceStatus.open':
        return m.billing_invoiceStatus_open()
      case 'billing.invoiceStatus.paid':
        return m.billing_invoiceStatus_paid()
      case 'billing.invoiceStatus.refunded':
        return m.billing_invoiceStatus_refunded()
      case 'billing.invoiceStatus.partiallyRefunded':
        return m.billing_invoiceStatus_partiallyRefunded()
      case 'billing.invoiceStatus.void':
        return m.billing_invoiceStatus_void()
      case 'billing.invoiceStatus.uncollectible':
        return m.billing_invoiceStatus_uncollectible()
      case 'billing.invoiceStatus.unknown':
        return m.billing_invoiceStatus_unknown()
      case 'billing.invoices.correlation.subscription':
        return m.billing_invoices_correlation_subscription()
      case 'billing.invoices.correlation.renewal':
        return m.billing_invoices_correlation_renewal()
      case 'billing.invoices.correlation.upgrade':
        return m.billing_invoices_correlation_upgrade()
      case 'billing.invoices.correlation.topUp':
        return m.billing_invoices_correlation_topUp()
      case 'billing.invoices.correlation.default':
        return m.billing_invoices_correlation_default()
      case 'billing.pay.methodWechatPay':
        return m.billing_pay_methodWechatPay()
      case 'billing.paymentMethods.cardFallback':
        return m.billing_paymentMethods_cardFallback()
      default:
        return key
    }
  }
}

export function createWalletT(m: Messages = getMessages()): WalletTranslateFn {
  return (key) => {
    switch (key) {
      case 'billing.walletTransactions.types.promoExpired':
        return m.billing_walletTransactions_types_promoExpired()
      case 'billing.walletTransactions.types.promoRevoked':
        return m.billing_walletTransactions_types_promoRevoked()
      case 'billing.walletTransactions.types.promoGranted':
        return m.billing_walletTransactions_types_promoGranted()
      case 'billing.walletTransactions.types.topUp':
        return m.billing_walletTransactions_types_topUp()
      case 'billing.walletTransactions.types.debtRecovery':
        return m.billing_walletTransactions_types_debtRecovery()
      case 'billing.walletTransactions.types.disputeReinstated':
        return m.billing_walletTransactions_types_disputeReinstated()
      case 'billing.walletTransactions.types.disputeDeduction':
        return m.billing_walletTransactions_types_disputeDeduction()
      case 'billing.walletTransactions.types.invoicePayment':
        return m.billing_walletTransactions_types_invoicePayment()
      case 'billing.walletTransactions.types.usageCharge':
        return m.billing_walletTransactions_types_usageCharge()
      case 'billing.walletTransactions.types.refundToBalance':
        return m.billing_walletTransactions_types_refundToBalance()
      case 'billing.walletTransactions.types.topUpRefunded':
        return m.billing_walletTransactions_types_topUpRefunded()
      case 'billing.walletTransactions.types.creditAdjustment':
        return m.billing_walletTransactions_types_creditAdjustment()
      case 'billing.walletTransactions.types.debitAdjustment':
        return m.billing_walletTransactions_types_debitAdjustment()
      case 'billing.walletTransactions.types.carryOver':
        return m.billing_walletTransactions_types_carryOver()
      case 'billing.walletTransactions.types.balanceUpdate':
        return m.billing_walletTransactions_types_balanceUpdate()
      case 'billing.promoCredits.origin.reward':
        return m.billing_promoCredits_origin_reward()
      case 'billing.promoCredits.origin.manual':
        return m.billing_promoCredits_origin_manual()
      case 'billing.promoCredits.origin.migration':
        return m.billing_promoCredits_origin_migration()
      case 'billing.promoCredits.origin.unknown':
        return m.billing_promoCredits_origin_unknown()
      case 'billing.promoCredits.status.available':
        return m.billing_promoCredits_status_available()
      case 'billing.promoCredits.status.depleted':
        return m.billing_promoCredits_status_depleted()
      case 'billing.promoCredits.status.expired':
        return m.billing_promoCredits_status_expired()
      case 'billing.promoCredits.status.revoked':
        return m.billing_promoCredits_status_revoked()
      case 'billing.promoCredits.status.unknown':
        return m.billing_promoCredits_status_unknown()
      default:
        return key
    }
  }
}

export function createMemohPayT(m: Messages = getMessages()): MemohPayTranslateFn {
  return (key, named) => {
    switch (key) {
      case 'billing.topUp.unavailable.currency':
        return m.billing_topUp_unavailable_currency()
      case 'billing.topUp.unavailable.belowMin':
        return m.billing_topUp_unavailable_belowMin()
      case 'billing.topUp.unavailable.aboveMax':
        return m.billing_topUp_unavailable_aboveMax()
      case 'billing.topUp.unavailable.other':
        return m.billing_topUp_unavailable_other()
      case 'billing.pay.methodWechatPay':
        return m.billing_pay_methodWechatPay()
      case 'billing.pay.providerRecurringZeroDueSubtitle':
        return m.billing_pay_providerRecurringZeroDueSubtitle()
      case 'billing.pay.providerRecurringSubtitle':
        return m.billing_pay_providerRecurringSubtitle()
      case 'billing.pay.providerCardOneTimeSubtitle':
        return m.billing_pay_providerCardOneTimeSubtitle()
      case 'billing.paymentMethods.sandboxOriginHint':
        return m.billing_paymentMethods_sandboxOriginHint({ provider: strArg(named, 'provider') })
      case 'billing.checkout.redirecting':
        return m.billing_checkout_redirecting()
      case 'billing.pay.ctaScheduleChange':
        return m.billing_pay_ctaScheduleChange()
      case 'billing.pay.ctaContinueToPayIdle':
        return m.billing_pay_ctaContinueToPayIdle()
      case 'billing.pay.ctaConfirmPay':
        return m.billing_pay_ctaConfirmPay({ amount: strArg(named, 'amount') })
      case 'billing.pay.ctaContinueToPay':
        return m.billing_pay_ctaContinueToPay({ amount: strArg(named, 'amount') })
      case 'billing.pay.ctaConfirmPayIdle':
        return m.billing_pay_ctaConfirmPayIdle()
      case 'billing.pay.ctaActivateFree':
        return m.billing_pay_ctaActivateFree()
      case 'billing.pay.ctaSetupAndActivate':
        return m.billing_pay_ctaSetupAndActivate()
      case 'billing.pay.topUpSavedCardNotice':
        return m.billing_pay_topUpSavedCardNotice()
      case 'billing.topUp.hostedRedirectHint':
        return m.billing_topUp_hostedRedirectHint()
      case 'billing.checkout.autoRenewNotice':
        return m.billing_checkout_autoRenewNotice()
      case 'billing.checkout.setupZeroDueNotice':
        return m.billing_checkout_setupZeroDueNotice()
      case 'billing.checkout.autoRenewSaveMethodNotice':
        return m.billing_checkout_autoRenewSaveMethodNotice()
      default:
        return key
    }
  }
}

export function createPaymentDeclineT(
  m: Messages = getMessages(),
): (key: string) => string {
  return (key) => {
    switch (key) {
      case 'errors.PAYMENT_DECLINED':
        return m.errors_PAYMENT_DECLINED()
      case 'errors.PAYMENT_DECLINED__AUTHENTICATION_REQUIRED':
        return m.errors_PAYMENT_DECLINED__AUTHENTICATION_REQUIRED()
      case 'errors.PAYMENT_DECLINED__EXPIRED_CARD':
        return m.errors_PAYMENT_DECLINED__EXPIRED_CARD()
      case 'errors.PAYMENT_DECLINED__GENERIC_DECLINE':
        return m.errors_PAYMENT_DECLINED__GENERIC_DECLINE()
      case 'errors.PAYMENT_DECLINED__INSUFFICIENT_FUNDS':
        return m.errors_PAYMENT_DECLINED__INSUFFICIENT_FUNDS()
      case 'errors.PAYMENT_DECLINED__INVALID_CARD':
        return m.errors_PAYMENT_DECLINED__INVALID_CARD()
      case 'errors.PAYMENT_DECLINED__INVALID_CVC':
        return m.errors_PAYMENT_DECLINED__INVALID_CVC()
      case 'errors.PAYMENT_DECLINED__RESTRICTED_CARD':
        return m.errors_PAYMENT_DECLINED__RESTRICTED_CARD()
      case 'errors.PAYMENT_DECLINED__VELOCITY_EXCEEDED':
        return m.errors_PAYMENT_DECLINED__VELOCITY_EXCEEDED()
      default:
        return m.errors_PAYMENT_DECLINED()
    }
  }
}
