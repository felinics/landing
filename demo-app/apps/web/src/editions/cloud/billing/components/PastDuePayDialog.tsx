import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import {
  buildBillingCheckoutReturnPath,
  formatMoney,
  getCurrentTeamId,
  invalidateTeamBillingCache,
  isHostedRedirectDescriptor,
  isPlatformApiErrorReason,
  isSettledPastDueSubscription,
  planNameOf,
  schedulePostSettlementRefresh,
  useCurrentTeamId,
  usePastDueQuote,
  usePaymentMethodsQuery,
  usePaymentOptionsQuery,
  usePayPastDueSubscriptionMutation,
  verifyCheckoutSettlement,
  type ClientCheckoutDescriptor,
  type MemohPaySelection,
  type Subscription,
} from '@/data'
import { useLocale, useMessages } from '@/infra/i18n'
import { MemohPaySheet } from '../payment'
import {
  randomBillingUUID,
  resolveBillingErrorMessage,
  resolvePastDueGraceDeadlineText,
  shouldPreservePaymentAttempt,
} from '../utils'

export interface PastDuePayDialogProps {
  readonly open: boolean
  readonly onOpenChange: (open: boolean) => void
  readonly subscription: Subscription | null | undefined
  readonly onSettled?: () => void
}

export function PastDuePayDialog({
  open,
  onOpenChange,
  subscription,
  onSettled,
}: PastDuePayDialogProps) {
  const m = useMessages()
  const { locale } = useLocale()
  const queryClient = useQueryClient()
  const { teamId } = useCurrentTeamId()
  const payPastDueMutation = usePayPastDueSubscriptionMutation()

  const [submitError, setSubmitError] = useState('')
  const [submitErrorRaw, setSubmitErrorRaw] = useState<unknown>(null)
  const [confirming, setConfirming] = useState(false)
  const [actionDescriptor, setActionDescriptor] = useState<ClientCheckoutDescriptor | null>(null)
  const [actionIntentId, setActionIntentId] = useState('')
  const [actionInvoiceId, setActionInvoiceId] = useState('')

  const retryIdempotencyKeyRef = useRef('')
  const lastSelectionKeyRef = useRef('')
  const dialogGenRef = useRef(0)

  const resetKey = `${open ? '1' : '0'}:${subscription?.subscription_id ?? ''}`
  const [prevResetKey, setPrevResetKey] = useState(resetKey)
  if (prevResetKey !== resetKey) {
    setPrevResetKey(resetKey)
    setSubmitError('')
    setSubmitErrorRaw(null)
    setConfirming(false)
    setActionDescriptor(null)
    setActionIntentId('')
    setActionInvoiceId('')
  }

  useEffect(() => {
    dialogGenRef.current += 1
    retryIdempotencyKeyRef.current = ''
    lastSelectionKeyRef.current = ''
  }, [resetKey])

  useEffect(() => {
    return () => {
      dialogGenRef.current += 1
    }
  }, [])

  const paymentMethodsQuery = usePaymentMethodsQuery({ enabled: open })
  const paymentOptionsQuery = usePaymentOptionsQuery(0, { enabled: open })
  const quote = usePastDueQuote(subscription, open)

  const actionReturnPath = buildBillingCheckoutReturnPath({
    teamId,
    intentId: actionIntentId || undefined,
    subscriptionInvoiceId: actionInvoiceId || undefined,
    flow: 'past-due',
  })

  const graceDeadlineText = resolvePastDueGraceDeadlineText(subscription, locale)

  const planName = planNameOf(subscription ?? undefined)
  const summaryTitle = planName
    ? m.billing_pay_pastDueTitleWithPlan({ plan: planName })
    : m.billing_pay_pastDueTitle()

  const summarySubtitle = graceDeadlineText
    ? m.billing_pay_pastDueSubtitleWithDeadline({ date: graceDeadlineText })
    : m.billing_pay_pastDueSubtitle()

  const formattedAmount = quote.amount ? formatMoney(quote.amount.cents, quote.amount.currency) : ''
  const quoteUnavailable = !quote.loading && !quote.amount

  function clearSubmitError() {
    setSubmitError('')
    setSubmitErrorRaw(null)
  }

  function handleOpenChange(next: boolean) {
    if (!next && (payPastDueMutation.isPending || confirming)) return
    onOpenChange(next)
  }

  function handleSelectionChange(selection: MemohPaySelection | null) {
    const key = selection?.key ?? ''
    if (key !== lastSelectionKeyRef.current) {
      lastSelectionKeyRef.current = key
      retryIdempotencyKeyRef.current = ''
      clearSubmitError()
    }
  }

  async function handleSubmitPayPastDue(selection: MemohPaySelection | null) {
    const subId = subscription?.subscription_id
    if (!subId || !quote.amount || payPastDueMutation.isPending || confirming || teamId !== getCurrentTeamId()) return
    const gen = dialogGenRef.current
    clearSubmitError()
    retryIdempotencyKeyRef.current = retryIdempotencyKeyRef.current || randomBillingUUID()

    try {
      const paymentInstrumentId =
        selection?.kind === 'instrument' ? selection.instrument.payment_instrument_id : undefined
      const providerCode =
        selection?.kind === 'provider' ? selection.provider.provider_code : undefined

      const res = await payPastDueMutation.mutateAsync({
        subscriptionId: subId,
        reviewedQuote: quote.amount.key,
        paymentInstrumentId,
        mandateId: selection?.kind === 'instrument' ? selection.instrument.mandate_id : undefined,
        providerCode,
        idempotencyKey: retryIdempotencyKeyRef.current,
        teamId,
      })
      if (gen !== dialogGenRef.current) return
      retryIdempotencyKeyRef.current = ''

      // A legacy Stripe handover creates the platform invoice on submit.
      // All other renewals must settle the invoice the customer just saw.
      const invoiceId = res.invoice_id?.trim()
      if (!invoiceId || (subscription.driver !== 'SUBSCRIPTION_DRIVER_STRIPE'
        && quote.amount.invoiceId !== invoiceId)) {
        finishUnconfirmed()
        return
      }
      if ((res.status === 'REQUIRES_PAYMENT' || res.status === 'REQUIRES_ACTION') && res.checkout) {
        setActionIntentId(res.intent_id ?? '')
        setActionInvoiceId(invoiceId)
        setActionDescriptor(res.checkout)
        return
      }

      if (res.status === 'PAID' && res.subscription
        && isSettledPastDueSubscription([res.subscription], invoiceId, subId)) {
        finishPaid()
        return
      }
      finishUnconfirmed()
    } catch (err) {
      if (gen !== dialogGenRef.current) return
      const quoteChanged = isPlatformApiErrorReason(err, 'PAST_DUE_QUOTE_CHANGED')
      if (quoteChanged || isPlatformApiErrorReason(err, 'SUBSCRIPTION_STATE_CONFLICT')) {
        retryIdempotencyKeyRef.current = ''
        onOpenChange(false)
        invalidateTeamBillingCache(queryClient, teamId)
        toast.info(quoteChanged ? m.billing_pastDue_invoiceChanged() : m.errors_SUBSCRIPTION_STATE_CONFLICT())
        return
      }
      if (!shouldPreservePaymentAttempt(err)) {
        retryIdempotencyKeyRef.current = ''
      }
      setSubmitErrorRaw(err)
      setSubmitError(resolveBillingErrorMessage(err, m.billing_pay_channelErrorFallback()))
    }
  }

  function handleActionCancelled() {
    retryIdempotencyKeyRef.current = ''
    setActionDescriptor(null)
  }

  function finishUnconfirmed(message = m.billing_checkoutReturn_unverified()) {
    setConfirming(false)
    onOpenChange(false)
    schedulePostSettlementRefresh(queryClient, teamId)
    toast.info(message)
  }

  function finishPaid() {
    setConfirming(false)
    onOpenChange(false)
    invalidateTeamBillingCache(queryClient, teamId)
    toast.success(m.billing_pastDue_paidToast())
    onSettled?.()
  }

  async function checkPayment(positiveHint: boolean) {
    const gen = dialogGenRef.current
    const isCurrent = () => gen === dialogGenRef.current && teamId === getCurrentTeamId()
    const subId = subscription?.subscription_id
    if (!subId || !isCurrent()) return
    setActionDescriptor(null)
    setConfirming(true)
    const result = await verifyCheckoutSettlement({
      teamId,
      kind: 'renewal',
      intentId: actionIntentId.trim(),
      invoiceId: actionInvoiceId,
      expectedSubscriptionId: subId,
      positiveHint,
    }, { isCurrent })
    if (!isCurrent()) return
    if (result.kind === 'renewed') {
      finishPaid()
      return
    }
    finishUnconfirmed(result.kind === 'processing' ? m.billing_checkoutReturn_stillProcessing() : undefined)
  }

  function handleActionFailed(err: Error) {
    retryIdempotencyKeyRef.current = ''
    if (isHostedRedirectDescriptor(actionDescriptor)) {
      setActionDescriptor(null)
      setSubmitErrorRaw(err)
      setSubmitError(resolveBillingErrorMessage(err, m.billing_pay_channelErrorFallback()))
    }
  }

  return (
    <MemohPaySheet
      open={open}
      onOpenChange={handleOpenChange}
      mode="recurring"
      testIdPrefix="past-due"
      savePaymentMethod
      preferredMandateId={subscription?.default_mandate_id}
      summaryTitle={summaryTitle}
      summarySubtitle={summarySubtitle}
      formattedTotal={formattedAmount}
      amountMinor={quote.amount?.cents ?? 0}
      hasResolvedAmount={Boolean(quote.amount)}
      canSubmit={Boolean(quote.amount)}
      stateLoading={quote.loading}
      stateBanner={quoteUnavailable ? {
        tone: 'warning',
        description: m.billing_pastDue_amountUnavailable(),
        error: quote.error,
      } : null}
      showRetry={quoteUnavailable}
      onRetry={quote.retry}
      footerNotice={m.billing_pay_pastDueFooterNotice()}
      methods={paymentMethodsQuery}
      providers={paymentOptionsQuery.data?.providers ?? []}
      submitError={submitError}
      submitErrorRaw={submitErrorRaw}
      submitting={payPastDueMutation.isPending}
      confirming={confirming}
      activeCheckout={actionDescriptor}
      actionHint={m.billing_changePlan_actionRequiredHint()}
      returnPath={actionReturnPath}
      onSelectionChange={handleSelectionChange}
      onSubmit={(sel) => {
        void handleSubmitPayPastDue(sel)
      }}
      reviewedQuote={quote.amount?.key}
      hostedReturn={{ check: () => void checkPayment(false), close: () => finishUnconfirmed() }}
      onCheckoutSucceeded={() => void checkPayment(true)}
      onCheckoutFailed={handleActionFailed}
      onCheckoutCancelled={handleActionCancelled}
    />
  )
}
