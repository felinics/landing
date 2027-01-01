import { Button, FieldStack, NumberField, cn } from '@memohai/ui'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import {
  amountWithinProviderRange,
  buildBillingCheckoutReturnPath,
  centsOf,
  currencyMinorUnitDigits,
  formatMoney,
  getCurrentTeamId,
  isHostedRedirectDescriptor,
  isPlatformApiErrorReason,
  isUsablePaymentInstrument,
  majorToMinorUnits,
  minorToMajorAmount,
  pollPaymentIntentSettled,
  resolvePaymentDeclineMessage,
  schedulePostSettlementRefresh,
  useCurrentTeamId,
  usePaymentMethodsQuery,
  usePaymentOptionsQuery,
  useTopupAttempt,
  useWalletTopupMutation,
  verifyTopupCredit,
  type MemohPaySelection,
  type MemohPayStateBanner,
  type PaymentIntent,
  type PaymentOption,
  type WalletTopup,
} from '@/data'
import { type Messages, useMessages } from '@/infra/i18n'
import { settings } from '@/shared/settings/native-panel'
import { createPaymentDeclineT } from '../i18n-bridge'
import { MemohPaySheet } from '../payment'
import { randomBillingUUID, resolveBillingErrorMessage, shouldPreservePaymentAttempt } from '../utils'

export interface TopUpDialogProps {
  readonly nativeBack?: () => void
  /** ISO 4217 code of the wallet being topped up; drives the amount format. */
  readonly currency?: string
}

function formatPresetLabel(major: number, currency: string, digits: number): string {
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency,
      currencyDisplay: 'narrowSymbol',
      minimumFractionDigits: Number.isInteger(major) ? 0 : digits,
      maximumFractionDigits: digits,
    }).format(major)
  } catch {
    return `${currency} ${major}`
  }
}

// A native decimal keyboard can leave a trailing separator while typing.
// Preserve the draft and reject excess precision instead of rounding a payment.
function parseTopupInput(text: string, digits: number): number | null {
  if (!text) return 0
  const match = /^(\d+)(?:\.(\d*))?$/.exec(text)
  if (!match || (match[2] !== undefined && !digits)) return null
  const fraction = match[2] ?? ''
  if (fraction.length > digits) return null
  const minor = Number(match[1] + fraction.padEnd(digits, '0'))
  return Number.isSafeInteger(minor) ? minor : null
}

function resolveTopupIntentFailureMessage(intent: PaymentIntent, m: Messages): string {
  if (intent.status === 'PAYMENT_INTENT_STATUS_CANCELLED') {
    return m.billing_topUp_return_cancelled()
  }
  return intent.failure_code?.trim()
    ? resolvePaymentDeclineMessage(intent.failure_code, createPaymentDeclineT(m))
    : m.billing_topUp_return_failed()
}

