import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import {
  BILLING_PAGE_PATH,
  buildBillingCheckoutReturnPath,
  buildPaymentMethodSetupBaseReturnPath,
  buildPaymentMethodSetupReturnPath,
  filterSubscriptionProviders,
  isHostedRedirectDescriptor,
  performHostedCheckoutRedirect,
  pickDefaultSubscriptionProvider,
  rememberSetupRetry,
  resolvePaymentDeclineMessage,
  resolveProviderDisplayName,
  resolveSetupConfirmation,
  schedulePostSettlementRefresh,
  shouldPreserveIdempotencyKeyOnError,
  takeSetupRetry,
  useConfirmPaymentMethodSetupMutation,
  useCreatePaymentMethodSetupSessionMutation,
  useCurrentTeamId,
  verifyCheckoutSettlement,
  type ClientCheckoutDescriptor,
  type PaymentInstrument,
  type PaymentOption,
  type SetupRetryTarget,
} from '@/data'
import { useLocale, useMessages } from '@/infra/i18n'
import { buildTargetToastOptions } from '@/shared/feedback/toast-error'
import { createMemohPayT, createPaymentDeclineT } from '../i18n-bridge'
import { randomBillingUUID, resolveBillingErrorMessage } from '../utils'

export interface PaymentMethodSetupSavedPayload {
  paymentMethod?: PaymentInstrument
  openInvoiceRetried?: boolean
}

export interface UsePaymentMethodSetupFlowOptions {
  readonly providers: readonly PaymentOption[]
  readonly setAsDefault?: boolean
  readonly retryOpenInvoice?: boolean
  readonly retryQuote?: string
  readonly dueAmountLabel?: string
  readonly onSaved?: (payload: PaymentMethodSetupSavedPayload) => void | Promise<void>
  readonly onBeforeHostedRedirect?: () => void
  readonly onErrorFallback?: () => void
  readonly pollTimeoutMs?: number
}

interface SetupSession {
  readonly teamId: string
  readonly mandateId: string
  readonly setAsDefault: boolean
  readonly retryOpenInvoice: boolean
  readonly dueAmountLabel: string
}

export type SetupFlowStep = 'idle' | 'setup' | 'confirming' | 'retry-action'

