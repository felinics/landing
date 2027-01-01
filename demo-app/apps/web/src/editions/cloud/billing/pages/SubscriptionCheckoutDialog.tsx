import { useQuery } from '@tanstack/react-query'
import { CalloutBanner } from '@memohai/ui'
import { useEffect, useRef, useState } from 'react'
import {
  BILLING_PAGE_PATH,
  activeSubscriptionPlanId,
  billingPeriodName,
  buildBillingCheckoutReturnPath,
  buildPaymentMethodSetupReturnPath,
  classifyConfirmPaymentMethodSetup,
  confirmPaymentMethodSetup,
  formatMoney,
  isDesktopCheckoutRedirect,
  isFixedTermGrantSubscription,
  isHostedRedirectDescriptor,
  isPlatformApiErrorReason,
  normalizePriceToMonthlyMinor,
  planNameOf,
  planPriceOf,
  previewSubscriptionCheckout,
  useCreateSubscriptionCheckoutMutation,
  useCurrentTeamId,
  usePaymentMethodsQuery,
  usePaymentOptionsQuery,
  type CheckoutDiscountBreakdown,
  type ClientCheckoutDescriptor,
  type Int64WireValue,
  type StorefrontCard,
  type Subscription,
  type SubscriptionCheckoutPreview,
} from '@/data'
import { type Messages, useLocale, useMessages } from '@/infra/i18n'
import { formatDate } from '@/shared/format'
import { TargetLink } from '@/shared/targets'
import { rememberPurchaseReturn } from '../checkout-return'
import { createBillingPeriodT } from '../i18n-bridge'
import {
  MemohPaySheet,
  type MemohPayBreakdownLine,
  type MemohPayPromoBreakdownItem,
  type MemohPaySelection,
  type MemohPayStateBanner,
} from '../payment'
import { randomBillingUUID, resolveBillingErrorMessage, shouldPreservePaymentAttempt } from '../utils'
import { DesktopCheckoutReturn } from './DesktopCheckoutReturn'
import { usePlanActivation, type PlanUpgradedPayload } from './usePlanActivation'

export interface SubscriptionCheckoutDialogProps {
  readonly open: boolean
  readonly onOpenChange: (open: boolean) => void
  readonly card: StorefrontCard | null
  readonly fixedTermSubscription?: Subscription | null
  readonly currentFixedTermCard?: StorefrontCard | null
  readonly catalogCards?: readonly StorefrontCard[]
  readonly onActivated?: (payload: PlanUpgradedPayload) => void
  readonly onConflict?: (card: StorefrontCard) => void
}

function isPromoErrorReason(err: unknown): boolean {
  return (
    isPlatformApiErrorReason(err, 'PROMOTION_CODE_INVALID_OR_EXPIRED')
    || isPlatformApiErrorReason(err, 'PROMOTION_CODE_EXHAUSTED')
    || isPlatformApiErrorReason(err, 'PROMOTION_CODE_FIRST_TIME_ONLY')
    || isPlatformApiErrorReason(err, 'PROMOTION_CODE_MIN_SUBTOTAL_NOT_MET')
    || isPlatformApiErrorReason(err, 'PROMOTION_CODE_NOT_APPLICABLE')
    || isPlatformApiErrorReason(err, 'PROMOTION_CODE_IS_ACTIVATION_CODE')
    || isPlatformApiErrorReason(err, 'PROMOTION_CODE_RATE_LIMITED')
  )
}

function formatDiscountLabel(item: CheckoutDiscountBreakdown, m: Messages): string {
  const code = item.promotion_code?.trim()
  const baseName = item.coupon_name || m.billing_checkout_discount()
  if (item.discount_type === 'COUPON_DISCOUNT_TYPE_PERCENTAGE' && item.percent_off_bps) {
    const pct = Number((item.percent_off_bps / 100).toFixed(2))
    return code ? `${baseName} (${code}, -${pct}%)` : `${baseName} (-${pct}%)`
  }
  return code ? `${baseName} (${code})` : baseName
}