export function TopUpDialog({ nativeBack, currency }: TopUpDialogProps) {
  const m = useMessages()
  const queryClient = useQueryClient()
  const { teamId } = useCurrentTeamId()
  const createTopupMutation = useWalletTopupMutation()

  const [open, setDialogOpen] = useState(Boolean(nativeBack))
  function setOpen(next: boolean) {
    setDialogOpen(next)
    if (!next) nativeBack?.()
  }
  const [amount, setAmount] = useState<number | string>(0)
  const [activeSelection, setActiveSelection] = useState<MemohPaySelection | null>(null)
  const [activeTopup, setActiveTopup] = useState<WalletTopup | null>(null)
  const activeCheckout = activeTopup?.checkout ?? null
  const [submitError, setSubmitError] = useState('')
  const [submitErrorRaw, setSubmitErrorRaw] = useState<unknown>(null)
  const [submitting, setSubmitting] = useState(false)
  const [confirming, setConfirming] = useState(false)

  const lastSelectionKeyRef = useRef('')
  const dialogGenRef = useRef(0)

  useEffect(() => {
    return () => {
      dialogGenRef.current += 1
    }
  }, [teamId])

  const isRedirectingCheckout = isHostedRedirectDescriptor(activeCheckout)
  const effectiveActionHint =
    activeTopup?.status === 'REQUIRES_ACTION' ? m.billing_changePlan_actionRequiredHint() : ''

  const topupReturnPath = buildBillingCheckoutReturnPath({
    teamId,
    intentId: activeTopup?.intent_id,
    flow: 'topup',
  })

  const effectiveCurrency = currency || 'USD'
  const currencyDigits = currencyMinorUnitDigits(effectiveCurrency)
  const stepAmount = currencyDigits === 0 ? 100 : 1
  const minor = typeof amount === 'string'
    ? parseTopupInput(amount, currencyDigits)
    : majorToMinorUnits(amount, effectiveCurrency)
  const amountCents = minor ?? 0

  const attempt = useTopupAttempt(effectiveCurrency, amountCents, activeSelection?.key)
  const optionsQuery = usePaymentOptionsQuery(amountCents, { enabled: open })
  const paymentMethodsQuery = usePaymentMethodsQuery({ enabled: open })

  const optionsLoading = optionsQuery.isPending && !optionsQuery.data && !optionsQuery.error
  const optionsErrorMessage = resolveBillingErrorMessage(
    optionsQuery.error,
    m.billing_topUp_optionsFailed(),
    m,
  )
  const providers: PaymentOption[] = optionsQuery.data?.providers ?? []
  const selfServeOpen = optionsQuery.data?.self_serve_billing_open ?? false
  const usableSavedCount = (paymentMethodsQuery.data ?? []).filter((pm) =>
    isUsablePaymentInstrument(pm, providers),
  ).length

  let stateBanner: MemohPayStateBanner | null = null
  if (optionsQuery.error) {
    stateBanner = {
      tone: 'destructive',
      title: m.billing_topUp_optionsFailed(),
      description: optionsErrorMessage,
      error: optionsQuery.error,
    }
  } else if (
    optionsQuery.data
    && (!selfServeOpen || (providers.length === 0 && usableSavedCount === 0))
  ) {
    stateBanner = {
      tone: 'warning',
      title: m.billing_topUp_closedTitle(),
      description: m.billing_topUp_closedHint(),
    }
  }

  const governingOption: PaymentOption | undefined = (() => {
    const sel = activeSelection
    if (sel && sel.kind !== 'instrument') {
      return sel.provider
    }
    if (sel?.kind === 'instrument') {
      const byCode = sel.instrument.provider_code
        ? providers.find((opt) => opt.provider_code === sel.instrument.provider_code)
        : undefined
      const byType =
        !byCode && sel.instrument.provider_type
          ? providers.find(
              (opt) =>
                (opt.provider_type ?? '').toLowerCase()
                === (sel.instrument.provider_type ?? '').toLowerCase(),
            )
          : undefined
      return byCode ?? byType ?? providers.find((opt) => opt.is_default_topup) ?? providers[0]
    }
    return providers[0]
  })()

  function clearSubmitError() {
    setSubmitError('')
    setSubmitErrorRaw(null)
  }

  function resetDialogState() {
    dialogGenRef.current += 1
    lastSelectionKeyRef.current = ''
    setAmount(0)
    setActiveSelection(null)
    setActiveTopup(null)
    setConfirming(false)
    clearSubmitError()
    setSubmitting(false)
  }

  function handleOpenChange(next: boolean) {
    if (!next && (submitting || confirming || isRedirectingCheckout)) return
    setOpen(next)
    if (!next) {
      resetDialogState()
    } else {
      dialogGenRef.current += 1
    }
  }

  function handleAmountChange(next: number | string | null) {
    if (amount === (next ?? 0)) return
    setAmount(next ?? 0)
    clearSubmitError()
  }

  function handleSelectionChange(selection: MemohPaySelection | null) {
    setActiveSelection(selection)
    const key = selection?.key ?? ''
    if (key !== lastSelectionKeyRef.current) {
      lastSelectionKeyRef.current = key
      clearSubmitError()
    }
  }

  const formatOptions: Intl.NumberFormatOptions = {
    style: 'currency',
    currency: effectiveCurrency,
    currencyDisplay: 'narrowSymbol',
    minimumFractionDigits: currencyDigits,
    maximumFractionDigits: currencyDigits,
  }

  const formattedAmount = formatMoney(amountCents, effectiveCurrency)

  const minCents = Math.max(centsOf(governingOption?.min_amount_cents), 1)
  const maxCents = centsOf(governingOption?.max_amount_cents)
  const minAmount = minorToMajorAmount(minCents, effectiveCurrency)
  const maxAmount = maxCents > 0 ? minorToMajorAmount(maxCents, effectiveCurrency) : undefined

  const baseMajors = currencyDigits === 0 ? [500, 1000, 2000, 5000] : [5, 10, 20, 50]
  const candidates = baseMajors
    .map((major) => ({
      major,
      cents: majorToMinorUnits(major, effectiveCurrency),
    }))
    .filter((item) => item.cents >= minCents && (maxCents <= 0 || item.cents <= maxCents))

  const resolvedPresets =
    candidates.length > 0
      ? candidates
      : [1, 2, 5, 10]
          .map((mult) => ({
            major: minorToMajorAmount(minCents * mult, effectiveCurrency),
            cents: minCents * mult,
          }))
          .filter((item) => maxCents <= 0 || item.cents <= maxCents)

  const presetAmounts = resolvedPresets.slice(0, 4).map((item) => ({
    ...item,
    label: formatPresetLabel(item.major, effectiveCurrency, currencyDigits),
  }))

  const isAmountWithinBounds =
    amountCents > 0
    && (!governingOption
      ? amountCents >= 1
      : amountWithinProviderRange(governingOption, amountCents))

  const isAmountOutOfRange =
    Boolean(governingOption)
    && amountCents > 0
    && !amountWithinProviderRange(governingOption, amountCents)

  const amountHelp = (() => {
    if (minor === null) return m.billing_topUp_invalidAmount({ currency: effectiveCurrency })
    if (!governingOption) return ''
    const min = formatMoney(minCents, effectiveCurrency)
    const range =
      maxCents > 0
        ? m.billing_topUp_amountRange({ min, max: formatMoney(maxCents, effectiveCurrency) })
        : m.billing_topUp_amountMin({ min })
    if (isAmountOutOfRange) {
      return m.billing_topUp_amountOutOfRange({ range })
    }
    return range
  })()

  const canSubmit = Boolean(
    selfServeOpen
      && !optionsQuery.isPlaceholderData
      && activeSelection
      && (activeSelection.kind === 'instrument' || activeSelection.provider.available !== false)
      && isAmountWithinBounds,
  )

  function isCurrent(gen: number) {
    return gen === dialogGenRef.current && teamId === getCurrentTeamId()
  }

  async function confirmCredit(invoiceId: string | undefined, gen: number) {
    const credited = await verifyTopupCredit(teamId, invoiceId ?? '', {
      isCurrent: () => isCurrent(gen),
    })
    if (!isCurrent(gen)) return false
    schedulePostSettlementRefresh(queryClient, teamId)
    if (credited) toast.success(m.billing_topUp_return_credited())
    else toast.info(m.billing_topUp_return_pendingCredit())
    resetDialogState()
    setOpen(false)
    return true
  }

  function leaveHostedCheckout() {
    schedulePostSettlementRefresh(queryClient, teamId)
    resetDialogState()
    setOpen(false)
  }

  async function verifyTopup() {
    const gen = dialogGenRef.current
    // Provider SDK IDs and our internal payment intent IDs are different.
    // Verify only the intent and invoice the platform returned for this top-up.
    const intentId = activeTopup?.intent_id?.trim()
    setConfirming(true)
    const intent = intentId
      ? await pollPaymentIntentSettled({
          intentId,
          teamId,
          isCancelled: () => !isCurrent(gen),
        })
      : null
    if (!isCurrent(gen)) return

    if (intent && intent.intent_id === intentId && intent.team_id === teamId
      && intent.invoice_id && intent.invoice_id === activeTopup?.invoice_id) {
      if (intent.status === 'PAYMENT_INTENT_STATUS_SUCCEEDED') {
        await confirmCredit(intent.invoice_id, gen)
        return
      }
      if (intent.status === 'PAYMENT_INTENT_STATUS_FAILED'
        || intent.status === 'PAYMENT_INTENT_STATUS_CANCELLED') {
        setConfirming(false)
        setActiveTopup(null)
        setSubmitErrorRaw(null)
        setSubmitError(resolveTopupIntentFailureMessage(intent, m))
        return
      }
    }

    schedulePostSettlementRefresh(queryClient, teamId)
    toast.info(m.billing_topUp_return_stillProcessing())
    resetDialogState()
    setOpen(false)
  }

  function handleCheckoutFailed(error: Error) {
    if (isRedirectingCheckout) {
      setActiveTopup(null)
      setSubmitErrorRaw(error)
      setSubmitError(resolveBillingErrorMessage(error, m.billing_pay_channelErrorFallback()))
    }
  }

  function handleCheckoutCancelled() {
    setActiveTopup(null)
  }

  async function handleSubmit(selection: MemohPaySelection | null) {
    if (!canSubmit || !selection || submitting || confirming || teamId !== getCurrentTeamId()) return
    if (selection.key !== activeSelection?.key) return
    let idempotencyKey: string | undefined
    setSubmitting(true)
    clearSubmitError()
    const gen = dialogGenRef.current

    try {
      const paymentInstrumentId =
        selection.kind === 'instrument' ? selection.instrument.payment_instrument_id : undefined
      const providerCode =
        selection.kind !== 'instrument' ? selection.provider.provider_code : undefined

      const result = await createTopupMutation.mutateAsync({
        amountCents,
        paymentInstrumentId,
        providerCode,
        beginAttempt: () => {
          if (!isCurrent(gen)) return
          idempotencyKey = attempt.begin(randomBillingUUID)
          return idempotencyKey
        },
        teamId,
      })
      if (!isCurrent(gen) || !idempotencyKey) return

      if (result.status === 'SUCCEEDED') {
        if (await confirmCredit(result.invoice_id, gen)) attempt.finish(idempotencyKey)
        return
      }

      if (result.checkout) {
        attempt.finish(idempotencyKey)
        setActiveTopup(result)
        return
      }

      throw new Error('TOPUP_WITHOUT_PAYMENT_HANDOFF')
    } catch (error) {
      if (!isCurrent(gen)) return
      // A refused recheck cannot tell us whether an earlier charge succeeded.
      if (idempotencyKey && !shouldPreservePaymentAttempt(error)
        && (!attempt.pending || isPlatformApiErrorReason(error, 'PAYMENT_DECLINED'))) {
        attempt.finish(idempotencyKey)
      }
      setSubmitErrorRaw(error)
      setSubmitError(resolveBillingErrorMessage(error, m.billing_pay_channelErrorFallback()))
    } finally {
      if (isCurrent(gen)) setSubmitting(false)
    }
  }

  return (
    <>
      {!nativeBack && (
        <Button type="button" variant="secondary" size="sm" onClick={() => handleOpenChange(true)}>
          {m.billing_topUp_trigger()}
        </Button>
      )}

      <MemohPaySheet
        open={open}
        onOpenChange={handleOpenChange}
        mode="one-time"
        testIdPrefix="topup"
        summaryTitle={m.billing_topUp_title()}
        formattedTotal={formattedAmount}
        footerNotice={attempt.pending && !submitting && !confirming ? m.billing_topUp_retryPrevious() : ''}
        amountMinor={amountCents}
        methods={paymentMethodsQuery}
        providers={providers}
        stateLoading={optionsLoading}
        stateBanner={stateBanner}
        submitError={submitError}
        submitErrorRaw={submitErrorRaw}
        submitting={submitting}
        confirming={confirming}
        canSubmit={canSubmit}
        activeCheckout={activeCheckout}
        reviewedQuote={effectiveCurrency}
        hostedReturn={{ check: verifyTopup, close: leaveHostedCheckout }}
        actionHint={effectiveActionHint}
        returnPath={topupReturnPath}
        onSelectionChange={handleSelectionChange}
        onSubmit={(sel) => {
          void handleSubmit(sel)
        }}
        onCheckoutSucceeded={verifyTopup}
        onCheckoutFailed={handleCheckoutFailed}
        onCheckoutCancelled={handleCheckoutCancelled}
        nativeAmount={busy => settings.group(undefined,
          presetAmounts.length > 0 && settings.choice('preset', m.billing_topUp_title(), String(amountCents),
            presetAmounts.map(item => ({ value: String(item.cents), label: item.label })),
            value => handleAmountChange(minorToMajorAmount(value, effectiveCurrency)), { tabs: true, disabled: busy }),
          settings.field('amount', m.billing_topUp_customAmountLabel(), amount === 0 ? '' : String(amount),
            handleAmountChange, { format: currencyDigits === 0 ? 'integer' : 'number', disabled: busy, description: amountHelp }),
        )}
        amountInputSlot={busy => (
          <div className="space-y-2.5">
            {presetAmounts.length > 0 && (
              <div className="grid grid-cols-4 gap-2" data-topup-presets="">
                {presetAmounts.map((preset) => {
                  const selected = amountCents === preset.cents
                  return (
                    <Button
                      key={preset.cents}
                      type="button"
                      variant="secondary"
                      size="sm"
                      shape="rounded"
                      className={cn(
                        'tabular-nums',
                        selected && 'border-accent bg-selected text-ink',
                      )}
                      data-preset-amount={preset.major}
                      data-ui-selected={selected ? '' : undefined}
                      disabled={busy}
                      onClick={() => handleAmountChange(preset.major)}
                    >
                      {preset.label}
                    </Button>
                  )
                })}
              </div>
            )}

            <FieldStack
              help={isAmountOutOfRange ? undefined : amountHelp || undefined}
              error={isAmountOutOfRange && amountHelp ? amountHelp : undefined}
            >
              <NumberField
                value={typeof amount === 'number' ? amount : minorToMajorAmount(amountCents, effectiveCurrency)}
                onValueChange={handleAmountChange}
                min={minAmount}
                max={maxAmount}
                step={stepAmount}
                snapOnStep={false}
                format={formatOptions}
                invalid={isAmountOutOfRange}
                disabled={busy}
                aria-label={m.billing_topUp_customAmountLabel()}
              />
            </FieldStack>
          </div>
        )}
      />
    </>
  )
}
