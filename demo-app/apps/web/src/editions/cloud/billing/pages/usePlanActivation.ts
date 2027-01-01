import { useQueryClient } from '@tanstack/react-query'
import { useRef } from 'react'
import { toast } from 'sonner'
import {
  fetchPlanQuota,
  getCurrentTeamId,
  invalidateTeamBillingCache,
  resolvePaymentDeclineMessage,
  schedulePostSettlementRefresh,
  verifyCheckoutSettlement,
  type ComputerAmounts,
  type StorefrontCard,
} from '@/data'
import { useMessages } from '@/infra/i18n'
import { buildTargetToastOptions } from '@/shared/feedback/toast-error'
import { clearPurchaseReturn, matchingPurchaseReturn } from '../checkout-return'
import { createPaymentDeclineT } from '../i18n-bridge'

export interface PlanUpgradedPayload {
  readonly teamId: string
  readonly planName: string
  readonly before: ComputerAmounts | null
  readonly after: ComputerAmounts | null
}

interface ActivationReceipt {
  invoiceId?: string
  intentId?: string
  subscriptionId?: string
  isCurrent: () => boolean
  desktopWait?: AbortSignal
}

// Card payments, zero-due orders and embedded checkouts share the same
// evidence of activation. A pre-existing plan is not a receipt for this order.
export function usePlanActivation(options: {
  teamId: string
  card: StorefrontCard | null
  kind: 'subscription_initial' | 'subscription_upgrade'
  onOpenChange: (open: boolean) => void
  onActivated?: (payload: PlanUpgradedPayload) => void
}) {
  const { teamId, card, kind, onOpenChange, onActivated } = options
  const m = useMessages()
  const queryClient = useQueryClient()
  const before = useRef<ComputerAmounts | null>(null)

  async function captureQuota() {
    before.current = await fetchPlanQuota(teamId, AbortSignal.timeout(3000)).catch(() => null)
  }

  async function confirm(receipt: ActivationReceipt) {
    const isCurrent = () => receipt.isCurrent() && teamId === getCurrentTeamId()
    const invoiceId = receipt.invoiceId?.trim()
    const intentId = receipt.intentId?.trim() ?? ''
    const result = invoiceId && card?.target_plan_id
      ? await verifyCheckoutSettlement({
          teamId,
          invoiceId,
          intentId,
          kind: 'subscription',
          positiveHint: true,
          expectedCorrelationType: kind,
          expectedSubscriptionId: receipt.subscriptionId,
          expectedPlanId: card.target_plan_id,
          expectedBillingInterval: card.period_iso8601,
          expectedPlanName: card.name,
        }, { isCurrent, signal: receipt.desktopWait })
      : undefined
    if (!isCurrent()) return
    // Returning to Electron is not proof of payment. Keep the original receipt
    // available for another read-only check when the polling window expires.
    if (receipt.desktopWait && result?.kind !== 'activated') {
      if (result?.kind === 'declined') return resolvePaymentDeclineMessage(result.intent.failure_code, createPaymentDeclineT())
      if (result?.kind === 'cancelled') return m.billing_checkoutReturn_cancelled()
      return result?.kind === 'processing' && (!result.error || (result.error instanceof Error && result.error.name === 'TimeoutError'))
        ? m.billing_checkoutReturn_stillProcessing()
        : m.billing_checkoutReturn_unverified()
    }
    onOpenChange(false)
    if (result?.kind !== 'activated') {
      schedulePostSettlementRefresh(queryClient, teamId)
      if (result?.kind === 'declined') {
        toast.error(resolvePaymentDeclineMessage(result.intent.failure_code, createPaymentDeclineT()))
      } else if (result?.kind === 'cancelled') {
        toast.info(m.billing_checkoutReturn_cancelled())
      } else if (result?.kind === 'processing' && !result.error) {
        toast.info(
          m.billing_checkoutReturn_stillProcessing(),
          buildTargetToastOptions('settings.billing.overview', m.relayRefusal_goToBilling()),
        )
      } else {
        toast.info(
          m.billing_checkoutReturn_unverified(),
          buildTargetToastOptions('settings.billing.overview', m.relayRefusal_goToBilling()),
        )
      }
      return
    }

    if (invoiceId && matchingPurchaseReturn(teamId, intentId, invoiceId)?.invoiceId === invoiceId) {
      clearPurchaseReturn()
    }
    invalidateTeamBillingCache(queryClient, teamId)
    onActivated?.({ teamId, planName: result.planName, before: before.current, after: result.quota })
  }

  return { captureQuota, confirm }
}
