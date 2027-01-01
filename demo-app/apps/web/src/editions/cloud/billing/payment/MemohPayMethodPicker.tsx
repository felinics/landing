import { Badge, CalloutBanner, Spinner } from '@memohai/ui'
import { Check, ChevronRight, Plus } from 'lucide-react'
import {
  formatInstrumentShortExpiry,
  formatInstrumentTitle,
  hasApiErrorCorrelation,
  resolveInstrumentBrandKey,
  resolveInstrumentOriginSuffix,
  resolveInstrumentUnavailableReason,
  resolveProviderDisplayName,
  resolveProviderOptionSubtitle,
  resolveUnavailableOptionText,
  type MemohPayMode,
  type MemohPaySelection,
  type PaymentInstrument,
  type PaymentOption,
} from '@/data'
import { type Messages, useMessages } from '@/infra/i18n'
import { ErrorCorrelation } from '@/shared/errors'
import { NativePanel, settings } from '@/shared/settings/native-panel'
import { createMemohPayT } from '../i18n-bridge'
import { PaymentBrandBadge } from './PaymentBrandBadge'

export interface MemohPayMethodPickerProps {
  readonly nativeBack?: () => void
  readonly mode: MemohPayMode
  readonly hasResolvedAmount?: boolean
  readonly amountMinor?: number
  readonly selection: MemohPaySelection | null
  readonly allInstruments?: readonly PaymentInstrument[]
  readonly allProviders?: readonly PaymentOption[]
  readonly usableInstruments: readonly PaymentInstrument[]
  readonly disabledInstruments: readonly PaymentInstrument[]
  readonly channelProviders: readonly PaymentOption[]
  readonly allowAddMethod?: boolean
  readonly setupRetryOpenInvoice?: boolean
  readonly hasMultipleSetupProviders?: boolean
  readonly creatingSetupSession?: boolean
  readonly busy?: boolean
  readonly setupError?: string
  readonly setupErrorRaw?: unknown
  readonly onPickInstrument: (instrument: PaymentInstrument) => void
  readonly onPickProvider: (option: PaymentOption) => void
  readonly onAddMethod: () => void
}

function disabledInstrumentBadgeText(method: PaymentInstrument, m: Messages): string {
  switch (resolveInstrumentUnavailableReason(method)) {
    case 'provider-disabled':
      return m.billing_pay_providerDisabledBadge()
    case 'expired':
      return m.billing_pay_unavailableExpired()
    case 'revoked':
      return m.billing_pay_unavailableRevoked()
    default:
      return m.billing_pay_unavailableInactive()
  }
}