export function SubscriptionCheckoutDialog(props: SubscriptionCheckoutDialogProps) {
  const { teamId } = useCurrentTeamId()
  const targetKey = `${props.open ? '1' : '0'}:${teamId}:${props.card?.target_plan_id ?? ''}:${props.card?.period_iso8601 ?? ''}`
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

  return <SubscriptionCheckoutDialogInner key={sessionId} {...props} />
}

function SubscriptionCheckoutDialogInner({
  open,
  onOpenChange,
  card,
  fixedTermSubscription = null,
  currentFixedTermCard = null,
  catalogCards = [],
  onActivated,
  onConflict,
}: SubscriptionCheckoutDialogProps) {
  const m = useMessages()
  const { locale } = useLocale()
  const { teamId } = useCurrentTeamId()
  const checkoutMutation = useCreateSubscriptionCheckoutMutation()
  const activation = usePlanActivation({ teamId, card, kind: 'subscription_initial', onOpenChange, onActivated })

  const [openedAt] = useState(() => Date.now())
  const [promoCode, setPromoCode] = useState('')
  const [debouncedPromoCode, setDebouncedPromoCode] = useState('')
  const [submitPromoError, setSubmitPromoError] = useState('')
  const [submitPromoIsActivationCode, setSubmitPromoIsActivationCode] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [submitErrorRaw, setSubmitErrorRaw] = useState<unknown>(null)
  const [submitting, setSubmitting] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [activeCheckout, setActiveCheckout] = useState<ClientCheckoutDescriptor | null>(null)
  const [checkoutSessionStatus, setCheckoutSessionStatus] = useState('')
  const [setupMandateId, setSetupMandateId] = useState('')
  const [checkoutIntentId, setCheckoutIntentId] = useState('')
  const [checkoutInvoiceId, setCheckoutInvoiceId] = useState('')

  const idempotencyKeyRef = useRef('')
  const lastSelectionKeyRef = useRef('')
  const dialogGenRef = useRef(0)

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedPromoCode(promoCode)
    }, 350)
    return () => clearTimeout(timer)
  }, [promoCode])

  useEffect(() => {
    return () => {
      dialogGenRef.current += 1
    }
  }, [])

  const paymentMethodsQuery = usePaymentMethodsQuery({ enabled: open })
  const paymentOptionsQuery = usePaymentOptionsQuery(0, { enabled: open })

  const hasTargetPlan = open && Boolean(card?.target_plan_id && card?.period_iso8601)
  const enteredPromo = promoCode.trim()
  const trimmedPromo = enteredPromo === debouncedPromoCode.trim() ? enteredPromo : ''

  const basePreviewQuery = useQuery({
    queryKey: [
      'billing',
      teamId,
      'checkout-preview',
      card?.target_plan_id ?? '',
      card?.period_iso8601 ?? '',
    ],
    enabled: hasTargetPlan && Boolean(teamId),
    retry: false,
    queryFn: () =>
      previewSubscriptionCheckout(
        {
          planId: card!.target_plan_id!,
          billingInterval: card!.period_iso8601!,
        },
        teamId,
      ),
  })

  const promoPreviewQuery = useQuery({
    queryKey: [
      'billing',
      teamId,
      'checkout-preview-promo',
      card?.target_plan_id ?? '',
      card?.period_iso8601 ?? '',
      trimmedPromo,
    ],
    enabled: hasTargetPlan && Boolean(teamId) && Boolean(trimmedPromo),
    retry: false,
    queryFn: () =>
      previewSubscriptionCheckout(
        {
          planId: card!.target_plan_id!,
          billingInterval: card!.period_iso8601!,
          promotionCode: trimmedPromo,
        },
        teamId,
      ),
  })

  const queryPromoError = (() => {
    if (!trimmedPromo) return ''
    const err = promoPreviewQuery.error
    if (!err || !isPromoErrorReason(err)) return ''
    return resolveBillingErrorMessage(err, m.billing_checkout_promoInvalid())
  })()

  const effectivePromoError = submitPromoError || queryPromoError
  const isActivationCodePromoError =
    submitPromoIsActivationCode
    || (Boolean(trimmedPromo)
      && isPlatformApiErrorReason(promoPreviewQuery.error, 'PROMOTION_CODE_IS_ACTIVATION_CODE'))

  const previewError = (() => {
    if (trimmedPromo && promoPreviewQuery.error && !isPromoErrorReason(promoPreviewQuery.error)) {
      return resolveBillingErrorMessage(promoPreviewQuery.error, m.billing_checkout_previewFailed())
    }
    if (basePreviewQuery.error) {
      return resolveBillingErrorMessage(basePreviewQuery.error, m.billing_checkout_previewFailed())
    }
    return ''
  })()

  const previewRawError =
    trimmedPromo && promoPreviewQuery.error && !isPromoErrorReason(promoPreviewQuery.error)
      ? promoPreviewQuery.error
      : (basePreviewQuery.error ?? null)

  const previewStateBanner: MemohPayStateBanner | null = previewError
    ? {
        tone: 'destructive',
        description: previewError,
        error: previewRawError,
      }
    : null

  const preview: SubscriptionCheckoutPreview | null =
    trimmedPromo && promoPreviewQuery.data && !effectivePromoError
      ? promoPreviewQuery.data
      : (basePreviewQuery.data ?? null)

  const previewAmountKey = `${preview?.amount_due_minor ?? ''}:${preview?.currency ?? ''}`
  useEffect(() => {
    idempotencyKeyRef.current = ''
  }, [previewAmountKey])

  const fixedTermNotice: {
    kind: 'extend' | 'downgrade-replace'
    tone: 'neutral' | 'warning'
    description: string
  } | null = (() => {
    const sub = fixedTermSubscription ?? undefined
    if (!card || !isFixedTermGrantSubscription(sub)) return null

    const periodEnd = sub.current_period_end
    const periodEndMs = periodEnd ? Date.parse(periodEnd) : Number.NaN
    if (!Number.isFinite(periodEndMs) || periodEndMs <= openedAt) return null
    const formattedEnd = formatDate(periodEnd, { locale })
    if (!formattedEnd) return null

    const fixedTermPlanId = activeSubscriptionPlanId(sub) || currentFixedTermCard?.target_plan_id || ''
    if (!fixedTermPlanId || !card.target_plan_id) return null

    if (card.target_plan_id === fixedTermPlanId) {
      return {
        kind: 'extend',
        tone: 'neutral',
        description: m.billing_checkout_fixedTermExtendNotice({ date: formattedEnd }),
      }
    }

    const targetCurrency = (card.currency_code || preview?.currency || 'USD').trim().toUpperCase()
    const targetMonthly = normalizePriceToMonthlyMinor(card.price_cents, card.period_iso8601)

    const currentCard =
      currentFixedTermCard
      ?? catalogCards.find((c) => c.target_plan_id === fixedTermPlanId && !c.is_default_plan)
      ?? null
    const currentPriceFromSub = planPriceOf(sub, targetCurrency)
    const currentCurrency = (
      currentCard?.currency_code
      || currentPriceFromSub?.currency
      || targetCurrency
    )
      .trim()
      .toUpperCase()
    const currentMonthly = currentCard
      ? normalizePriceToMonthlyMinor(currentCard.price_cents, currentCard.period_iso8601)
      : currentPriceFromSub
        ? normalizePriceToMonthlyMinor(currentPriceFromSub.cents, currentPriceFromSub.interval)
        : null

    let isLowerTier = false
    if (targetMonthly !== null && currentMonthly !== null && targetCurrency === currentCurrency) {
      isLowerTier = targetMonthly < currentMonthly
    } else if (catalogCards.length > 0 && currentCard) {
      const targetIdx = catalogCards.findIndex((c) => c.target_plan_id === card.target_plan_id)
      const currentIdx = catalogCards.findIndex((c) => c.target_plan_id === fixedTermPlanId)
      if (targetIdx >= 0 && currentIdx >= 0) {
        isLowerTier = targetIdx < currentIdx
      }
    }

    if (!isLowerTier) return null

    return {
      kind: 'downgrade-replace',
      tone: 'warning',
      description: m.billing_checkout_fixedTermDowngradeWarning({
        targetPlan: card.name || '',
        currentPlan: currentCard?.name || planNameOf(sub) || '',
        date: formattedEnd,
      }),
    }
  })()

  const previewLoading =
    basePreviewQuery.isFetching
    || enteredPromo !== trimmedPromo
    || (Boolean(trimmedPromo) && promoPreviewQuery.isFetching)

  const appliedPromoCode =
    trimmedPromo && promoPreviewQuery.data && !effectivePromoError ? trimmedPromo : ''

  const billingPeriodT = createBillingPeriodT(m)
  const periodLabel = billingPeriodName(card?.period_iso8601, billingPeriodT)
  const summarySubtitle =
    checkoutSessionStatus === 'REQUIRES_SETUP'
      ? m.billing_checkout_setupZeroDue()
      : periodLabel

  const discountItems = preview?.discount_breakdown ?? []
  const totalDiscountMinor = Number(preview?.discount_minor ?? 0)
  const taxMinor = Number(preview?.tax_minor ?? 0)
  const hasDiscount = totalDiscountMinor > 0
  const hasAppliedPromo =
    Boolean(appliedPromoCode) && (discountItems.length > 0 || hasDiscount) && !effectivePromoError

  function formatPreviewMoney(amount: Int64WireValue | undefined): string {
    return formatMoney(
      amount,
      preview?.currency || card?.currency_code,
      preview?.currency_decimal_places,
    )
  }

  const primaryDiscountSummary = discountItems[0]
    ? formatDiscountLabel(discountItems[0], m)
    : appliedPromoCode || m.billing_checkout_discount()

  const promoBreakdownItems: MemohPayPromoBreakdownItem[] = discountItems.map((item) => ({
    key: `${item.coupon_id ?? 'coupon'}-${item.sequence_order ?? 0}`,
    label: formatDiscountLabel(item, m),
    amountText: `-${formatPreviewMoney(item.deducted_minor)}`,
  }))

  const breakdownLines: MemohPayBreakdownLine[] = (() => {
    if (!preview) return []
    if (!hasDiscount && taxMinor <= 0) return []

    const lines: MemohPayBreakdownLine[] = [
      {
        key: 'subtotal',
        label: m.billing_checkout_subtotal(),
        value: formatPreviewMoney(preview.subtotal_minor),
        tone: 'muted',
      },
    ]
    if (hasDiscount) {
      lines.push({
        key: 'discount',
        label: m.billing_checkout_discount(),
        value: `-${formatPreviewMoney(totalDiscountMinor)}`,
        tone: 'success',
      })
    }
    if (taxMinor > 0) {
      lines.push({
        key: 'tax',
        label: m.billing_checkout_tax(),
        value: formatPreviewMoney(preview.tax_minor),
        tone: 'muted',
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

  const checkoutReturnPath =
    checkoutSessionStatus === 'REQUIRES_SETUP'
      ? setupMandateId
        ? buildPaymentMethodSetupReturnPath({
            teamId,
            mandateId: setupMandateId,
            setAsDefault: true,
            flow: 'subscription',
          })
        : BILLING_PAGE_PATH
      : buildBillingCheckoutReturnPath({
          teamId,
          intentId: checkoutIntentId || undefined,
          subscriptionInvoiceId: checkoutInvoiceId || undefined,
          flow: 'subscription',
        })

  // A rejected code must never silently become a full-price purchase. The
  // quote must match the text still visible when the user confirms payment.
  const canContinue =
    Boolean(card?.target_plan_id && card?.period_iso8601)
    && !previewLoading && !previewError
    && Boolean(preview)
    && enteredPromo === appliedPromoCode

  function retryPreview() {
    if (trimmedPromo && promoPreviewQuery.error) void promoPreviewQuery.refetch()
    else void basePreviewQuery.refetch()
  }

  function clearSubmitError() {
    setSubmitError('')
    setSubmitErrorRaw(null)
  }

  function handlePromoCodeChange(next: string) {
    setPromoCode(next)
    setSubmitPromoError('')
    setSubmitPromoIsActivationCode(false)
    idempotencyKeyRef.current = ''
  }

  function handleClearPromo() {
    setPromoCode('')
    setDebouncedPromoCode('')
    setSubmitPromoError('')
    setSubmitPromoIsActivationCode(false)
    idempotencyKeyRef.current = ''
  }

  function handleSelectionChange(selection: MemohPaySelection | null) {
    const key = selection?.key ?? ''
    if (key !== lastSelectionKeyRef.current) {
      lastSelectionKeyRef.current = key
      idempotencyKeyRef.current = ''
      clearSubmitError()
    }
  }

  function handleOpenChange(next: boolean) {
    if (!next && (submitting || confirming)) return
    onOpenChange(next)
  }

  async function handleContinue(selection: MemohPaySelection | null) {
    if (!canContinue || submitting || confirming || !card?.target_plan_id || !card?.period_iso8601) return
    setSubmitting(true)
    clearSubmitError()
    setSubmitPromoError('')
    setSubmitPromoIsActivationCode(false)
    const gen = dialogGenRef.current
    const capturedTeamId = teamId

    try {
      idempotencyKeyRef.current = idempotencyKeyRef.current || randomBillingUUID()
      const attempt = idempotencyKeyRef.current
      await activation.captureQuota()
      if (gen !== dialogGenRef.current || attempt !== idempotencyKeyRef.current) return

      const paymentInstrumentId =
        selection?.kind === 'instrument' ? selection.instrument.payment_instrument_id : undefined
      const providerCode =
        selection?.kind === 'provider' ? selection.provider.provider_code : undefined

      const result = await checkoutMutation.mutateAsync({
        planId: card.target_plan_id,
        billingInterval: card.period_iso8601,
        promotionCode: appliedPromoCode || undefined,
        paymentInstrumentId,
        providerCode,
        idempotencyKey: idempotencyKeyRef.current,
        teamId: capturedTeamId,
      })
      if (gen !== dialogGenRef.current) return

      if (result.status === 'ACTIVATED') {
        idempotencyKeyRef.current = ''
        setConfirming(true)
        await activation.confirm({
          subscriptionId: result.subscription_id,
          invoiceId: result.subscription_id ? result.invoice_id : undefined,
          intentId: result.intent_id,
          isCurrent: () => gen === dialogGenRef.current,
        })
        return
      }

      if (
        (result.status === 'REQUIRES_PAYMENT'
          || result.status === 'REQUIRES_ACTION'
          || result.status === 'REQUIRES_SETUP')
        && result.checkout
      ) {
        const setup = result.status === 'REQUIRES_SETUP'
        if (!result.invoice_id?.trim() || (setup && !result.mandate_id?.trim())) {
          throw new Error('INVALID_SUBSCRIPTION_CHECKOUT_RESPONSE')
        }
        // A provider's client intent is not a platform payment intent. A
        // zero-due subscription is settled against its original invoice.
        const intentId = setup ? undefined : result.intent_id
        if (setup || isHostedRedirectDescriptor(result.checkout)) {
          rememberPurchaseReturn(capturedTeamId, card.code || '', {
            intentId,
            invoiceId: result.invoice_id,
            billingInterval: card.period_iso8601,
            mandateId: result.mandate_id,
            planId: card.target_plan_id,
            planName: card.name,
          })
        }
        setCheckoutSessionStatus(result.status)
        setSetupMandateId(result.mandate_id ?? '')
        setCheckoutIntentId(intentId ?? '')
        setCheckoutInvoiceId(result.invoice_id ?? '')
        setActiveCheckout(result.checkout)
        idempotencyKeyRef.current = ''
        return
      }

      throw new Error('INVALID_SUBSCRIPTION_CHECKOUT_RESPONSE')
    } catch (err) {
      if (gen !== dialogGenRef.current) return
      if (!shouldPreservePaymentAttempt(err)) {
        idempotencyKeyRef.current = ''
      }
      if (isPlatformApiErrorReason(err, 'SUBSCRIPTION_ALREADY_ACTIVE')) {
        onOpenChange(false)
        onConflict?.(card)
        return
      }
      if (isPromoErrorReason(err)) {
        setSubmitPromoError(resolveBillingErrorMessage(err, m.billing_checkout_promoInvalid()))
        setSubmitPromoIsActivationCode(
          isPlatformApiErrorReason(err, 'PROMOTION_CODE_IS_ACTIVATION_CODE'),
        )
        idempotencyKeyRef.current = ''
        return
      }
      setSubmitErrorRaw(err)
      setSubmitError(resolveBillingErrorMessage(err, m.billing_pay_channelErrorFallback()))
    } finally {
      if (gen === dialogGenRef.current) {
        setSubmitting(false)
      }
    }
  }

  function handleMountCancelled() {
    idempotencyKeyRef.current = ''
    setActiveCheckout(null)
    setCheckoutSessionStatus('')
  }

  async function handleMountSucceeded() {
    const gen = dialogGenRef.current
    const capturedTeamId = teamId
    try {
      if (checkoutSessionStatus === 'REQUIRES_SETUP' && setupMandateId) {
        setConfirming(true)
        const confirmRes = await confirmPaymentMethodSetup(
          {
            mandateId: setupMandateId,
            setAsDefault: true,
            // Mandate activation already finalizes the zero-due order.
            // Retrying an unrelated overdue invoice needs separate consent.
            retryOpenInvoice: false,
          },
          capturedTeamId,
        )
        if (gen !== dialogGenRef.current) return
        const outcome = classifyConfirmPaymentMethodSetup(confirmRes)
        if (outcome.kind === 'mandate-failed' || outcome.kind === 'mandate-incomplete') {
          setConfirming(false)
          setActiveCheckout(null)
          setCheckoutSessionStatus('')
          setSubmitError(
            outcome.kind === 'mandate-failed'
              ? m.errors_PAYMENT_METHOD_SETUP_FAILED()
              : m.errors_PAYMENT_METHOD_SETUP_INCOMPLETE(),
          )
          return
        }
      }
      if (gen !== dialogGenRef.current) return
      setConfirming(true)
      await activation.confirm({
        intentId: checkoutIntentId,
        invoiceId: checkoutInvoiceId,
        isCurrent: () => gen === dialogGenRef.current,
      })
    } catch (err) {
      if (gen !== dialogGenRef.current) return
      setConfirming(false)
      setActiveCheckout(null)
      setCheckoutSessionStatus('')
      setSubmitErrorRaw(err)
      setSubmitError(resolveBillingErrorMessage(err, m.billing_checkoutReturn_confirmFailed()))
    }
  }

  function handleMountFailed(err: Error) {
    idempotencyKeyRef.current = ''
    if (isHostedRedirectDescriptor(activeCheckout)) {
      setActiveCheckout(null)
      setCheckoutSessionStatus('')
      setSubmitErrorRaw(err)
      setSubmitError(resolveBillingErrorMessage(err, m.billing_pay_channelErrorFallback()))
    }
  }

  const activationCodeNotice =
    isActivationCodePromoError && effectivePromoError ? (
      <CalloutBanner
        tone="info"
        description={effectivePromoError}
        action={
          <TargetLink
            targetKey="settings.billing.redeem-code"
            variant="action"
            className="text-[12.5px] whitespace-nowrap"
            onBeforeNavigate={() => onOpenChange(false)}
          >
            {m.billing_inviteCode_trigger()}
          </TargetLink>
        }
      />
    ) : null

  const noticeSlot =
    activationCodeNotice || fixedTermNotice ? (
      <div className="space-y-3">
        {activationCodeNotice}
        {fixedTermNotice && (
          <div data-fixed-term-notice={fixedTermNotice.kind}>
            <CalloutBanner tone={fixedTermNotice.tone} description={fixedTermNotice.description} />
          </div>
        )}
      </div>
    ) : null

  if (isDesktopCheckoutRedirect(activeCheckout)) {
    return (
      <DesktopCheckoutReturn
        checkout={activeCheckout}
        intentId={checkoutIntentId}
        invoiceId={checkoutInvoiceId}
        setup={checkoutSessionStatus === 'REQUIRES_SETUP'}
        confirm={activation.confirm}
        onOpenChange={onOpenChange}
      />
    )
  }

  return (
    <MemohPaySheet
      open={open}
      onOpenChange={handleOpenChange}
      mode="recurring"
      testIdPrefix="checkout"
      allowPromoCode
      summaryTitle={card?.name || m.billing_checkout_title()}
      summarySubtitle={summarySubtitle}
      formattedTotal={preview ? formatPreviewMoney(preview.amount_due_minor) : ''}
      amountMinor={preview ? Number(preview.amount_due_minor ?? 0) : 0}
      hasResolvedAmount={Boolean(preview)}
      summaryLoading={previewLoading}
      strikethroughTotal={hasDiscount && preview ? formatPreviewMoney(preview.subtotal_minor) : ''}
      discountBadgeText={hasDiscount ? `-${formatPreviewMoney(totalDiscountMinor)}` : ''}
      breakdownLines={breakdownLines}
      promoCode={promoCode}
      onPromoCodeChange={handlePromoCodeChange}
      appliedPromoSummary={hasAppliedPromo ? primaryDiscountSummary : ''}
      appliedPromoDiscountText={hasAppliedPromo ? `-${formatPreviewMoney(totalDiscountMinor)}` : ''}
      promoBreakdownItems={promoBreakdownItems}
      promoError={isActivationCodePromoError ? '' : effectivePromoError}
      onClearPromo={handleClearPromo}
      methods={paymentMethodsQuery}
      providers={paymentOptionsQuery.data?.providers ?? []}
      stateBanner={previewStateBanner}
      showRetry={Boolean(previewError)}
      onRetry={retryPreview}
      submitError={submitError}
      submitErrorRaw={submitErrorRaw}
      submitting={submitting}
      confirming={confirming}
      canSubmit={canContinue}
      activeCheckout={activeCheckout}
      actionHint={
        checkoutSessionStatus === 'REQUIRES_ACTION'
          ? m.billing_changePlan_actionRequiredHint()
          : ''
      }
      actionSubmitLabel={
        checkoutSessionStatus === 'REQUIRES_SETUP'
          ? m.billing_paymentMethods_saveAndActivate()
          : m.billing_checkout_payNow()
      }
      returnPath={checkoutReturnPath}
      savePaymentMethod={
        checkoutSessionStatus === 'REQUIRES_PAYMENT'
        || checkoutSessionStatus === 'REQUIRES_SETUP'
      }
      noticeSlot={() => noticeSlot}
      onSelectionChange={handleSelectionChange}
      onSubmit={(selection) => {
        void handleContinue(selection)
      }}
      onCheckoutSucceeded={() => {
        void handleMountSucceeded()
      }}
      onCheckoutFailed={handleMountFailed}
      onCheckoutCancelled={handleMountCancelled}
    />
  )
}
