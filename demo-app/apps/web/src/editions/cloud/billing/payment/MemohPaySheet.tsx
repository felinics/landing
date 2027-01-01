import {
  CalloutBanner,
  Dialog,
  DialogBody,
  DialogContent,
  DialogTitle,
  IconButton,
  InlineLoadingRow,
  cn,
} from '@memohai/ui'
import { ArrowLeft, ShieldCheck } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  BILLING_CHECKOUT_RETURN_PATH,
  canSubmitMemohPayOrder,
  currentWorkspaceSessionKey,
  isUsablePaymentInstrument,
  isHostedRedirectDescriptor,
  performHostedCheckoutRedirect,
  resolveMemohPayFooterNotice,
  resolveMemohPayPrimaryCtaLabel,
  samePaymentInstrument,
  useCheckPaymentMethodsMutation,
  useCurrentTeamId,
  useMemohPayMethods,
  useWorkspaceSessionKey,
  type usePaymentMethodsQuery,
  type ClientCheckoutDescriptor,
  type MemohPayBreakdownLine,
  type MemohPayMode,
  type MemohPayPromoBreakdownItem,
  type MemohPaySelection,
  type MemohPayStateBanner,
  type PaymentCheckoutResult,
  type PaymentInstrument,
  type PaymentOption,
} from '@/data'
import { useLocale, useMessages } from '@/infra/i18n'
import { NativePanel, settings, useNativePanel, type NativeGroup } from '@/shared/settings/native-panel'
import { createMemohPayT } from '../i18n-bridge'
import { NativeCheckoutReturn, NativeSetupReturn, type CheckoutReturnActions } from './NativeCheckoutReturn'
import { MemohPayMethodPicker } from './MemohPayMethodPicker'
import { MemohPayOrderReview } from './MemohPayOrderReview'
import { PaymentCheckoutMount } from './PaymentCheckoutMount'
import { PaymentSetupProviderPicker } from './PaymentSetupProviderPicker'
import {
  usePaymentMethodSetupFlow,
  type PaymentMethodSetupSavedPayload,
} from './usePaymentMethodSetupFlow'

export type {
  MemohPayBreakdownLine,
  MemohPayMode,
  MemohPayPromoBreakdownItem,
  MemohPaySelection,
  MemohPayStateBanner,
  PaymentMethodSetupSavedPayload,
}

export interface MemohPaySheetProps {
  readonly open: boolean
  readonly onOpenChange: (open: boolean) => void
  readonly mode?: MemohPayMode
  readonly headerTitle?: string
  readonly summaryTitle: string
  readonly summarySubtitle?: string
  readonly formattedTotal?: string
  /** Amount due in minor units; drives >0 vs ==0 CTA copy. */
  readonly amountMinor?: number
  readonly hasResolvedAmount?: boolean
  readonly summaryLoading?: boolean
  readonly strikethroughTotal?: string
  readonly discountBadgeText?: string
  readonly breakdownLines?: readonly MemohPayBreakdownLine[]
  readonly breakdownFootnote?: string
  readonly allowPromoCode?: boolean
  readonly promoCode?: string
  readonly onPromoCodeChange?: (value: string) => void
  readonly appliedPromoSummary?: string
  readonly appliedPromoDiscountText?: string
  readonly promoBreakdownItems?: readonly MemohPayPromoBreakdownItem[]
  readonly promoError?: string
  readonly onClearPromo?: () => void
  readonly requiresPaymentMethod?: boolean
  readonly methods: Pick<ReturnType<typeof usePaymentMethodsQuery>, 'data' | 'isPending' | 'isFetching' | 'error' | 'refetch'>
  readonly providers?: readonly PaymentOption[]
  readonly preferredMandateId?: string
  readonly allowAddMethod?: boolean
  readonly setupRetryOpenInvoice?: boolean
  readonly stateLoading?: boolean
  readonly stateBanner?: MemohPayStateBanner | null
  readonly showRetry?: boolean
  readonly submitError?: string
  readonly submitErrorRaw?: unknown
  readonly submitting?: boolean
  readonly confirming?: boolean
  readonly canSubmit?: boolean
  readonly zeroDueCtaLabel?: string
  readonly ctaLabelOverride?: string
  readonly footerNotice?: string
  readonly activeCheckout?: ClientCheckoutDescriptor | null
  readonly actionHint?: string
  readonly actionSubmitLabel?: string
  readonly returnPath?: string
  readonly savePaymentMethod?: boolean
  readonly testIdPrefix?: 'checkout' | 'topup' | 'change' | 'past-due'
  readonly reviewedQuote?: string
  readonly hostedReturn?: CheckoutReturnActions
  readonly nativeAmount?: (busy: boolean) => NativeGroup
  readonly amountInputSlot?: (busy: boolean) => ReactNode
  readonly noticeSlot?: (busy: boolean) => ReactNode
  readonly onSelectionChange?: (selection: MemohPaySelection | null) => void
  readonly onSubmit?: (selection: MemohPaySelection | null) => void
  readonly onRetry?: () => void
  readonly onCheckoutSucceeded?: (result: PaymentCheckoutResult) => void
  readonly onCheckoutFailed?: (error: Error) => void
  readonly onCheckoutCancelled?: () => void
  readonly onMethodAdded?: (payload: PaymentMethodSetupSavedPayload) => void
}

