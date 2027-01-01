import { getWorkspaceClasses } from '@memohai/sdk'
import { useQuery } from '@tanstack/react-query'
import { pollUntil } from '../sync/polling'
import { apiErrorStatus } from '../transport/errors'
import { platformJson } from '../transport/platform'
import { planNameOf } from './billing-formatters'
import { getCurrentTeamId, sdkClient } from '../transport/client'
import type {
  ComputerAmounts,
  ConfirmPaymentMethodSetupResult,
  PaymentIntent,
  SetupConfirmationOutcome,
  WalletTransaction,
} from './billing-models'
import { billingKeys, fetchBillingInvoice, fetchSubscriptions, getPaymentIntent, isPaymentIntentSettled } from './billing.queries'
import { classifyConfirmPaymentMethodSetup, isSettledPastDueSubscription, isSettledPlatformSubscription } from './subscription-helpers'
import { isWalletTransactionCredit } from './wallet-transaction-formatters'

/** Computer quota granted by `teamId`'s active plan. Unset (0) limits resolve to undefined. */
export async function fetchPlanQuota(teamId?: string, signal?: AbortSignal): Promise<ComputerAmounts> {
  const resolvedTeamId = (teamId ?? '').trim() || getCurrentTeamId()
  const { data } = await getWorkspaceClasses({
    signal,
    client: sdkClient,
    headers: resolvedTeamId ? { 'X-Team-ID': resolvedTeamId } : undefined,
    throwOnError: true,
  })
  const positive = (value?: number) => (typeof value === 'number' && value > 0 ? value : undefined)
  return {
    cpuMillicores: positive(data?.max_cpu_milli),
    memoryBytes: positive(data?.max_memory_bytes),
    storageBytes: positive(data?.max_storage_bytes),
  }
}

export interface CheckoutSettlementTarget {
  teamId: string
  intentId: string
  invoiceId: string
  kind: 'subscription' | 'renewal' | 'topup'
  positiveHint: boolean
  expectedCorrelationType?: 'subscription_initial' | 'subscription_upgrade'
  expectedSubscriptionId?: string
  expectedPlanId?: string
  expectedPlanName?: string
  expectedBillingInterval?: string
}

type Settlement =
  | { kind: 'activated'; planName: string; quota: ComputerAmounts | null }
  | { kind: 'renewed' | 'credited' | 'credit-pending' | 'incomplete' | 'cancelled' }
  | { kind: 'declined'; intent: PaymentIntent }
  | { kind: 'unverified' | 'processing'; error?: unknown }

function boundRequest(signal: AbortSignal, timeoutMs: number): AbortSignal {
  return typeof AbortSignal.any === 'function'
    ? AbortSignal.any([signal, AbortSignal.timeout(timeoutMs)])
    : signal
}

// A successful charge and a visible wallet credit can arrive separately.
// The invoice reference distinguishes this payment from concurrent deposits.
export async function verifyTopupCredit(
  teamId: string,
  invoiceId: string,
  options: { signal?: AbortSignal; isCurrent?: () => boolean } = {},
): Promise<boolean> {
  if (!teamId || !invoiceId) return false
  const result = await pollUntil<boolean>({
    ...options,
    timeoutMs: 1500,
    intervalMs: 500,
    async check(signal) {
      const ledger = await platformJson<{ transactions?: WalletTransaction[] }>(
        '/finance/wallet/transactions?category=TOPUP&limit=50',
        { signal: boundRequest(signal, 3000) },
        { teamId },
      )
      const credited = ledger.transactions?.some((entry) =>
        entry.reference_type === 'invoice' && entry.reference_id === invoiceId
        && entry.type === 'TOPUP' && isWalletTransactionCredit(entry),
      )
      return { done: credited === true, value: credited }
    },
  }).catch(() => null)
  return result?.status === 'resolved' && result.value === true
}

async function checkSubscription(
  target: CheckoutSettlementTarget,
  invoiceId: string,
  signal: AbortSignal,
): Promise<Settlement | undefined> {
  const { teamId, kind } = target
  const invoice = await fetchBillingInvoice(teamId, invoiceId, signal)
  const subscriptionId = invoice?.subscription_id?.trim()
  const matchingKind = kind === 'renewal'
    ? invoice?.correlation_type === 'subscription_renewal'
    : invoice?.correlation_type === 'subscription_initial' || invoice?.correlation_type === 'subscription_upgrade'
  if (!invoice || invoice.team_id !== teamId || invoice.invoice_id !== invoiceId || !matchingKind
    || (target.expectedCorrelationType && invoice.correlation_type !== target.expectedCorrelationType)
    || !subscriptionId || (target.expectedSubscriptionId && subscriptionId !== target.expectedSubscriptionId)
    || invoice.status === 'INVOICE_STATUS_VOID'
    || invoice.status === 'INVOICE_STATUS_UNCOLLECTIBLE') return { kind: 'unverified' }
  if (invoice.status !== 'INVOICE_STATUS_PAID') return

  // A team can already have an active subscription while the requested
  // checkout is pending. Only the subscription on the paid invoice counts.
  const subscriptions = await fetchSubscriptions({ teamId, signal })
  if (kind === 'renewal') {
    return isSettledPastDueSubscription(subscriptions, invoiceId, subscriptionId)
      ? { kind: 'renewed' }
      : undefined
  }
  const sub = subscriptions.find((item) => item.subscription_id === subscriptionId)
  if (!sub || !isSettledPlatformSubscription([sub], {
    subscriptionId,
    subscriptionInvoiceId: invoiceId,
    expectedPlanId: target.expectedPlanId,
    expectedPlanName: target.expectedPlanId ? undefined : target.expectedPlanName,
    expectedBillingInterval: target.expectedBillingInterval,
  })) return

  const quota = await fetchPlanQuota(teamId, boundRequest(signal, 3000)).catch(() => null)
  return { kind: 'activated', planName: planNameOf(sub) || target.expectedPlanName || '', quota }
}