export function usePaymentMethodSetupFlow(options: UsePaymentMethodSetupFlowOptions) {
  const m = useMessages()
  const memohPayT = createMemohPayT(m)
  const { locale } = useLocale()
  const queryClient = useQueryClient()
  const { teamId: currentTeamId } = useCurrentTeamId()
  const createSetupMutation = useCreatePaymentMethodSetupSessionMutation()
  const confirmSetupMutation = useConfirmPaymentMethodSetupMutation()

  const [step, setStep] = useState<SetupFlowStep>('idle')
  const [creatingSession, setCreatingSession] = useState(false)
  const [redirecting, setRedirecting] = useState(false)
  const [setupError, setSetupError] = useState('')
  const [setupErrorRaw, setSetupErrorRaw] = useState<unknown>(null)
  const [session, setSession] = useState<SetupSession>()
  const [retryTarget, setRetryTarget] = useState<SetupRetryTarget>()
  const [activeDescriptor, setActiveDescriptor] = useState<ClientCheckoutDescriptor | null>(null)
  const [userProviderCode, setUserProviderCode] = useState('')

  const idempotencyKeyRef = useRef('')
  const flowGenRef = useRef(0)

  // Refreshes may clear the quoted amount while the provider is open. Keep the
  // submitted terms for this mandate. Confirmation still verifies the live invoice.
  const mandateId = session?.mandateId ?? ''
  const setAsDefault = session?.setAsDefault ?? options.setAsDefault ?? true
  const retryOpenInvoice = session?.retryOpenInvoice ?? options.retryOpenInvoice ?? false
  const dueAmountLabel = session?.dueAmountLabel ?? (options.dueAmountLabel ?? '').trim()

  useEffect(() => {
    idempotencyKeyRef.current = ''
  }, [setAsDefault, retryOpenInvoice])

  useEffect(() => {
    return () => {
      flowGenRef.current += 1
    }
  }, [])

  const eligibleProviders: PaymentOption[] = filterSubscriptionProviders(options.providers)

  const prodProviders = eligibleProviders.filter((opt) => opt.is_prod !== false)
  const defaultProvider: PaymentOption | null =
    pickDefaultSubscriptionProvider(prodProviders.length > 0 ? prodProviders : eligibleProviders)
    ?? null

  const selectedProvider: PaymentOption | null =
    (userProviderCode
      ? eligibleProviders.find((opt) => opt.provider_code === userProviderCode)
      : undefined) ?? defaultProvider

  const selectedProviderCode = selectedProvider?.provider_code ?? ''
  const confirming = step === 'confirming'
  const busy = creatingSession || redirecting

  function providerDisplayName(option: PaymentOption): string {
    return resolveProviderDisplayName(option, memohPayT)
  }

  const selectedProviderName = selectedProvider ? providerDisplayName(selectedProvider) : ''

  const footerNoticeText = !selectedProviderName
    ? retryOpenInvoice
      ? m.billing_pay_setupAndPayNeutralNotice()
      : m.billing_pay_setupNeutralNotice()
    : retryOpenInvoice
      ? m.billing_paymentMethods_providerSetupAndPayNotice({ provider: selectedProviderName })
      : m.billing_paymentMethods_providerSetupNotice({ provider: selectedProviderName })

  let primaryCtaLabel: string
  if (redirecting) {
    primaryCtaLabel = m.billing_checkout_redirecting()
  } else if (retryOpenInvoice && dueAmountLabel) {
    primaryCtaLabel = m.billing_pastDue_saveAndPayAmount({ amount: dueAmountLabel })
  } else if (eligibleProviders.length === 1 && retryOpenInvoice) {
    primaryCtaLabel = m.billing_pastDue_saveAndPay()
  } else if (!selectedProviderName) {
    primaryCtaLabel = retryOpenInvoice
      ? m.billing_pastDue_saveAndPay()
      : m.billing_pay_setupContinueCta()
  } else {
    primaryCtaLabel = retryOpenInvoice
      ? m.billing_paymentMethods_continueAndPayWithProvider({ provider: selectedProviderName })
      : m.billing_paymentMethods_continueWithProvider({ provider: selectedProviderName })
  }

  let mountSubmitLabel: string
  if (step === 'retry-action') {
    mountSubmitLabel = m.billing_checkout_payNow()
  } else if (retryOpenInvoice && dueAmountLabel) {
    mountSubmitLabel = m.billing_pastDue_saveAndPayAmount({ amount: dueAmountLabel })
  } else {
    mountSubmitLabel = retryOpenInvoice
      ? m.billing_pastDue_saveAndPay()
      : m.billing_paymentMethods_saveMethod()
  }

  let returnPath: string
  if (step === 'retry-action' && retryTarget) {
    returnPath = buildBillingCheckoutReturnPath({
      teamId: session?.teamId ?? currentTeamId,
      intentId: retryTarget.intentId,
      subscriptionInvoiceId: retryTarget.invoiceId,
      flow: 'past-due',
    })
  } else if (mandateId) {
    returnPath = buildPaymentMethodSetupReturnPath({
      teamId: session?.teamId ?? currentTeamId,
      mandateId,
      setAsDefault,
      flow: retryOpenInvoice ? 'past-due' : 'setup',
    })
  } else {
    returnPath = BILLING_PAGE_PATH
  }

  function endSession() {
    setSession(undefined)
    setStep('idle')
    setActiveDescriptor(null)
    setRedirecting(false)
    setRetryTarget(undefined)
  }

  function clearError() {
    setSetupError('')
    setSetupErrorRaw(null)
  }

  function selectProvider(option: PaymentOption) {
    if (!option.provider_code || busy) return
    if (userProviderCode !== option.provider_code) {
      setUserProviderCode(option.provider_code)
      clearError()
      idempotencyKeyRef.current = ''
    }
  }

  function ensureDefaultProviderSelected() {
    if (!userProviderCode && defaultProvider?.provider_code) {
      setUserProviderCode(defaultProvider.provider_code)
    }
  }

  async function startSession(providerCodeOverride?: string) {
    if (busy || session) return
    const resolvedCode =
      providerCodeOverride || selectedProviderCode || defaultProvider?.provider_code || ''
    if (!resolvedCode) {
      setSetupError(m.billing_paymentMethods_noAvailableProvider())
      setSetupErrorRaw(null)
      return
    }

    setCreatingSession(true)
    clearError()
    const gen = flowGenRef.current
    const teamId = currentTeamId
    let createdMandateId: string | undefined

    try {
      idempotencyKeyRef.current = idempotencyKeyRef.current || randomBillingUUID()
      const res = await createSetupMutation.mutateAsync({
        providerCode: resolvedCode,
        idempotencyKey: idempotencyKeyRef.current,
        setAsDefault,
        returnPath: buildPaymentMethodSetupBaseReturnPath({
          teamId,
          setAsDefault,
          flow: retryOpenInvoice ? 'past-due' : 'setup',
        }),
        teamId,
      })
      if (gen !== flowGenRef.current) return
      if (!res.mandate_id || !res.checkout) {
        throw new Error('INVALID_PAYMENT_METHOD_SETUP_SESSION')
      }

      rememberSetupRetry(teamId, res.mandate_id, retryOpenInvoice ? options.retryQuote : undefined)
      createdMandateId = res.mandate_id
      setSession({ teamId, mandateId: res.mandate_id, setAsDefault, retryOpenInvoice, dueAmountLabel })
      idempotencyKeyRef.current = ''
      if (isHostedRedirectDescriptor(res.checkout)) {
        setRedirecting(true)
        setCreatingSession(false)
        options.onBeforeHostedRedirect?.()
        await performHostedCheckoutRedirect(res.checkout, {
          locale,
          returnPath: buildPaymentMethodSetupReturnPath({
            teamId,
            mandateId: res.mandate_id,
            setAsDefault,
            flow: retryOpenInvoice ? 'past-due' : 'setup',
          }),
          savePaymentMethod: true,
          isCancelled: () => gen !== flowGenRef.current,
        })
        return
      }

      setActiveDescriptor(res.checkout)
      setStep('setup')
    } catch (err) {
      if (gen !== flowGenRef.current) return
      if (createdMandateId) takeSetupRetry(createdMandateId)
      if (!shouldPreserveIdempotencyKeyOnError(err)) {
        idempotencyKeyRef.current = ''
      }
      endSession()
      setSetupErrorRaw(err)
      setSetupError(resolveBillingErrorMessage(err, m.billing_pay_channelErrorFallback()))
      options.onErrorFallback?.()
    } finally {
      if (gen === flowGenRef.current) {
        setCreatingSession(false)
      }
    }
  }

  async function onMountSucceeded() {
    if (confirming || !session || session.teamId !== currentTeamId) return
    // Stop any outstanding SDK initialization before manually checking a hosted flow.
    if (redirecting) flowGenRef.current += 1
    const gen = flowGenRef.current
    const teamId = currentTeamId

    const isCurrent = () => gen === flowGenRef.current
    if (step === 'retry-action' && retryTarget) {
      setActiveDescriptor(null)
      setStep('confirming')
      const settlement = await verifyCheckoutSettlement({
        teamId,
        intentId: retryTarget.intentId,
        invoiceId: retryTarget.invoiceId,
        expectedSubscriptionId: retryTarget.subscriptionId,
        kind: 'renewal',
        positiveHint: !redirecting,
      }, { isCurrent, timeoutMs: options.pollTimeoutMs })
      if (!isCurrent()) return

      endSession()
      idempotencyKeyRef.current = ''
      if (settlement.kind === 'renewed') {
        toast.success(m.billing_pastDue_paidToast())
      } else if (settlement.kind === 'declined' || settlement.kind === 'cancelled') {
        setSetupErrorRaw(null)
        setSetupError(
          settlement.kind === 'declined'
            ? resolvePaymentDeclineMessage(settlement.intent.failure_code, createPaymentDeclineT())
            : m.billing_checkoutReturn_actionIncomplete(),
        )
        options.onErrorFallback?.()
        return
      } else {
        schedulePostSettlementRefresh(queryClient, teamId)
        toast.info(
          settlement.kind === 'processing'
            ? m.billing_checkoutReturn_stillProcessing()
            : m.billing_checkoutReturn_unverified(),
          buildTargetToastOptions('settings.billing.overview', m.relayRefusal_goToBilling()),
        )
      }
      await options.onSaved?.({ openInvoiceRetried: settlement.kind === 'renewed' })
      return
    }

    setStep('confirming')
    try {
      const res = await confirmSetupMutation.mutateAsync({
        mandateId,
        setAsDefault,
        retryOpenInvoice,
        fromRedirect: redirecting,
        teamId,
      })
      if (gen !== flowGenRef.current) return

      const outcome = await resolveSetupConfirmation(res, retryOpenInvoice, teamId, isCurrent)
      if (!isCurrent()) return
      if (outcome.kind === 'saved-retry-action' && res.verifiedRetry && res.retry_intent?.checkout) {
        setRetryTarget(res.verifiedRetry)
        if (isHostedRedirectDescriptor(res.retry_intent.checkout)) {
          setActiveDescriptor(null)
          setStep('retry-action')
          setRedirecting(true)
          await performHostedCheckoutRedirect(res.retry_intent.checkout, {
            locale,
            returnPath: buildBillingCheckoutReturnPath({
              teamId,
              intentId: res.verifiedRetry.intentId,
              subscriptionInvoiceId: res.verifiedRetry.invoiceId,
              flow: 'past-due',
            }),
            isCancelled: () => gen !== flowGenRef.current,
          })
          return
        }
        setActiveDescriptor(res.retry_intent.checkout)
        setRedirecting(false)
        setStep('retry-action')
        return
      }

      endSession()
      idempotencyKeyRef.current = ''

      if (outcome.kind === 'mandate-failed' || outcome.kind === 'mandate-incomplete') {
        setSetupErrorRaw(null)
        setSetupError(
          outcome.kind === 'mandate-failed'
            ? m.errors_PAYMENT_METHOD_SETUP_FAILED()
            : m.errors_PAYMENT_METHOD_SETUP_INCOMPLETE(),
        )
        options.onErrorFallback?.()
        return
      }

      if (outcome.kind === 'saved-retry-skipped' || outcome.kind === 'saved-retry-unverified') {
        toast.info(
          outcome.kind === 'saved-retry-skipped'
            ? m.billing_paymentMethods_savedButRetrySkipped()
            : m.billing_checkoutReturn_unverified(),
          buildTargetToastOptions('settings.billing.overview', m.relayRefusal_goToBilling()),
        )
        await options.onSaved?.({ paymentMethod: res.payment_method ?? undefined, openInvoiceRetried: false })
        return
      }

      if (outcome.kind === 'saved-retry-failed') {
        toast.error(
          m.billing_paymentMethods_savedButRetryFailed({
            reason: resolvePaymentDeclineMessage(outcome.failureCode, createPaymentDeclineT()),
          }),
        )
        await options.onSaved?.({
          paymentMethod: res.payment_method ?? undefined,
          openInvoiceRetried: false,
        })
        return
      }

      if (outcome.kind === 'saved-retry-action') {
        toast.info(m.billing_changePlan_actionRequiredHint())
        await options.onSaved?.({
          paymentMethod: res.payment_method ?? undefined,
          openInvoiceRetried: false,
        })
        return
      }

      if (outcome.kind === 'saved-retry-processing') {
        toast.info(
          m.billing_checkoutReturn_stillProcessing(),
          buildTargetToastOptions('settings.billing.overview', m.relayRefusal_goToBilling()),
        )
        await options.onSaved?.({
          paymentMethod: res.payment_method ?? undefined,
          openInvoiceRetried: false,
        })
        return
      }

      toast.success(
        outcome.kind === 'saved-and-paid'
          ? m.billing_pastDue_paidToast()
          : m.billing_paymentMethods_savedToast(),
      )
      await options.onSaved?.({
        paymentMethod: res.payment_method ?? undefined,
        openInvoiceRetried: outcome.kind === 'saved-and-paid',
      })
    } catch (err) {
      if (gen !== flowGenRef.current) return
      endSession()
      setSetupErrorRaw(err)
      setSetupError(resolveBillingErrorMessage(err, m.billing_pay_channelErrorFallback()))
      options.onErrorFallback?.()
    }
  }

  function onMountFailed() {
    idempotencyKeyRef.current = ''
    setRedirecting(false)
  }

  function cancelActiveMount() {
    flowGenRef.current += 1
    if (mandateId) takeSetupRetry(mandateId)
    idempotencyKeyRef.current = ''
    setCreatingSession(false)
    endSession()
  }

  function reset() {
    cancelActiveMount()
    clearError()
    setUserProviderCode('')
  }

  return {
    step,
    retryOpenInvoice,
    creatingSession,
    redirecting,
    confirming,
    busy,
    setupError,
    setupErrorRaw,
    activeDescriptor,
    eligibleProviders,
    defaultProvider,
    selectedProvider,
    selectedProviderCode,
    footerNoticeText,
    primaryCtaLabel,
    mountSubmitLabel,
    returnPath,
    providerDisplayName,
    clearError,
    selectProvider,
    ensureDefaultProviderSelected,
    startSession,
    onMountSucceeded,
    onMountFailed,
    cancelActiveMount,
    reset,
  }
}
