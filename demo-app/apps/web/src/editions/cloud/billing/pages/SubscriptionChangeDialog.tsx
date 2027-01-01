import { useQuery, useQueryClient } from '@tanstack/react-query'
import { CalloutBanner, Checkbox } from '@memohai/ui'
import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import {
  billingPeriodName,
  buildBillingCheckoutReturnPath,
  formatMoney,
  invalidateTeamBillingCache,
  isDesktopCheckoutRedirect,
  isHostedRedirectDescriptor,
  isPlatformApiErrorReason,
  previewSubscriptionChange,
  useChangeSubscriptionPlanMutation,
  useCurrentTeamId,
  usePaymentMethodsQuery,
  usePaymentOptionsQuery,
  type ClientCheckoutDescriptor,
  type Int64WireValue,
  type StorefrontCard,
  type Subscription,
} from '@/data'
import { useLocale, useMessages } from '@/infra/i18n'
import { buildTargetToastOptions, toastApiError } from '@/shared/feedback/toast-error'
import { formatDate } from '@/shared/format'
import { rememberPurchaseReturn } from '../checkout-return'
import { createBillingPeriodT } from '../i18n-bridge'
import {
  MemohPaySheet,
  type MemohPayBreakdownLine,
  type MemohPaySelection,
  type MemohPayStateBanner,
} from '../payment'
import { randomBillingUUID, resolveBillingErrorMessage, shouldPreservePaymentAttempt } from '../utils'
import { DesktopCheckoutReturn } from './DesktopCheckoutReturn'
import { usePlanActivation, type PlanUpgradedPayload } from './usePlanActivation'

export interface SubscriptionChangeDialogProps {
  readonly open: boolean
  readonly onOpenChange: (open: boolean) => void
  readonly subscription: Subscription | null
  readonly card: StorefrontCard | null
  readonly onUpgraded?: (payload: PlanUpgradedPayload) => void
  readonly onScheduled?: () => void
}

export function SubscriptionChangeDialog(props: SubscriptionChangeDialogProps) {
  const { teamId } = useCurrentTeamId()
  const targetKey = `${props.open ? '1' : '0'}:${teamId}:${props.subscription?.subscription_id ?? ''}:${props.card?.target_plan_id ?? ''}:${props.card?.period_iso8601 ?? ''}`
  const [prevTargetKey, setPrevTargetKey] = useState(targetKey)
  const [sessionId, setSessionId] = useState(0)

  if (prevTargetKey !== targetKey) {
    setPrevTargetKey(targetKey)
    if (props.open) {
      setSessionId((n) => n + 1)
    }
  }

  if (!props.open) {
    return null
  }

  return <SubscriptionChangeDialogInner key={sessionId} {...props} />
}

