import type { BillingBadgeVariant } from './billing-invoice-helpers'
import type {
  PromoCreditOrigin,
  PromoCreditStatus,
  WalletTransaction,
} from './billing-models'

export type WalletTranslateFn = (key: string, named?: Record<string, unknown>) => string

export function isWalletTransactionCredit(tx: Pick<WalletTransaction, 'direction'>): boolean {
  return (tx.direction ?? '').trim().toUpperCase() === 'CREDIT'
}

export function isPromotionalWalletTransaction(tx: Pick<WalletTransaction, 'funding_type'>): boolean {
  return (tx.funding_type ?? '').trim().toUpperCase() === 'WALLET_FUNDING_TYPE_PROMOTIONAL'
}

/**
 * Derive a human-friendly localized ledger entry type label from the wire fields.
 * Never returns raw uppercase enum strings or snake_case backend reference types.
 */
export function resolveWalletTransactionTypeLabel(
  tx: Pick<WalletTransaction, 'type' | 'direction' | 'funding_type' | 'reference_type'>,
  t: WalletTranslateFn,
): string {
  const type = (tx.type ?? '').trim().toUpperCase()
  const refType = (tx.reference_type ?? '').trim().toLowerCase()
  const credit = isWalletTransactionCredit(tx)
  const promo = isPromotionalWalletTransaction(tx)

  if (refType === 'credit_expiry') {
    return t('billing.walletTransactions.types.promoExpired')
  }
  if (refType === 'promo_block_revoke' || refType === 'admin_revoke_promo') {
    return t('billing.walletTransactions.types.promoRevoked')
  }
  if (refType === 'grant' || (type === 'TOPUP' && promo)) {
    return t('billing.walletTransactions.types.promoGranted')
  }
  if (type === 'TOPUP') {
    return t('billing.walletTransactions.types.topUp')
  }
  if (refType === 'wallet_debt') {
    return t('billing.walletTransactions.types.debtRecovery')
  }
  if (refType === 'chargeback') {
    return credit
      ? t('billing.walletTransactions.types.disputeReinstated')
      : t('billing.walletTransactions.types.disputeDeduction')
  }
  if (type === 'CHARGE' && refType === 'invoice') {
    return t('billing.walletTransactions.types.invoicePayment')
  }
  if (type === 'CHARGE') {
    return t('billing.walletTransactions.types.usageCharge')
  }
  if (type === 'REFUND') {
    return credit
      ? t('billing.walletTransactions.types.refundToBalance')
      : t('billing.walletTransactions.types.topUpRefunded')
  }
  if (type === 'ADJUST') {
    return credit
      ? t('billing.walletTransactions.types.creditAdjustment')
      : t('billing.walletTransactions.types.debitAdjustment')
  }
  if (type === 'MIGRATION' || type === 'LEGACY_ABSORB') {
    return t('billing.walletTransactions.types.carryOver')
  }
  return t('billing.walletTransactions.types.balanceUpdate')
}

export function resolvePromoCreditOriginLabel(
  origin: PromoCreditOrigin | undefined,
  t: WalletTranslateFn,
): string {
  switch (origin) {
    case 'PROMO_CREDIT_ORIGIN_REWARD':
      return t('billing.promoCredits.origin.reward')
    case 'PROMO_CREDIT_ORIGIN_MANUAL':
      return t('billing.promoCredits.origin.manual')
    case 'PROMO_CREDIT_ORIGIN_MIGRATION':
      return t('billing.promoCredits.origin.migration')
    default:
      return t('billing.promoCredits.origin.unknown')
  }
}

export function resolvePromoCreditStatusMeta(
  status: PromoCreditStatus | undefined,
  t: WalletTranslateFn,
): { variant: BillingBadgeVariant; label: string } {
  switch (status) {
    case 'PROMO_CREDIT_BLOCK_STATUS_AVAILABLE':
      return { variant: 'ok', label: t('billing.promoCredits.status.available') }
    case 'PROMO_CREDIT_BLOCK_STATUS_DEPLETED':
      return { variant: 'neutral', label: t('billing.promoCredits.status.depleted') }
    case 'PROMO_CREDIT_BLOCK_STATUS_EXPIRED':
      return { variant: 'warning', label: t('billing.promoCredits.status.expired') }
    case 'PROMO_CREDIT_BLOCK_STATUS_REVOKED':
      return { variant: 'danger', label: t('billing.promoCredits.status.revoked') }
    default:
      return { variant: 'neutral', label: t('billing.promoCredits.status.unknown') }
  }
}