export function MemohPayMethodPicker({
  nativeBack,
  mode,
  hasResolvedAmount = true,
  amountMinor = 0,
  selection,
  allInstruments = [],
  allProviders = [],
  usableInstruments,
  disabledInstruments,
  channelProviders,
  allowAddMethod = false,
  setupRetryOpenInvoice = false,
  hasMultipleSetupProviders = false,
  creatingSetupSession = false,
  busy = false,
  setupError = '',
  setupErrorRaw,
  onPickInstrument,
  onPickProvider,
  onAddMethod,
}: MemohPayMethodPickerProps) {
  const m = useMessages()
  const memohPayT = createMemohPayT(m)
  const hasSavedMethodsGroup = usableInstruments.length > 0 || disabledInstruments.length > 0
  const hasChannelMethodsGroup = channelProviders.length > 0 || allowAddMethod

  const instrumentsPool =
    allInstruments.length > 0 ? allInstruments : [...usableInstruments, ...disabledInstruments]
  const providersPool = allProviders.length > 0 ? allProviders : channelProviders

  function originSuffixOf(method: PaymentInstrument): string {
    return resolveInstrumentOriginSuffix(method, instrumentsPool, providersPool, memohPayT)
  }

  function usableInstrumentSubtitle(method: PaymentInstrument): string {
    const exp = formatInstrumentShortExpiry(method)
    const expText = exp ? m.billing_pay_cardExpiryShort({ expiry: exp }) : ''
    const origin = originSuffixOf(method)
    return [expText, origin].filter(Boolean).join(', ')
  }

  function disabledInstrumentDetailText(method: PaymentInstrument): string {
    let reasonText: string
    switch (resolveInstrumentUnavailableReason(method)) {
      case 'provider-disabled':
        reasonText = m.billing_pay_unavailableProviderDisabled()
        break
      case 'expired': {
        const exp = formatInstrumentShortExpiry(method)
        reasonText = exp
          ? `${m.billing_pay_unavailableExpired()} (${exp})`
          : m.billing_pay_unavailableExpired()
        break
      }
      case 'revoked':
        reasonText = m.billing_pay_unavailableRevoked()
        break
      default:
        reasonText = m.billing_pay_unavailableInactive()
        break
    }
    const origin = originSuffixOf(method)
    return [reasonText, origin].filter(Boolean).join(', ')
  }

  if (nativeBack) {
    return (
      <NativePanel
        name="billing/checkout/methods"
        title={m.billing_pay_chooseMethodTitle()}
        onBack={nativeBack}
        loading={creatingSetupSession}
        groups={[
          hasSavedMethodsGroup && settings.group(m.billing_pay_savedMethodsHeading(),
            ...usableInstruments.map(card => settings.action(`card:${card.payment_instrument_id}`,
              formatInstrumentTitle(card, m.billing_paymentMethods_cardFallback()), () => onPickInstrument(card), {
                selected: selection?.kind === 'instrument'
                  && selection.instrument.payment_instrument_id === card.payment_instrument_id,
                disabled: busy,
                description: usableInstrumentSubtitle(card),
                value: card.is_team_default ? m.billing_paymentMethods_defaultBadge() : undefined,
              })),
            ...disabledInstruments.map(card => settings.info(
              formatInstrumentTitle(card, m.billing_paymentMethods_cardFallback()), disabledInstrumentDetailText(card),
              { value: disabledInstrumentBadgeText(card, m) }))),
          hasChannelMethodsGroup && settings.group(hasSavedMethodsGroup ? m.billing_pay_useNewMethodHeading() : undefined,
            ...channelProviders.map(option => settings.action(`provider:${option.provider_code}`,
              resolveProviderDisplayName(option, memohPayT), () => onPickProvider(option), {
                selected: selection?.kind === 'provider' && selection.provider.provider_code === option.provider_code,
                disabled: busy || option.available === false,
                value: option.is_prod === false ? m.billing_topUp_sandbox() : undefined,
                description: option.available === false
                  ? resolveUnavailableOptionText(option, memohPayT)
                  : resolveProviderOptionSubtitle(option, { mode, hasResolvedAmount, amountMinor }, memohPayT),
              })),
            allowAddMethod && settings.action('add', m.billing_pay_addNewMethodAction(), onAddMethod, {
              disabled: busy || creatingSetupSession,
              description: setupRetryOpenInvoice
                ? m.billing_pastDue_updateAndPayHint()
                : m.billing_paymentMethods_addDescription(),
            })),
          Boolean(setupError) && settings.group(undefined, settings.info(setupError)),
        ]}
      />
    )
  }

  return (
    <div
      className="space-y-4"
      role="radiogroup"
      aria-label={m.billing_pay_chooseMethodTitle()}
      data-selected-method={selection?.key || ''}
      data-pay-methods-list=""
    >
      {hasSavedMethodsGroup && (
        <div className="space-y-1" data-saved-methods-list="">
          <p className="px-1 text-[12px] font-medium text-ink-3">
            {m.billing_pay_savedMethodsHeading()}
          </p>

          {usableInstruments.map((instrument) => {
            const isSelected =
              selection?.kind === 'instrument'
              && selection.instrument.payment_instrument_id === instrument.payment_instrument_id
            const subtitle = usableInstrumentSubtitle(instrument)
            return (
              <button
                key={instrument.payment_instrument_id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                data-saved-payment-method={instrument.payment_instrument_id}
                data-usable-instrument=""
                disabled={busy}
                onClick={() => onPickInstrument(instrument)}
                className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left outline-none hover:bg-hover-soft focus-visible:bg-hover-soft disabled:pointer-events-none disabled:opacity-45"
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <PaymentBrandBadge kind="card" brand={resolveInstrumentBrandKey(instrument)} />
                  <span className="min-w-0">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-[13.5px] font-medium text-ink">
                        {formatInstrumentTitle(instrument, m.billing_paymentMethods_cardFallback())}
                      </span>
                      {instrument.is_team_default && (
                        <Badge variant="neutral" size="xs">
                          {m.billing_paymentMethods_defaultBadge()}
                        </Badge>
                      )}
                    </span>
                    {subtitle && (
                      <span className="block truncate text-[12px] font-normal text-ink-3 tabular-nums">
                        {subtitle}
                      </span>
                    )}
                  </span>
                </span>
                {isSelected && <Check size={16} className="shrink-0 text-ink" aria-hidden="true" />}
              </button>
            )
          })}

          {disabledInstruments.map((instrument) => (
            <button
              key={instrument.payment_instrument_id}
              type="button"
              role="radio"
              aria-checked="false"
              disabled
              className="flex w-full cursor-not-allowed items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left opacity-40"
              data-saved-payment-method={instrument.payment_instrument_id}
              data-disabled-reason={resolveInstrumentUnavailableReason(instrument)}
              data-disabled-instrument=""
            >
              <span className="flex min-w-0 items-center gap-2.5">
                <PaymentBrandBadge kind="card" brand={resolveInstrumentBrandKey(instrument)} />
                <span className="min-w-0">
                  <span className="block truncate text-[13.5px] font-medium text-ink">
                    {formatInstrumentTitle(instrument, m.billing_paymentMethods_cardFallback())}
                  </span>
                  <span className="block truncate text-[12px] font-normal text-ink-3">
                    {disabledInstrumentDetailText(instrument)}
                  </span>
                </span>
              </span>
              <Badge variant="neutral" size="xs">
                {disabledInstrumentBadgeText(instrument, m)}
              </Badge>
            </button>
          ))}
        </div>
      )}

      {hasChannelMethodsGroup && (
        <div className="space-y-1" data-channel-methods-list="">
          {hasSavedMethodsGroup && (
            <p className="px-1 text-[12px] font-medium text-ink-3">
              {m.billing_pay_useNewMethodHeading()}
            </p>
          )}

          {channelProviders.map((option) => {
            if (option.available === false) {
              return (
                <button
                  key={option.provider_code}
                  type="button"
                  role="radio"
                  aria-checked="false"
                  disabled
                  className="flex w-full cursor-not-allowed items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left opacity-40"
                  data-channel-provider={option.provider_code}
                  data-provider={option.provider_code}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <PaymentBrandBadge kind="provider" brand={option.provider_type} />
                    <span className="min-w-0">
                      <span className="flex items-center gap-2">
                        <span className="truncate text-[13.5px] font-medium text-ink">
                          {resolveProviderDisplayName(option, memohPayT)}
                        </span>
                        {option.is_prod === false && (
                          <Badge variant="neutral" size="xs">
                            {m.billing_topUp_sandbox()}
                          </Badge>
                        )}
                      </span>
                      <span className="block truncate text-[12px] font-normal text-ink-3">
                        {resolveUnavailableOptionText(option, memohPayT)}
                      </span>
                    </span>
                  </span>
                </button>
              )
            }

            const isSelected =
              selection?.kind === 'provider'
              && selection.provider.provider_code === option.provider_code

            return (
              <button
                key={option.provider_code}
                type="button"
                role="radio"
                aria-checked={isSelected}
                data-channel-provider={option.provider_code}
                data-provider={option.provider_code}
                disabled={busy}
                onClick={() => onPickProvider(option)}
                className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left outline-none hover:bg-hover-soft focus-visible:bg-hover-soft disabled:pointer-events-none disabled:opacity-45"
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <PaymentBrandBadge kind="provider" brand={option.provider_type} />
                  <span className="min-w-0">
                    <span className="flex items-center gap-2">
                      <span className="truncate text-[13.5px] font-medium text-ink">
                        {resolveProviderDisplayName(option, memohPayT)}
                      </span>
                      {option.is_prod === false && (
                        <Badge variant="neutral" size="xs">
                          {m.billing_topUp_sandbox()}
                        </Badge>
                      )}
                    </span>
                    <span className="block truncate text-[12px] font-normal text-ink-3">
                      {resolveProviderOptionSubtitle(
                        option,
                        { mode, hasResolvedAmount, amountMinor },
                        memohPayT,
                      )}
                    </span>
                  </span>
                </span>
                {isSelected && <Check size={16} className="shrink-0 text-ink" aria-hidden="true" />}
              </button>
            )
          })}

          {allowAddMethod && (
            <button
              type="button"
              disabled={busy || creatingSetupSession}
              data-add-payment-method=""
              onClick={onAddMethod}
              className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left outline-none hover:bg-hover-soft focus-visible:bg-hover-soft disabled:pointer-events-none disabled:opacity-45"
            >
              <span className="flex min-w-0 items-center gap-2.5">
                <span className="inline-flex h-7 w-10 shrink-0 items-center justify-center rounded-md border border-line bg-surface text-ink-3">
                  {creatingSetupSession ? (
                    <Spinner size="xs" />
                  ) : (
                    <Plus size={16} aria-hidden="true" />
                  )}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-[13.5px] font-medium text-ink">
                    {m.billing_pay_addNewMethodAction()}
                  </span>
                  <span className="block truncate text-[12px] font-normal text-ink-3">
                    {setupRetryOpenInvoice
                      ? m.billing_pastDue_updateAndPayHint()
                      : m.billing_paymentMethods_addDescription()}
                  </span>
                </span>
              </span>
              {hasMultipleSetupProviders && (
                <ChevronRight size={16} className="shrink-0 text-ink-3" aria-hidden="true" />
              )}
            </button>
          )}
        </div>
      )}

      {setupError && (
        <CalloutBanner
          tone="danger"
          description={setupError}
          details={
            hasApiErrorCorrelation(setupErrorRaw) ? (
              <ErrorCorrelation error={setupErrorRaw} />
            ) : undefined
          }
        />
      )}
    </div>
  )
}