function SubscriptionChangeDialogInner({
  open,
  onOpenChange,
  subscription,
  card,
  onUpgraded,
  onScheduled,
}: SubscriptionChangeDialogProps) {
  const m = useMessages()
  const { locale } = useLocale()
  const queryClient = useQueryClient()
  const { teamId } = useCurrentTeamId()
  const changePlanMutation = useChangeSubscriptionPlanMutation()
  const activation = usePlanActivation({
    teamId, card, kind: 'subscription_upgrade', onOpenChange, onActivated: onUpgraded,
  })

  const [submitError, setSubmitError] = useState('')
  const [submitErrorRaw, setSubmitErrorRaw] = useState<unknown>(null)
  const [submitting, setSubmitting] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [acceptedQuote, setAcceptedQuote] = useState('')
  const [paymentMethodPrompted, setPaymentMethodPrompted] = useState(false)
  const [actionCheckout, setActionCheckout] = useState<ClientCheckoutDescriptor | null>(null)
  const [actionIntentId, setActionIntentId] = useState('')
  const [actionInvoiceId, setActionInvoiceId] = useState('')

  const idempotencyKeyRef = useRef('')
  const lastSelectionKeyRef = useRef('')
  const dialogGenRef = useRef(0)

  useEffect(() => {
    return () => {
      dialogGenRef.current += 1
    }
  }, [])

  const hasChangeTarget =
    open
    && Boolean(subscription?.subscription_id && card?.target_plan_id && card?.period_iso8601)

  const changePreviewQuery = useQuery({
    queryKey: [
      'billing',
      teamId,
      'change-preview',
      subscription?.subscription_id ?? '',
      card?.target_plan_id ?? '',
      card?.period_iso8601 ?? '',
    ],
    enabled: hasChangeTarget && Boolean(teamId),
    staleTime: 0,
    refetchOnMount: 'always',
    retry: false,
    queryFn: () =>
      previewSubscriptionChange(
        {
          subscriptionId: subscription!.subscription_id!,
          targetPlanId: card!.target_plan_id!,
          targetBillingInterval: card!.period_iso8601!,
        },
        teamId,
      ),
  })

  const preview = changePreviewQuery.data ?? null
  const previewLoading = changePreviewQuery.isFetching
  const previewError = changePreviewQuery.error
    ? resolveBillingErrorMessage(changePreviewQuery.error, m.billing_changePlan_previewFailed(), m)
    : ''
  const previewStateBanner: MemohPayStateBanner | null = previewError
    ? {
        tone: 'destructive',
        description: previewError,
        error: changePreviewQuery.error,
      }
    : null

  const previewFingerprint = preview?.preview_fingerprint ?? ''
  useEffect(() => {
    idempotencyKeyRef.current = ''
  }, [previewFingerprint])

  const isImmediate = preview?.timing
    ? preview.timing === 'IMMEDIATE'
    : card?.change_timing === 'STOREFRONT_CHANGE_TIMING_IMMEDIATE'

  const isLegacyStripe = subscription?.driver === 'SUBSCRIPTION_DRIVER_STRIPE'
  const needsPaymentMethod = isImmediate || isLegacyStripe || paymentMethodPrompted
  const sheetMode: 'recurring' | 'recurring-existing-only' =
    needsPaymentMethod && isImmediate && Number(preview?.amount_due_minor ?? 0) > 0
      ? 'recurring'
      : 'recurring-existing-only'

  const paymentMethodsQuery = usePaymentMethodsQuery({ enabled: open && needsPaymentMethod })
  const paymentOptionsQuery = usePaymentOptionsQuery(0, { enabled: open && needsPaymentMethod })

  const actionReturnPath = buildBillingCheckoutReturnPath({
    teamId,
    intentId: actionIntentId || undefined,
    subscriptionInvoiceId: actionInvoiceId || undefined,
    flow: 'subscription',
  })

  const planName = card?.name || ''
  const headerTitle = isImmediate
    ? planName
      ? m.billing_changePlan_upgradeTitle({ plan: planName })
      : m.billing_plans_upgradePlan()
    : planName
      ? m.billing_changePlan_downgradeTitle({ plan: planName })
      : m.billing_plans_changePlan()

  const billingPeriodT = createBillingPeriodT(m)
  const targetPeriodLabel = billingPeriodName(card?.period_iso8601, billingPeriodT)
  const hasForfeitedCredit = isImmediate && Number(preview?.forfeited_credit_minor ?? 0) > 0

  const forfeitureQuote = hasForfeitedCredit
    ? JSON.stringify([previewFingerprint, preview?.forfeited_credit_minor, preview?.currency])
    : ''
  const acknowledgeForfeited = Boolean(forfeitureQuote && acceptedQuote === forfeitureQuote)

  const appliedCreditMinor = Math.max(
    0,
    Number(preview?.unused_credit_minor ?? 0) - Number(preview?.forfeited_credit_minor ?? 0),
  )

  const nextPeriodEndText = formatDate(preview?.next_period_end || subscription?.current_period_end, {
    locale,
  })
  const effectiveDateText = formatDate(
    preview?.next_period_end || card?.change_effective_at || subscription?.current_period_end,
    { locale },
  )

  function formatPreviewMoney(amount: Int64WireValue | undefined): string {
    return formatMoney(
      amount,
      preview?.currency || card?.currency_code,
      preview?.currency_decimal_places,
    )
  }

  const breakdownLines: MemohPayBreakdownLine[] = (() => {
    if (!isImmediate || !preview) return []

    const lines: MemohPayBreakdownLine[] = [
      {
        key: 'new-charge',
        label: m.billing_changePlan_newCharge(),
        value: formatPreviewMoney(preview.new_charge_minor),
        tone: 'muted',
      },
    ]
    if (Number(preview.discount_minor ?? 0) > 0) {
      lines.push({
        key: 'discount',
        label: m.billing_checkout_discount(),
        value: `-${formatPreviewMoney(preview.discount_minor)}`,
        tone: 'success',
      })
    }
    if (Number(preview.unused_credit_minor ?? 0) > 0) {
      lines.push({
        key: 'unused-credit',
        label: m.billing_changePlan_unusedCredit(),
        value: `-${formatPreviewMoney(appliedCreditMinor)}`,
        tone: 'success',
      })
    }
    lines.push({
      key: 'due',
      label: m.billing_checkout_amountDueNow(),
      value: formatPreviewMoney(preview.amount_due_minor),
      tone: 'strong',
      dividerAbove: true,
    })
    return lines
  })()

  const canConfirm =
    Boolean(subscription?.subscription_id && card?.target_plan_id && card?.period_iso8601)
    && !previewLoading && !previewError
    && Boolean(preview)
    && (!hasForfeitedCredit || acknowledgeForfeited)

  function clearSubmitError() {
    setSubmitError('')
    setSubmitErrorRaw(null)
  }

  function handleSelectionChange(selection: MemohPaySelection | null) {
    const key = selection?.key ?? ''
    if (key !== lastSelectionKeyRef.current) {
      lastSelectionKeyRef.current = key
      idempotencyKeyRef.current = ''
      clearSubmitError()
    }
  }

  function handleRetryPreview() {
    clearSubmitError()
    void changePreviewQuery.refetch().catch(() => {})
  }

  function handleOpenChange(next: boolean) {
    if (!next && (submitting || confirming)) return
    onOpenChange(next)
  }

  async function handleConfirm(selection: MemohPaySelection | null) {
    const subId = subscription?.subscription_id
    if (!canConfirm || submitting || confirming || !subId || !card?.target_plan_id || !card?.period_iso8601 || !preview) {
      return
    }
    setSubmitting(true)
    clearSubmitError()
    const gen = dialogGenRef.current
    const capturedTeamId = teamId

    try {
      idempotencyKeyRef.current = idempotencyKeyRef.current || randomBillingUUID()
      if (isImmediate) {
        const attempt = idempotencyKeyRef.current
        await activation.captureQuota()
        if (gen !== dialogGenRef.current || attempt !== idempotencyKeyRef.current) return
      }

      const paymentInstrumentId =
        selection?.kind === 'instrument' ? selection.instrument.payment_instrument_id : undefined
      const providerCode =
        selection?.kind === 'provider' ? selection.provider.provider_code : undefined

      const result = await changePlanMutation.mutateAsync({
        subscriptionId: subId,
        targetPlanId: card.target_plan_id,
        targetBillingInterval: card.period_iso8601,
        timing: isImmediate ? 'IMMEDIATE' : 'PERIOD_END',
        paymentInstrumentId,
        providerCode,
        prorationTimestamp: isImmediate ? preview.proration_timestamp : undefined,
        previewFingerprint: isImmediate ? preview.preview_fingerprint : undefined,
        acknowledgeForfeitedCredit: acknowledgeForfeited || undefined,
        idempotencyKey: idempotencyKeyRef.current,
        teamId: capturedTeamId,
      })
      if (gen !== dialogGenRef.current) return

      if (
        isImmediate && (result.status === 'REQUIRES_PAYMENT' || result.status === 'REQUIRES_ACTION')
        && result.checkout && result.invoice_id
      ) {
        if (isHostedRedirectDescriptor(result.checkout)) {
          rememberPurchaseReturn(capturedTeamId, card.code || '', {
            intentId: result.intent_id,
            invoiceId: result.invoice_id,
            billingInterval: card.period_iso8601,
            planId: card.target_plan_id,
            planName: card.name,
          })
        }
        setActionIntentId(result.intent_id ?? '')
        setActionInvoiceId(result.invoice_id ?? '')
        setActionCheckout(result.checkout)
        idempotencyKeyRef.current = ''
        return
      }

      if (!isImmediate || result.status === 'SCHEDULED' || result.timing === 'PERIOD_END') {
        idempotencyKeyRef.current = ''
        invalidateTeamBillingCache(queryClient, capturedTeamId)
        onOpenChange(false)
        const pending = result.pending_change
        if (isImmediate || result.status !== 'SCHEDULED' || result.timing !== 'PERIOD_END'
          || result.subscription?.subscription_id !== subId
          || !pending?.target_plan_version_id || pending.target_billing_interval !== card.period_iso8601
          || Date.parse(pending.effective_at ?? '') !== Date.parse(preview.next_period_end ?? '')) {
          toast.error(
            m.billing_changePlan_scheduleUnverified(),
            buildTargetToastOptions('settings.billing.overview', m.relayRefusal_goToBilling()),
          )
          return
        }
        toast.success(
          m.billing_changePlan_scheduledToast({
            plan: pending.target_plan_name || card.name || '',
            date: formatDate(pending.effective_at, { locale }),
          }),
        )
        onScheduled?.()
        return
      }

      idempotencyKeyRef.current = ''
      setConfirming(true)
      const applied = result.status === 'APPLIED' && result.timing === 'IMMEDIATE'
        && result.subscription?.subscription_id === subId
      await activation.confirm({
        subscriptionId: subId,
        invoiceId: applied ? result.invoice_id : undefined,
        intentId: result.intent_id,
        isCurrent: () => gen === dialogGenRef.current,
      })
    } catch (err) {
      if (gen !== dialogGenRef.current) return
      if (isPlatformApiErrorReason(err, 'PRORATION_PREVIEW_STALE')) {
        toastApiError(err, m.billing_changePlan_previewStale())
        setAcceptedQuote('')
        idempotencyKeyRef.current = ''
        await changePreviewQuery.refetch().catch(() => {})
        return
      }
      if (
        isPlatformApiErrorReason(err, 'PAYMENT_METHOD_REQUIRED')
        || isPlatformApiErrorReason(err, 'PAYMENT_METHOD_NOT_FOUND')
      ) {
        setPaymentMethodPrompted(true)
        idempotencyKeyRef.current = ''
      } else if (!shouldPreservePaymentAttempt(err)) {
        idempotencyKeyRef.current = ''
      }
      setSubmitErrorRaw(err)
      setSubmitError(resolveBillingErrorMessage(err, m.billing_pay_channelErrorFallback()))
    } finally {
      if (gen === dialogGenRef.current) {
        setSubmitting(false)
      }
    }
  }

  function handleActionCancelled() {
    idempotencyKeyRef.current = ''
    setActionCheckout(null)
  }

  function handleMethodAdded() {
    clearSubmitError()
    idempotencyKeyRef.current = ''
  }

  function handleActionSucceeded() {
    const gen = dialogGenRef.current
    setConfirming(true)
    void activation.confirm({
      subscriptionId: subscription?.subscription_id,
      invoiceId: actionInvoiceId,
      intentId: actionIntentId,
      isCurrent: () => gen === dialogGenRef.current,
    })
  }

  function handleActionFailed(err: Error) {
    idempotencyKeyRef.current = ''
    if (isHostedRedirectDescriptor(actionCheckout)) {
      setActionCheckout(null)
      setSubmitErrorRaw(err)
      setSubmitError(resolveBillingErrorMessage(err, m.billing_pay_channelErrorFallback()))
    }
  }

  const hasPeriodEndNotice = !isImmediate && Boolean(preview)
  const hasNoticeContent = hasPeriodEndNotice || hasForfeitedCredit
  const noticeSlot = (busy: boolean) => hasNoticeContent ? (
    <>
      {hasPeriodEndNotice ? (
        <CalloutBanner
          tone="neutral"
          title={m.billing_changePlan_periodEndTitle()}
          description={m.billing_changePlan_periodEndDescription({
            plan: card?.name || '',
            date: effectiveDateText,
          })}
        />
      ) : null}

      {hasForfeitedCredit && preview ? (
        <CalloutBanner
          tone="warning"
          description={m.billing_changePlan_forfeitedCreditWarning({
            amount: formatPreviewMoney(preview.forfeited_credit_minor),
          })}
        />
      ) : null}

      {hasForfeitedCredit ? (
        <Checkbox
          checked={acknowledgeForfeited}
          disabled={previewLoading || busy || confirming}
          onCheckedChange={(checked) => setAcceptedQuote(checked ? forfeitureQuote : '')}
          label={m.billing_changePlan_acknowledgeForfeited()}
        />
      ) : null}
    </>
  ) : null

  if (isDesktopCheckoutRedirect(actionCheckout)) {
    return (
      <DesktopCheckoutReturn
        checkout={actionCheckout}
        intentId={actionIntentId}
        invoiceId={actionInvoiceId}
        subscriptionId={subscription?.subscription_id}
        confirm={activation.confirm}
        onOpenChange={onOpenChange}
      />
    )
  }

  return (
    <MemohPaySheet
      open={open}
      onOpenChange={handleOpenChange}
      mode={sheetMode}
      testIdPrefix="change"
      requiresPaymentMethod={needsPaymentMethod}
      allowAddMethod={needsPaymentMethod}
      preferredMandateId={subscription?.default_mandate_id}
      summaryTitle={headerTitle}
      summarySubtitle={targetPeriodLabel}
      formattedTotal={isImmediate && preview ? formatPreviewMoney(preview.amount_due_minor) : ''}
      amountMinor={isImmediate && preview ? Number(preview.amount_due_minor ?? 0) : 0}
      hasResolvedAmount={Boolean(preview)}
      summaryLoading={previewLoading}
      breakdownLines={breakdownLines}
      breakdownFootnote={
        isImmediate && preview && nextPeriodEndText
          ? m.billing_changePlan_nextRenewalOn({ date: nextPeriodEndText })
          : ''
      }
      methods={paymentMethodsQuery}
      providers={paymentOptionsQuery.data?.providers ?? []}
      stateLoading={previewLoading && !previewError}
      stateBanner={previewStateBanner}
      showRetry={Boolean(previewError)}
      submitError={submitError}
      submitErrorRaw={submitErrorRaw}
      submitting={submitting}
      confirming={confirming}
      canSubmit={canConfirm}
      zeroDueCtaLabel={
        isImmediate
          ? m.billing_changePlan_confirmUpgrade()
          : m.billing_pay_ctaScheduleChange()
      }
      activeCheckout={actionCheckout}
      actionHint={m.billing_changePlan_actionRequiredHint()}
      actionSubmitLabel={m.billing_checkout_payNow()}
      returnPath={actionReturnPath}
      savePaymentMethod
      noticeSlot={noticeSlot}
      onSelectionChange={handleSelectionChange}
      onRetry={handleRetryPreview}
      onSubmit={(selection) => {
        void handleConfirm(selection)
      }}
      onCheckoutSucceeded={handleActionSucceeded}
      onCheckoutFailed={handleActionFailed}
      onCheckoutCancelled={handleActionCancelled}
      onMethodAdded={handleMethodAdded}
    />
  )
}
