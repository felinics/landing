import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import {
  invalidateTeamBillingCache,
  resolvePaymentDeclineMessage,
  schedulePostSettlementRefresh,
  useCheckoutSettlement,
  useTeamsQuery,
} from '@/data'
import { useMessages } from '@/infra/i18n'
import { clearPurchaseContext, matchingPurchaseReturn } from '../checkout-return'
import { createPaymentDeclineT } from '../i18n-bridge'

export interface UseCheckoutReturnPollingOptions {
  readonly intentId: string
  readonly queryInvoiceId: string
  readonly subscriptionInvoiceId: string
  readonly isIntentReturn: boolean
  readonly isPlatformSubscriptionReturn: boolean
  readonly isPastDueReturn: boolean
  readonly hasPositiveReturnHint: boolean
  readonly resolvedTeamContext: string
}

export function useCheckoutReturnPolling(options: UseCheckoutReturnPollingOptions) {
  const m = useMessages()
  const queryClient = useQueryClient()
  const { data: teams } = useTeamsQuery()
  const { resolvedTeamContext: teamId, intentId, isPlatformSubscriptionReturn, isPastDueReturn } = options
  const invoiceId = options.subscriptionInvoiceId || options.queryInvoiceId
  const workspace = teams?.find((team) => team.team_id === teamId)
  // The page is keyed by team and return address. Freeze the expected plan
  // for this return so clearing the completed purchase won't start a new poll.
  const [purchase] = useState(() =>
    isPlatformSubscriptionReturn ? matchingPurchaseReturn(teamId, intentId, invoiceId) : undefined,
  )
  const [dismissed, setDismissed] = useState(false)
  const query = useCheckoutSettlement({
    teamId,
    intentId,
    invoiceId,
    kind: isPastDueReturn ? 'renewal' : isPlatformSubscriptionReturn ? 'subscription' : 'topup',
    positiveHint: options.hasPositiveReturnHint,
    expectedPlanId: purchase?.planId,
    expectedPlanName: purchase?.planName,
    expectedBillingInterval: purchase?.billingInterval,
  }, options.isIntentReturn)
  const result = query.data
  const status = result?.kind
  const error = result && 'error' in result ? result.error : query.error
  const confirmed = status === 'activated' || status === 'renewed' || status === 'credited'

  useEffect(() => {
    if (!confirmed) return
    if (status === 'activated' && purchase && matchingPurchaseReturn(teamId, intentId, invoiceId)) {
      clearPurchaseContext()
    }
    schedulePostSettlementRefresh(queryClient, teamId)
    const onVisibility = () => {
      if (document.visibilityState === 'visible') invalidateTeamBillingCache(queryClient, teamId)
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [confirmed, status, teamId, intentId, invoiceId, purchase, queryClient])

  function message() {
    switch (result?.kind) {
      case 'activated':
        return m.billing_checkoutReturn_confirmed({ workspace: workspace?.name || workspace?.slug || teamId })
      case 'renewed':
        return m.billing_pastDue_paidToast()
      case 'credited':
        return m.billing_topUp_return_credited()
      case 'credit-pending':
        return m.billing_topUp_return_pendingCredit()
      case 'processing':
        if (error) return m.billing_checkoutReturn_unverified()
        return isPlatformSubscriptionReturn || isPastDueReturn
          ? m.billing_checkoutReturn_stillProcessing()
          : m.billing_topUp_return_stillProcessing()
      case 'cancelled':
        return isPlatformSubscriptionReturn || isPastDueReturn
          ? m.billing_checkoutReturn_cancelled()
          : m.billing_topUp_return_cancelled()
      case 'incomplete':
        return m.billing_checkoutReturn_actionIncomplete()
      case 'declined':
        return resolvePaymentDeclineMessage(result.intent.failure_code, createPaymentDeclineT())
      default:
        return m.billing_checkoutReturn_unverified()
    }
  }

  return {
    confirmed,
    teamId,
    upgradedOpen: status === 'activated' && !dismissed,
    setUpgradedOpen: (open: boolean) => setDismissed(!open),
    upgradedPlanName: result?.kind === 'activated' ? result.planName : '',
    upgradedQuota: result?.kind === 'activated' ? result.quota : null,
    topupPending: query.isFetching || query.isPending,
    topupUnverified: status === 'unverified' || Boolean(error),
    topupFailed: status === 'declined' || status === 'cancelled',
    topupStillProcessing: status === 'processing' || status === 'credit-pending',
    topupActionIncomplete: status === 'incomplete',
    topupRawError: error,
    topupMessage: message(),
    failedIntentId: status === 'declined' ? intentId : '',
    isIntentSuccess: confirmed,
    retryPollTopup: () => { void query.refetch({ cancelRefetch: false }) },
  }
}