type PaySheetView = 'review' | 'methods' | 'setup-providers' | 'action' | 'confirming'

export function MemohPaySheet(props: MemohPaySheetProps) {
  const { open, onOpenChange } = props
  const [openSession, setOpenSession] = useState(0)
  const [prevOpen, setPrevOpen] = useState(open)

  if (prevOpen !== open) {
    setPrevOpen(open)
    if (open) {
      setOpenSession((n) => n + 1)
    }
  }

  if (!open) {
    return null
  }

  return (
    <MemohPaySheetInner
      key={openSession}
      {...props}
      onOpenChange={onOpenChange}
    />
  )
}

function MemohPaySheetInner({
  open,
  onOpenChange,
  mode = 'recurring',
  headerTitle = '',
  summaryTitle,
  summarySubtitle = '',
  formattedTotal = '',
  amountMinor = 0,
  hasResolvedAmount = true,
  summaryLoading = false,
  strikethroughTotal = '',
  discountBadgeText = '',
  breakdownLines = [],
  breakdownFootnote = '',
  allowPromoCode = false,
  promoCode = '',
  onPromoCodeChange,
  appliedPromoSummary = '',
  appliedPromoDiscountText = '',
  promoBreakdownItems = [],
  promoError = '',
  onClearPromo,
  requiresPaymentMethod = true,
  methods,
  providers = [],
  preferredMandateId = '',
  allowAddMethod,
  setupRetryOpenInvoice = false,
  stateLoading: orderLoading = false,
  stateBanner = null,
  showRetry = false,
  submitError = '',
  submitErrorRaw,
  submitting = false,
  confirming = false,
  canSubmit = true,
  zeroDueCtaLabel = '',
  ctaLabelOverride = '',
  footerNotice = '',
  activeCheckout = null,
  actionHint = '',
  actionSubmitLabel = '',
  returnPath = BILLING_CHECKOUT_RETURN_PATH,
  savePaymentMethod = false,
  testIdPrefix,
  reviewedQuote,
  hostedReturn,
  nativeAmount,
  amountInputSlot,
  noticeSlot,
  onSelectionChange,
  onSubmit,
  onRetry,
  onCheckoutSucceeded,
  onCheckoutFailed,
  onCheckoutCancelled,
  onMethodAdded,
}: MemohPaySheetProps) {
  const m = useMessages()
  const native = useNativePanel()
  const memohPayT = createMemohPayT(m)
  const { locale } = useLocale()
  const [mountSubmitting, setMountSubmitting] = useState(false)
  const [localView, setLocalView] = useState<'review' | 'methods' | 'setup-providers'>('review')
  const [setupProvidersReturnView, setSetupProvidersReturnView] = useState<'review' | 'methods'>('methods')
  const { teamId } = useCurrentTeamId()
  const workspace = useWorkspaceSessionKey()
  const checkMethods = useCheckPaymentMethodsMutation()
  const checkingCard = useRef(false)
  const instruments = requiresPaymentMethod ? methods.data ?? [] : []
  const methodError = requiresPaymentMethod && (checkMethods.error || methods.error)
  const stateLoading = orderLoading || (requiresPaymentMethod && methods.isPending)
  const hostedRedirectGenRef = useRef(0)

  const onCheckoutFailedRef = useRef(onCheckoutFailed)
  const onSelectionChangeRef = useRef(onSelectionChange)
  useEffect(() => {
    onCheckoutFailedRef.current = onCheckoutFailed
    onSelectionChangeRef.current = onSelectionChange
  })

  useEffect(() => {
    hostedRedirectGenRef.current += 1
    const gen = hostedRedirectGenRef.current
    if (!open || confirming || !activeCheckout || !isHostedRedirectDescriptor(activeCheckout)) return

    void (async () => {
      try {
        await performHostedCheckoutRedirect(activeCheckout, {
          locale,
          returnPath,
          savePaymentMethod,
          isCancelled: () => gen !== hostedRedirectGenRef.current,
        })
      } catch (err) {
        if (gen !== hostedRedirectGenRef.current) return
        onCheckoutFailedRef.current?.(err instanceof Error ? err : new Error(String(err)))
      }
    })()

    return () => {
      hostedRedirectGenRef.current += 1
    }
  }, [activeCheckout, confirming, locale, open, returnPath, savePaymentMethod])

  const {
    usableInstruments,
    disabledInstruments,
    channelProviders,
    selection,
    needsReselection,
    selectInstrument,
    selectProvider,
  } = useMemohPayMethods({
    mode,
    instruments,
    providers,
    preferredMandateId,
  })

  const selectionKey = selection?.key ?? ''
  useEffect(() => {
    onSelectionChangeRef.current?.(selection)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fire when effective selection identity changes
  }, [selectionKey])

  const setupFlow = usePaymentMethodSetupFlow({
    providers,
    setAsDefault: true,
    retryOpenInvoice: setupRetryOpenInvoice,
    onBeforeHostedRedirect: () => {
      if (localView !== 'setup-providers') {
        setLocalView('review')
      }
    },
    onErrorFallback: () => {
      setLocalView(setupFlow.eligibleProviders.length > 1 ? 'setup-providers' : 'review')
    },
    onSaved: async (payload) => {
      if (setupRetryOpenInvoice && payload.openInvoiceRetried) {
        onMethodAdded?.(payload)
        onOpenChange(false)
        return
      }
      // Confirmation invalidates the list. A setup response alone must not
      // bring back a saved card that the team no longer has.
      if (payload.paymentMethod) selectInstrument(payload.paymentMethod)
      setLocalView('review')
      onMethodAdded?.(payload)
    },
  })

  const currentActionDescriptor: ClientCheckoutDescriptor | null =
    setupFlow.activeDescriptor ?? activeCheckout ?? null

  const isHostedRedirectAction = isHostedRedirectDescriptor(currentActionDescriptor)
  const isInSheetSetupOnly =
    Boolean(setupFlow.activeDescriptor) && setupFlow.step === 'setup'
  const parentRedirecting =
    Boolean(activeCheckout) && isHostedRedirectDescriptor(activeCheckout)
  const busy = submitting || mountSubmitting || setupFlow.busy || parentRedirecting || checkMethods.isPending

  const mustChoose = requiresPaymentMethod && needsReselection
  const activeInlineError = mustChoose ? m.billing_paymentMethods_reselect() : submitError || setupFlow.setupError
  const activeInlineErrorRaw = submitError ? submitErrorRaw : setupFlow.setupErrorRaw

  const effectiveView: PaySheetView =
    confirming || setupFlow.confirming
      ? 'confirming'
      : currentActionDescriptor && !isHostedRedirectAction
        ? 'action'
        : localView

  const showHeaderBack =
    effectiveView === 'methods'
    || (effectiveView === 'setup-providers' && !busy)
    || (effectiveView === 'action' && !busy)

  const headerCentered =
    effectiveView === 'methods'
    || (effectiveView === 'setup-providers'
      && (showHeaderBack || setupFlow.eligibleProviders.length > 1))
    || (effectiveView === 'action' && showHeaderBack)

  const actionHeaderTitle = isInSheetSetupOnly
    ? m.billing_paymentMethods_addTitle()
    : m.billing_pay_verifyTitle()

  const effectiveActionHint =
    setupFlow.step === 'retry-action'
      ? m.billing_changePlan_actionRequiredHint()
      : isInSheetSetupOnly
        ? ''
        : actionHint

  const effectiveActionSubmitLabel = setupFlow.activeDescriptor
    ? setupFlow.mountSubmitLabel
    : actionSubmitLabel || m.billing_checkout_payNow()

  const effectiveSavePaymentMethod = setupFlow.activeDescriptor
    ? setupFlow.step === 'setup'
    : savePaymentMethod

  const effectiveActionReturnPath = setupFlow.activeDescriptor
    ? setupFlow.returnPath
    : returnPath

  const effectiveAllowAddMethod =
    channelProviders.length > 0
      ? false
      : allowAddMethod !== undefined
        ? allowAddMethod
        : mode === 'recurring-existing-only'

  const isDirectAddTrigger =
    mode === 'recurring-existing-only'
    && usableInstruments.length === 0
    && disabledInstruments.length === 0
    && effectiveAllowAddMethod

  const totalMethodEntries =
    usableInstruments.length
    + disabledInstruments.length
    + channelProviders.length
    + (effectiveAllowAddMethod ? 1 : 0)

  const canSwitchMethod =
    mustChoose
    || isDirectAddTrigger
    || effectiveAllowAddMethod
    || disabledInstruments.length > 0
    || totalMethodEntries > 1

  const resolvedPrimaryCtaLabel = resolveMemohPayPrimaryCtaLabel(
    {
      mode,
      redirecting: parentRedirecting || setupFlow.redirecting,
      ctaLabelOverride,
      requiresPaymentMethod,
      hasResolvedAmount,
      amountMinor,
      formattedTotal,
      zeroDueCtaLabel,
      selection,
    },
    memohPayT,
  )

  const resolvedFooterNotice = resolveMemohPayFooterNotice(
    {
      mode,
      footerNotice,
      requiresPaymentMethod,
      hasResolvedAmount,
      amountMinor,
      selection,
    },
    memohPayT,
  )

  // Friendly fallback on dev stack when no providers are configured and no saved cards exist.
  const noPaymentChannelsConfigured =
    !stateLoading
    && !stateBanner
    && requiresPaymentMethod
    && mode !== 'recurring-existing-only'
    && usableInstruments.length === 0
    && channelProviders.length === 0
    && !effectiveAllowAddMethod

  const methodsUnavailable = Boolean(methodError && !stateBanner)
  const effectiveStateBanner: MemohPayStateBanner | null =
    stateBanner
    ?? (methodError ? {
      tone: 'destructive',
      description: m.billing_paymentMethods_loadFailed(),
      error: methodError,
    } : null)
    ?? (noPaymentChannelsConfigured
      ? {
          tone: 'warning',
          description: m.billing_paymentMethods_noAvailableProvider(),
        }
      : null)

  const effectiveCanSubmit = canSubmitMemohPayOrder({
    mode,
    busy,
    stateLoading,
    hasStateBanner: Boolean(effectiveStateBanner),
    canSubmit: canSubmit && !mustChoose && !(requiresPaymentMethod && methods.isFetching),
    requiresPaymentMethod,
    amountMinor,
    usableInstrumentCount: usableInstruments.length,
    disabledInstrumentCount: disabledInstruments.length,
    selection,
  })

  function handlePaymentRowClick() {
    if (busy) return
    setupFlow.clearError()
    if (isDirectAddTrigger) {
      handleTriggerAddMethod('review')
      return
    }
    setLocalView('methods')
  }

  function handlePickInstrument(instrument: PaymentInstrument) {
    if (busy || !instrument.payment_instrument_id) return
    setupFlow.clearError()
    selectInstrument(instrument)
    setLocalView('review')
  }

  function handlePickProvider(option: PaymentOption) {
    if (busy || !option.provider_code) return
    setupFlow.clearError()
    selectProvider(option.provider_code)
    setLocalView('review')
  }

  function handleTriggerAddMethod(origin: 'review' | 'methods') {
    if (busy) return
    setupFlow.clearError()
    if (setupFlow.eligibleProviders.length > 1) {
      setSetupProvidersReturnView(origin)
      setupFlow.ensureDefaultProviderSelected()
      setLocalView('setup-providers')
      return
    }
    void setupFlow.startSession(setupFlow.defaultProvider?.provider_code)
  }

  async function handleMountSucceeded(result: PaymentCheckoutResult) {
    if (!setupFlow.activeDescriptor) {
      onCheckoutSucceeded?.(result)
      return
    }
    await setupFlow.onMountSucceeded()
  }

  function handleMountFailed(err: Error) {
    if (setupFlow.activeDescriptor) {
      setupFlow.onMountFailed()
      return
    }
    onCheckoutFailed?.(err)
  }

  function handleMountCancelled() {
    if (mountSubmitting) return
    if (setupFlow.activeDescriptor) {
      setupFlow.cancelActiveMount()
      setLocalView(setupFlow.eligibleProviders.length > 1 ? 'setup-providers' : 'review')
      return
    }
    onCheckoutCancelled?.()
  }

  function handleHeaderBack() {
    if (busy) return
    if (effectiveView === 'setup-providers') {
      setLocalView(setupProvidersReturnView)
      setupFlow.clearError()
      return
    }
    if (effectiveView === 'methods') {
      setLocalView('review')
      setupFlow.clearError()
      return
    }
    if (effectiveView === 'action') {
      handleMountCancelled()
    }
  }

  function handlePrimarySubmit() {
    if (!effectiveCanSubmit || checkingCard.current) return
    setupFlow.clearError()
    if (!requiresPaymentMethod || selection?.kind !== 'instrument') {
      onSubmit?.(requiresPaymentMethod ? selection : null)
      return
    }
    // A double click can arrive before the query observer publishes isPending.
    checkingCard.current = true
    checkMethods.mutate({ teamId, workspace }, {
      onSettled: () => { checkingCard.current = false },
      onSuccess: (latest) => {
        if (!workspace || currentWorkspaceSessionKey() !== workspace) return
        const valid = latest.some(card => samePaymentInstrument(selection.instrument, card)
          && isUsablePaymentInstrument(card, providers))
        if (valid) onSubmit?.(selection)
      },
    })
  }

  function handleDialogOpenChange(next: boolean) {
    if (!next && (busy || effectiveView === 'confirming')) return
    onOpenChange(next)
  }

  const setupTitle = setupRetryOpenInvoice ? m.billing_pastDue_updateAndPayTitle() : m.billing_paymentMethods_addTitle()
  if (native && effectiveView === 'confirming') {
    return (
      <NativePanel
        name="billing/checkout/confirming"
        title={headerTitle || m.billing_pay_brandTitle()}
        onBack={() => handleDialogOpenChange(false)}
        loading
        groups={[settings.group(undefined, settings.info(
          testIdPrefix === 'topup' ? m.billing_topUp_return_checking() : m.common_loading(),
        ))]}
      />
    )
  }

  if (native && setupFlow.redirecting) {
    return <NativeSetupReturn flow={setupFlow} close={() => setLocalView(setupProvidersReturnView)} />
  }
  if (native && parentRedirecting && hostedReturn) {
    return <NativeCheckoutReturn {...hostedReturn} />
  }

  const setupPicker = effectiveView === 'setup-providers' && (
    <PaymentSetupProviderPicker
      nativePage={native ? {
        name: 'billing/checkout/setup',
        title: setupTitle,
        onBack: handleHeaderBack,
        groups: [],
      } : undefined}
      providers={setupFlow.eligibleProviders}
      selectedProvider={setupFlow.selectedProvider}
      selectedProviderCode={setupFlow.selectedProviderCode}
      hintText={
        setupRetryOpenInvoice
          ? m.billing_pastDue_updateAndPayHint()
          : m.billing_paymentMethods_addDescription()
      }
      footerNotice={setupFlow.footerNoticeText}
      ctaLabel={setupFlow.primaryCtaLabel}
      error={setupFlow.setupError}
      errorRaw={setupFlow.setupErrorRaw}
      loading={setupFlow.busy}
      disabled={busy}
      showSingleCard
      submitVariant="sheet"
      onSelect={setupFlow.selectProvider}
      onSubmit={() => {
        void setupFlow.startSession(setupFlow.selectedProviderCode)
      }}
    />
  )
  const body = effectiveView === 'confirming' ? (
    <div className="py-6" data-pay-confirming="">
      <InlineLoadingRow>{m.billing_checkoutReturn_confirming()}</InlineLoadingRow>
    </div>
  ) : effectiveView === 'action' && currentActionDescriptor ? (
    <div className="space-y-4" data-pay-action-view="">
      {formattedTotal && !isInSheetSetupOnly && (
        <div className="flex items-baseline justify-between gap-4 border-b border-line pb-3.5">
          <div className="min-w-0">
            <p className="truncate text-[15px] font-semibold text-ink">{summaryTitle}</p>
            {summarySubtitle && (
              <p className="mt-0.5 truncate text-[13px] text-ink-3">{summarySubtitle}</p>
            )}
          </div>
          <span className="shrink-0 text-[18px] font-semibold text-ink tabular-nums">
            {formattedTotal}
          </span>
        </div>
      )}

      {effectiveActionHint && (
        <CalloutBanner tone="warning" description={effectiveActionHint} />
      )}

      <PaymentCheckoutMount
        descriptor={currentActionDescriptor}
        submitting={mountSubmitting}
        onSubmittingChange={setMountSubmitting}
        formattedAmount={isInSheetSetupOnly ? '' : formattedTotal}
        returnPath={effectiveActionReturnPath}
        savePaymentMethod={effectiveSavePaymentMethod}
        submitLabel={effectiveActionSubmitLabel}
        showCancel
        onSucceeded={(result) => {
          void handleMountSucceeded(result)
        }}
        onFailed={handleMountFailed}
        onCancelled={handleMountCancelled}
      />
    </div>
  ) : effectiveView === 'setup-providers' ? (
    native ? setupPicker : <div data-pay-setup-providers="">{setupPicker}</div>
  ) : effectiveView === 'methods' ? (
    <MemohPayMethodPicker
      nativeBack={native ? handleHeaderBack : undefined}
      mode={mode}
      hasResolvedAmount={hasResolvedAmount}
      amountMinor={amountMinor}
      selection={selection}
      allInstruments={instruments}
      allProviders={providers}
      usableInstruments={usableInstruments}
      disabledInstruments={disabledInstruments}
      channelProviders={channelProviders}
      allowAddMethod={effectiveAllowAddMethod}
      setupRetryOpenInvoice={setupRetryOpenInvoice}
      hasMultipleSetupProviders={setupFlow.eligibleProviders.length > 1}
      creatingSetupSession={setupFlow.creatingSession}
      busy={busy}
      setupError={setupFlow.setupError}
      setupErrorRaw={setupFlow.setupErrorRaw}
      onPickInstrument={handlePickInstrument}
      onPickProvider={handlePickProvider}
      onAddMethod={() => handleTriggerAddMethod('methods')}
    />
  ) : (
    <MemohPayOrderReview
      nativePage={native ? {
        name: 'billing/checkout',
        orderKey: JSON.stringify([teamId, reviewedQuote, amountMinor, selectionKey]),
        title: headerTitle || m.billing_pay_brandTitle(),
        onBack: () => handleDialogOpenChange(false),
        groups: [nativeAmount?.(busy)],
      } : undefined}
      mode={mode}
      summaryTitle={summaryTitle}
      summarySubtitle={summarySubtitle}
      formattedTotal={formattedTotal}
      amountMinor={amountMinor}
      hasResolvedAmount={hasResolvedAmount}
      summaryLoading={summaryLoading}
      strikethroughTotal={strikethroughTotal}
      discountBadgeText={discountBadgeText}
      breakdownLines={breakdownLines}
      breakdownFootnote={breakdownFootnote}
      allowPromoCode={allowPromoCode}
      promoCode={promoCode}
      appliedPromoSummary={appliedPromoSummary}
      appliedPromoDiscountText={appliedPromoDiscountText}
      promoBreakdownItems={promoBreakdownItems}
      promoError={promoError}
      requiresPaymentMethod={requiresPaymentMethod}
      selection={selection}
      allInstruments={instruments}
      allProviders={providers}
      usableInstrumentCount={usableInstruments.length}
      disabledInstruments={disabledInstruments}
      channelProviders={channelProviders}
      canSwitchMethod={canSwitchMethod}
      isDirectAddTrigger={isDirectAddTrigger}
      setupRetryOpenInvoice={setupRetryOpenInvoice}
      creatingSetupSession={setupFlow.creatingSession}
      stateLoading={stateLoading}
      stateBanner={effectiveStateBanner}
      showRetry={methodsUnavailable || showRetry}
      inlineError={activeInlineError}
      inlineErrorRaw={activeInlineErrorRaw}
      footerNotice={resolvedFooterNotice}
      primaryCtaLabel={resolvedPrimaryCtaLabel}
      canSubmit={effectiveCanSubmit}
      busy={busy}
      testIdPrefix={testIdPrefix}
      amountInputSlot={native ? undefined : amountInputSlot?.(busy)}
      noticeSlot={noticeSlot?.(busy)}
      onPromoCodeChange={(val) => onPromoCodeChange?.(val)}
      onClearPromo={() => onClearPromo?.()}
      onOpenMethods={handlePaymentRowClick}
      onRetry={() => {
        if (!methodsUnavailable) return onRetry?.()
        checkMethods.reset()
        void methods.refetch()
      }}
      onSubmit={handlePrimarySubmit}
    />
  )
  if (native && effectiveView !== 'action') return body

  let headerTitleNode: ReactNode
  if (effectiveView === 'methods') {
    headerTitleNode = m.billing_pay_chooseMethodTitle()
  } else if (effectiveView === 'setup-providers') {
    headerTitleNode = setupTitle
  } else if (effectiveView === 'action') {
    headerTitleNode = actionHeaderTitle
  } else {
    headerTitleNode = (
      <span className="inline-flex items-center gap-1.5">
        <ShieldCheck size={16} className="text-ink-3" aria-hidden="true" />
        <span>{headerTitle || m.billing_pay_brandTitle()}</span>
      </span>
    )
  }

  return (
    <Dialog open={open} onOpenChange={handleDialogOpenChange}>
      <DialogContent
        size="md"
        showClose={!busy && effectiveView !== 'confirming'}
        mobilePresentation={native ? 'fullscreen' : undefined}
        className={cn('sm:max-w-[448px]', native && 'max-md:px-4 max-md:py-4')}
        data-memoh-pay-sheet=""
        data-pay-view={effectiveView}
      >
        <div
          className={cn(
            'relative flex min-h-7 shrink-0 items-center pr-8',
            headerCentered ? 'justify-center pl-8' : 'justify-start',
          )}
        >
          {showHeaderBack && (
            <IconButton
              label={m.common_back()}
              size="sm"
              tip={false}
              className="absolute left-0"
              onClick={handleHeaderBack}
            >
              <ArrowLeft size={16} strokeWidth={1.75} aria-hidden="true" />
            </IconButton>
          )}
          <DialogTitle className={cn('truncate', headerCentered && 'text-center')}>
            {headerTitleNode}
          </DialogTitle>
        </div>

        <DialogBody>
          {body}
        </DialogBody>
      </DialogContent>
    </Dialog>
  )
}
