import {
  Button,
  CalloutBanner,
  Checkbox,
  Dialog,
  DialogBody,
  DialogContent,
  DialogTitle,
  IconButton,
  InlineLoadingRow,
  cn,
} from '@memohai/ui'
import { ArrowLeft, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import {
  formatMoney,
  hasApiErrorCorrelation,
  usePastDueQuote,
  usePaymentOptionsQuery,
  type Subscription,
} from '@/data'
import { useMessages } from '@/infra/i18n'
import { ErrorCorrelation } from '@/shared/errors'
import { NativePanel, settings, useNativePanel } from '@/shared/settings/native-panel'
import {
  PaymentCheckoutMount,
  PaymentSetupProviderPicker,
  usePaymentMethodSetupFlow,
  type PaymentMethodSetupSavedPayload,
} from '../payment'
import { NativeSetupReturn } from '../payment/NativeCheckoutReturn'
import { resolveBillingErrorMessage } from '../utils'

export interface PaymentMethodSetupDialogProps {
  readonly open: boolean
  readonly onOpenChange: (open: boolean) => void
  readonly setAsDefault?: boolean
  readonly retryOpenInvoice?: boolean
  readonly pastDueSubscription?: Subscription | null
  readonly onSaved?: (payload: PaymentMethodSetupSavedPayload) => void
}

export function PaymentMethodSetupDialog(props: PaymentMethodSetupDialogProps) {
  const [openSession, setOpenSession] = useState(0)
  const [prevOpen, setPrevOpen] = useState(props.open)

  if (prevOpen !== props.open) {
    setPrevOpen(props.open)
    if (props.open) {
      setOpenSession((n) => n + 1)
    }
  }

  if (!props.open) {
    return null
  }

  return <PaymentMethodSetupDialogInner key={openSession} {...props} />
}

function PaymentMethodSetupDialogInner({
  open,
  onOpenChange,
  setAsDefault = true,
  retryOpenInvoice = false,
  pastDueSubscription = null,
  onSaved,
}: PaymentMethodSetupDialogProps) {
  const m = useMessages()
  const native = useNativePanel()
  const [mountSubmitting, setMountSubmitting] = useState(false)
  const [authorizedQuote, setAuthorizedQuote] = useState('')
  const quote = usePastDueQuote(pastDueSubscription, open)
  const amount = quote.amount
  const formattedPastDueAmount = amount ? formatMoney(amount.cents, amount.currency) : ''
  // An opt-in for one overdue payment must not authorize a different invoice
  // or amount after the billing data refreshes.
  const quoteKey = amount?.key ?? ''
  const showPastDueOptIn = Boolean(pastDueSubscription) && !retryOpenInvoice
  const optInRetryPastDue = Boolean(quoteKey && quoteKey === authorizedQuote)
  const effectiveRetryOpenInvoice = retryOpenInvoice || (showPastDueOptIn && optInRetryPastDue)

  const optionsQuery = usePaymentOptionsQuery(0, { enabled: open })

  const setupFlow = usePaymentMethodSetupFlow({
    providers: optionsQuery.data?.providers ?? [],
    setAsDefault,
    retryOpenInvoice: effectiveRetryOpenInvoice,
    retryQuote: effectiveRetryOpenInvoice ? quoteKey : undefined,
    dueAmountLabel: formattedPastDueAmount,
    onSaved: (payload) => {
      onOpenChange(false)
      onSaved?.(payload)
    },
  })

  const busy = setupFlow.busy || setupFlow.confirming || mountSubmitting
  const optionsLoading = optionsQuery.isPending && !optionsQuery.data && !optionsQuery.error

  const dialogTitle =
    setupFlow.step === 'retry-action'
      ? m.billing_pastDue_verifyTitle()
      : setupFlow.retryOpenInvoice
        ? showPastDueOptIn
          ? m.billing_paymentMethods_addAndPayTitle()
          : m.billing_pastDue_updateAndPayTitle()
        : m.billing_paymentMethods_addTitle()

  const loadFailureText = optionsQuery.error
    ? resolveBillingErrorMessage(optionsQuery.error, m.billing_paymentMethods_setupFailed())
    : optionsQuery.data && setupFlow.eligibleProviders.length === 0
      ? m.billing_paymentMethods_noAvailableProvider()
      : ''

  const isInteractiveMountView = Boolean(setupFlow.activeDescriptor) && !setupFlow.confirming
  const showHeaderBack =
    isInteractiveMountView && setupFlow.step !== 'retry-action' && !busy

  const headerCentered = isInteractiveMountView
    ? showHeaderBack
    : !optionsLoading && !loadFailureText && setupFlow.eligibleProviders.length > 1

  function handleRetryLoadOptions() {
    setupFlow.clearError()
    void optionsQuery.refetch().catch(() => {})
  }

  function handleOpenChange(next: boolean) {
    if (!next && busy) return
    if (!next) setupFlow.reset()
    onOpenChange(next)
  }

  function handleMountCancelled() {
    if (busy) return
    if (setupFlow.eligibleProviders.length > 0 && setupFlow.step !== 'retry-action') {
      setupFlow.cancelActiveMount()
      return
    }
    handleOpenChange(false)
  }

  if (native && setupFlow.redirecting && !setupFlow.confirming) {
    return <NativeSetupReturn flow={setupFlow} close={() => onOpenChange(false)} />
  }

  const page = { name: 'billing/payment/setup', title: dialogTitle, onBack: () => handleOpenChange(false) }
  if (native && !isInteractiveMountView && (setupFlow.confirming || optionsLoading || loadFailureText)) {
    const pending = setupFlow.confirming || optionsLoading
    return (
      <NativePanel
        {...page}
        loading={pending || optionsQuery.isFetching}
        groups={[settings.group(undefined,
          settings.info(pending ? m.common_loading() : loadFailureText),
          !pending && Boolean(optionsQuery.error) && settings.action('retry', m.billing_plans_retry(),
            handleRetryLoadOptions, { disabled: optionsQuery.isFetching }))]}
      />
    )
  }

  const picker = (
    <PaymentSetupProviderPicker
      nativePage={native ? {
        ...page,
        retryQuote: effectiveRetryOpenInvoice ? quoteKey : undefined,
        groups: [showPastDueOptIn && settings.group(undefined, amount
          ? settings.toggle(`retryInvoice:${quoteKey}`, m.billing_paymentMethods_pastDueOptInLabel({ amount: formattedPastDueAmount }),
              optInRetryPastDue, checked => setAuthorizedQuote(checked ? quoteKey : ''), { disabled: setupFlow.busy })
          : quote.loading
            ? settings.info(m.common_loading())
            : settings.action('retryQuote', m.billing_plans_retry(), quote.retry, { description: m.billing_pastDue_amountUnavailable() }))],
      } : undefined}
      providers={setupFlow.eligibleProviders}
      selectedProvider={setupFlow.selectedProvider}
      selectedProviderCode={setupFlow.selectedProviderCode}
      hintText={
        effectiveRetryOpenInvoice
          ? m.billing_pastDue_updateAndPayHint()
          : m.billing_paymentMethods_addDescription()
      }
      footerNotice={setupFlow.footerNoticeText}
      ctaLabel={setupFlow.primaryCtaLabel}
      error={setupFlow.setupError}
      errorRaw={setupFlow.setupErrorRaw}
      loading={setupFlow.busy}
      disabled={busy || (retryOpenInvoice && !amount) || (showPastDueOptIn && Boolean(authorizedQuote) && quote.loading)}
      showSingleCard
      submitVariant="dialog"
      onSelect={setupFlow.selectProvider}
      onSubmit={() => {
        void setupFlow.startSession()
      }}
    />
  )
  if (native && !isInteractiveMountView) return picker

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        size="md"
        showClose={!busy}
        mobilePresentation={native ? 'fullscreen' : undefined}
        className={cn('sm:max-w-[448px]', native && 'max-md:px-4 max-md:py-4')}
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
              onClick={handleMountCancelled}
            >
              <ArrowLeft size={16} strokeWidth={1.75} aria-hidden="true" />
            </IconButton>
          )}
          <DialogTitle className={cn('truncate', headerCentered && 'text-center')}>
            <span className="inline-flex items-center gap-1.5">
              {!isInteractiveMountView && setupFlow.eligibleProviders.length <= 1 && (
                <ShieldCheck size={16} className="text-ink-3" aria-hidden="true" />
              )}
              <span>{dialogTitle}</span>
            </span>
          </DialogTitle>
        </div>

        <DialogBody>
          {setupFlow.confirming ? (
            <div className="py-6">
              <InlineLoadingRow>{m.common_loading()}</InlineLoadingRow>
            </div>
          ) : isInteractiveMountView && setupFlow.activeDescriptor ? (
            <div className="space-y-4">
              {setupFlow.step === 'retry-action' && (
                <CalloutBanner
                  tone="warning"
                  description={m.billing_changePlan_actionRequiredHint()}
                />
              )}

              <PaymentCheckoutMount
                descriptor={setupFlow.activeDescriptor}
                submitting={mountSubmitting}
                onSubmittingChange={setMountSubmitting}
                returnPath={setupFlow.returnPath}
                savePaymentMethod={setupFlow.step === 'setup'}
                submitLabel={setupFlow.mountSubmitLabel}
                showCancel
                onSucceeded={() => {
                  void setupFlow.onMountSucceeded()
                }}
                onFailed={setupFlow.onMountFailed}
                onCancelled={handleMountCancelled}
              />
            </div>
          ) : optionsLoading ? (
            <div className="py-4">
              <InlineLoadingRow>{m.common_loading()}</InlineLoadingRow>
            </div>
          ) : loadFailureText ? (
            <div className="space-y-4">
              <CalloutBanner
                tone={optionsQuery.error ? 'danger' : 'warning'}
                description={loadFailureText}
                details={
                  hasApiErrorCorrelation(optionsQuery.error) ? (
                    <ErrorCorrelation error={optionsQuery.error} />
                  ) : undefined
                }
              />

              <div className="flex justify-end gap-2">
                <Button type="button" variant="ghost" onClick={() => handleOpenChange(false)}>
                  {m.common_cancel()}
                </Button>
                {Boolean(optionsQuery.error) && (
                  <Button
                    type="button"
                    variant="secondary"
                    loading={optionsQuery.isFetching}
                    onClick={handleRetryLoadOptions}
                  >
                    {m.billing_plans_retry()}
                  </Button>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {showPastDueOptIn && !amount && (quote.loading ? (
                <InlineLoadingRow>{m.common_loading()}</InlineLoadingRow>
              ) : (
                <CalloutBanner
                  tone="warning"
                  description={m.billing_pastDue_amountUnavailable()}
                  action={<Button variant="secondary" size="sm" onClick={quote.retry}>{m.billing_plans_retry()}</Button>}
                />
              ))}
              {showPastDueOptIn && amount && (
                <div className="rounded-inset border border-inset-border bg-inset p-3">
                  <Checkbox
                    checked={optInRetryPastDue}
                    disabled={setupFlow.busy}
                    onCheckedChange={(checked) => setAuthorizedQuote(checked ? quoteKey : '')}
                    label={m.billing_paymentMethods_pastDueOptInLabel({ amount: formattedPastDueAmount })}
                    data-past-due-opt-in-checkbox=""
                  />
                </div>
              )}

              {picker}
            </div>
          )}
        </DialogBody>
      </DialogContent>
    </Dialog>
  )
}