async function checkSettlement(
  target: CheckoutSettlementTarget,
  signal: AbortSignal,
): Promise<Settlement | undefined> {
  const { intentId, teamId, invoiceId } = target
  if (!intentId) {
    if (!invoiceId || target.kind === 'topup') return { kind: 'unverified' }
    return checkSubscription(target, invoiceId, signal)
  }

  const intent = await getPaymentIntent(intentId, teamId, signal)
  if (intent.intent_id !== intentId || intent.team_id !== teamId
    || (invoiceId && intent.invoice_id !== invoiceId)) return { kind: 'unverified' }
  if (!isPaymentIntentSettled(intent.status)) {
    if (intent.status === 'PAYMENT_INTENT_STATUS_REQUIRES_ACTION' && !target.positiveHint) {
      return { kind: 'incomplete' }
    }
    return
  }
  const status = intent.status?.toUpperCase().replace(/^PAYMENT_INTENT_STATUS_/, '')
  if (status === 'CANCELLED' || status === 'CANCELED') return { kind: 'cancelled' }
  if (status !== 'SUCCEEDED') return { kind: 'declined', intent }
  if (!intent.invoice_id) return { kind: 'unverified' }
  if (target.kind !== 'topup') return checkSubscription(target, intent.invoice_id, signal)
  const credited = await verifyTopupCredit(teamId, intent.invoice_id, { signal })
  return { kind: credited ? 'credited' : 'credit-pending' }
}

export async function verifyCheckoutSettlement(
  target: CheckoutSettlementTarget,
  { signal, isCurrent, timeoutMs = 15_000 }: {
    signal?: AbortSignal
    isCurrent?: () => boolean
    timeoutMs?: number
  } = {},
): Promise<Settlement> {
  let lastError: unknown
  const deadline = Date.now() + timeoutMs
  const outcome = await pollUntil<Settlement>({
    signal,
    isCurrent,
    timeoutMs,
    intervalMs: (attempt) => Math.min(5000, 1000 * 1.5 ** (attempt - 1)),
    async check(requestSignal) {
      try {
        const remaining = Math.max(1, deadline - Date.now())
        const value = await checkSettlement(target, boundRequest(requestSignal, remaining))
        lastError = undefined
        return { done: Boolean(value), value }
      } catch (error) {
        lastError = error
        const status = apiErrorStatus(error)
        if (status === 400 || status === 401 || status === 403 || status === 404) {
          return { done: true, value: { kind: 'unverified', error } }
        }
        return { done: false }
      }
    },
  })
  if (outcome.status === 'resolved' && outcome.value) return outcome.value
  return { kind: 'processing', error: lastError }
}

// A payment intent can succeed before the renewal has restored access.
export async function resolveSetupConfirmation(
  result: ConfirmPaymentMethodSetupResult,
  retryRequested: boolean,
  teamId: string,
  isCurrent: () => boolean,
): Promise<SetupConfirmationOutcome> {
  const outcome = classifyConfirmPaymentMethodSetup(result, retryRequested)
  if (outcome.kind !== 'saved-and-paid' || !result.verifiedRetry) return outcome
  const { invoiceId, subscriptionId } = result.verifiedRetry
  const settlement = await verifyCheckoutSettlement({
    teamId,
    invoiceId,
    intentId: '',
    expectedSubscriptionId: subscriptionId,
    kind: 'renewal',
    positiveHint: true,
  }, { isCurrent })
  if (settlement.kind === 'renewed') return outcome
  return settlement.kind === 'processing'
    ? { kind: 'saved-retry-processing' }
    : { kind: 'saved-retry-unverified' }
}

export function useCheckoutSettlement(target: CheckoutSettlementTarget, enabled: boolean) {
  return useQuery({
    queryKey: [...billingKeys.team(target.teamId), 'checkout-return', target],
    enabled: enabled && Boolean(target.teamId),
    queryFn: ({ signal }) => verifyCheckoutSettlement(target, { signal, timeoutMs: 30_000 }),
    retry: false,
    gcTime: 0,
    // Refresh pending receipts on focus, but don't re-enter a completed
    // checkout when its success invalidates the team's billing queries.
    staleTime: (query) => {
      const kind = query.state.data?.kind
      return kind === 'processing' || kind === 'credit-pending' ? 0 : 'static'
    },
    refetchOnWindowFocus: true,
  })
}
