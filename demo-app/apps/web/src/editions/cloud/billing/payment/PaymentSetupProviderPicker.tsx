import { GroupedCard, Badge, Button, CalloutBanner } from '@memohai/ui'
import { Check, Lock, ShieldCheck } from 'lucide-react'
import {
  hasApiErrorCorrelation,
  resolveProviderDisplayName,
  type PaymentOption,
} from '@/data'
import { useMessages } from '@/infra/i18n'
import { ErrorCorrelation } from '@/shared/errors'
import { NativePanel, settings, type NativePanelProps } from '@/shared/settings/native-panel'
import { createMemohPayT } from '../i18n-bridge'
import { PaymentBrandBadge } from './PaymentBrandBadge'

export interface PaymentSetupProviderPickerProps {
  readonly nativePage?: NativePanelProps & { retryQuote?: string }
  readonly providers: readonly PaymentOption[]
  readonly selectedProvider: PaymentOption | null
  readonly selectedProviderCode: string
  readonly hintText: string
  readonly footerNotice: string
  readonly ctaLabel: string
  readonly error?: string
  readonly errorRaw?: unknown
  readonly loading?: boolean
  readonly disabled?: boolean
  readonly showSingleCard?: boolean
  readonly submitVariant?: 'dialog' | 'sheet'
  readonly onSelect: (option: PaymentOption) => void
  readonly onSubmit: () => void
}

export function PaymentSetupProviderPicker({
  nativePage,
  providers,
  selectedProvider,
  selectedProviderCode,
  hintText,
  footerNotice,
  ctaLabel,
  error = '',
  errorRaw,
  loading = false,
  disabled = false,
  showSingleCard = false,
  submitVariant = 'dialog',
  onSelect,
  onSubmit,
}: PaymentSetupProviderPickerProps) {
  const m = useMessages()
  const memohPayT = createMemohPayT(m)

  if (nativePage) {
    const { retryQuote, ...page } = nativePage
    return (
      <NativePanel
        {...page}
        loading={loading}
        groups={[
          ...page.groups,
          settings.group(m.billing_paymentMethods_selectProviderLabel(),
            settings.info(hintText),
            ...providers.map(option => settings.action(`provider:${option.provider_code}`,
              resolveProviderDisplayName(option, memohPayT), () => onSelect(option), {
                selected: selectedProviderCode === option.provider_code,
                disabled,
                value: option.is_prod === false ? m.billing_topUp_sandbox() : undefined,
                description: m.billing_checkout_hostedCheckoutMethods(),
              })),
            Boolean(error) && settings.info(error),
            Boolean(footerNotice) && settings.info(footerNotice)),
        ]}
        footer={[{
          id: `continue:${JSON.stringify([selectedProviderCode, retryQuote])}`,
          label: ctaLabel, run: onSubmit, tone: 'primary',
          disabled: !selectedProviderCode || disabled || loading,
        }]}
      />
    )
  }
  return (
    <div className="space-y-4">
      <p className="text-[13.5px] leading-relaxed text-ink-2">{hintText}</p>

      {providers.length > 1 ? (
        <GroupedCard
          tone="inset"
          dividerInset="0"
          className="rounded-inset"
          role="radiogroup"
          aria-label={m.billing_paymentMethods_selectProviderLabel()}
          data-setup-provider-list={selectedProviderCode}
        >
          {providers.map((option) => {
            const isSelected = selectedProviderCode === option.provider_code
            return (
              <button
                key={option.provider_code}
                type="button"
                role="radio"
                aria-checked={isSelected}
                data-setup-provider={option.provider_code}
                disabled={disabled}
                onClick={() => onSelect(option)}
                className="flex w-full items-center justify-between gap-3 px-3.5 py-3 text-left outline-none disabled:pointer-events-none disabled:opacity-45"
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
                      {m.billing_checkout_hostedCheckoutMethods()}
                    </span>
                  </span>
                </span>
                {isSelected && (
                  <Check size={16} className="shrink-0 text-ink" aria-hidden="true" />
                )}
              </button>
            )
          })}
        </GroupedCard>
      ) : showSingleCard && selectedProvider ? (
        <div
          className="rounded-inset border border-inset-border bg-inset px-3.5 py-3"
          data-setup-single-provider=""
          data-setup-provider={selectedProviderCode}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <PaymentBrandBadge kind="provider" brand={selectedProvider.provider_type} />
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="truncate text-[13.5px] font-medium text-ink">
                    {resolveProviderDisplayName(selectedProvider, memohPayT)}
                  </span>
                  {selectedProvider.is_prod === false && (
                    <Badge variant="neutral" size="xs">
                      {m.billing_topUp_sandbox()}
                    </Badge>
                  )}
                </div>
                <p className="truncate text-[12px] text-ink-3">
                  {m.billing_checkout_hostedCheckoutMethods()}
                </p>
              </div>
            </div>
            <ShieldCheck size={16} className="shrink-0 text-ink-3" aria-hidden="true" />
          </div>
        </div>
      ) : null}

      {error && (
        <CalloutBanner
          tone="danger"
          description={error}
          details={hasApiErrorCorrelation(errorRaw) ? <ErrorCorrelation error={errorRaw} /> : undefined}
        />
      )}

      <div className="space-y-3 pt-1">
        <p className="text-center text-[12px] text-ink-3">{footerNotice}</p>

        <Button
          type="button"
          variant="primary"
          size="lg"
          className="w-full"
          disabled={!selectedProviderCode || disabled}
          loading={loading}
          leadingIcon={!loading && !disabled ? <Lock size={15} aria-hidden="true" /> : undefined}
          data-setup-submit={submitVariant === 'dialog' ? '' : undefined}
          data-setup-provider-submit={submitVariant === 'sheet' ? '' : undefined}
          onClick={onSubmit}
        >
          {ctaLabel}
        </Button>
      </div>
    </div>
  )
}
