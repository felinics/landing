import { GroupedCard, Badge, Button, CalloutBanner, InlineLoadingRow, cn } from '@memohai/ui'
import { ChevronRight, Lock, Plus, ShieldCheck } from 'lucide-react'
import type { ReactNode } from 'react'
import {
  formatInstrumentShortExpiry,
  formatInstrumentTitle,
  hasApiErrorCorrelation,
  resolveInstrumentBrandKey,
  resolveInstrumentOriginSuffix,
  resolveProviderDisplayName,
  resolveProviderOptionSubtitle,
  resolveUnavailableOptionText,
  type MemohPayBreakdownLine,
  type MemohPayMode,
  type MemohPayPromoBreakdownItem,
  type MemohPaySelection,
  type MemohPayStateBanner,
  type PaymentInstrument,
  type PaymentOption,
} from '@/data'
import { useMessages } from '@/infra/i18n'
import { ErrorCorrelation } from '@/shared/errors'
import { NativePanel, settings, type NativePanelProps } from '@/shared/settings/native-panel'
import { createMemohPayT } from '../i18n-bridge'
import { MemohPayPromoBox } from './MemohPayPromoBox'
import { PaymentBrandBadge } from './PaymentBrandBadge'

export interface MemohPayOrderReviewProps {
  readonly nativePage?: NativePanelProps & { orderKey: string }
  readonly mode: MemohPayMode
  readonly summaryTitle: string
  readonly summarySubtitle?: string
  readonly formattedTotal?: string
  readonly amountMinor?: number
  readonly hasResolvedAmount?: boolean
  readonly summaryLoading?: boolean
  readonly strikethroughTotal?: string
  readonly discountBadgeText?: string
  readonly breakdownLines?: readonly MemohPayBreakdownLine[]
  readonly breakdownFootnote?: string
  readonly allowPromoCode?: boolean
  readonly promoCode?: string
  readonly appliedPromoSummary?: string
  readonly appliedPromoDiscountText?: string
  readonly promoBreakdownItems?: readonly MemohPayPromoBreakdownItem[]
  readonly promoError?: string
  readonly requiresPaymentMethod?: boolean
  readonly selection: MemohPaySelection | null
  readonly allInstruments?: readonly PaymentInstrument[]
  readonly allProviders?: readonly PaymentOption[]
  readonly usableInstrumentCount?: number
  readonly disabledInstruments: readonly PaymentInstrument[]
  readonly channelProviders: readonly PaymentOption[]
  readonly canSwitchMethod?: boolean
  readonly isDirectAddTrigger?: boolean
  readonly setupRetryOpenInvoice?: boolean
  readonly creatingSetupSession?: boolean
  readonly stateLoading?: boolean
  readonly stateBanner?: MemohPayStateBanner | null
  readonly showRetry?: boolean
  readonly inlineError?: string
  readonly inlineErrorRaw?: unknown
  readonly footerNotice?: string
  readonly primaryCtaLabel: string
  readonly canSubmit?: boolean
  readonly busy?: boolean
  readonly testIdPrefix?: 'checkout' | 'topup' | 'change' | 'past-due'
  readonly amountInputSlot?: ReactNode
  readonly noticeSlot?: ReactNode
  readonly onPromoCodeChange: (value: string) => void
  readonly onClearPromo: () => void
  readonly onOpenMethods: () => void
  readonly onRetry: () => void
  readonly onSubmit: () => void
}

function mapBannerTone(tone: MemohPayStateBanner['tone']): 'neutral' | 'warning' | 'danger' {
  if (tone === 'destructive') return 'danger'
  return tone
}

export function MemohPayOrderReview({
  nativePage,
  mode,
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
  appliedPromoSummary = '',
  appliedPromoDiscountText = '',
  promoBreakdownItems = [],
  promoError = '',
  requiresPaymentMethod = true,
  selection,
  allInstruments = [],
  allProviders = [],
  usableInstrumentCount = 0,
  disabledInstruments,
  channelProviders,
  canSwitchMethod = false,
  isDirectAddTrigger = false,
  setupRetryOpenInvoice = false,
  creatingSetupSession = false,
  stateLoading = false,
  stateBanner = null,
  showRetry = false,
  inlineError = '',
  inlineErrorRaw,
  footerNotice = '',
  primaryCtaLabel,
  canSubmit = true,
  busy = false,
  testIdPrefix,
  amountInputSlot,
  noticeSlot,
  onPromoCodeChange,
  onClearPromo,
  onOpenMethods,
  onRetry,
  onSubmit,
}: MemohPayOrderReviewProps) {
  const m = useMessages()
  const memohPayT = createMemohPayT(m)
  const fallbackReviewProvider: PaymentOption | undefined =
    selection || usableInstrumentCount > 0 ? undefined : channelProviders[0]

  const reviewBadgeKind: 'card' | 'provider' =
    selection?.kind === 'provider' || (!selection && Boolean(fallbackReviewProvider))
      ? 'provider'
      : 'card'

  const reviewBadgeBrand =
    selection?.kind === 'instrument'
      ? resolveInstrumentBrandKey(selection.instrument)
      : selection?.kind === 'provider'
        ? (selection.provider.provider_type ?? '')
        : fallbackReviewProvider
          ? (fallbackReviewProvider.provider_type ?? '')
          : ''

  const showReviewSandboxBadge =
    selection?.kind === 'provider'
      ? selection.provider.is_prod === false
      : !selection && fallbackReviewProvider
        ? fallbackReviewProvider.is_prod === false
        : false

  function providerOptionSubtitle(option: PaymentOption): string {
    return resolveProviderOptionSubtitle(
      option,
      { mode, hasResolvedAmount, amountMinor },
      memohPayT,
    )
  }

  let reviewMethodHeadline: string
  if (isDirectAddTrigger) {
    reviewMethodHeadline = m.billing_pay_addNewMethodAction()
  } else if (!selection) {
    if (usableInstrumentCount > 0) {
      reviewMethodHeadline = m.billing_pay_chooseMethodTitle()
    } else if (mode === 'recurring-existing-only') {
      reviewMethodHeadline = m.billing_pay_noUsableSavedCardTitle()
    } else if (fallbackReviewProvider) {
      reviewMethodHeadline = resolveProviderDisplayName(fallbackReviewProvider, memohPayT)
    } else {
      reviewMethodHeadline = m.billing_pay_firstTimeCardTitle()
    }
  } else if (selection.kind === 'instrument') {
    reviewMethodHeadline = formatInstrumentTitle(
      selection.instrument,
      m.billing_paymentMethods_cardFallback(),
    )
  } else {
    reviewMethodHeadline = resolveProviderDisplayName(selection.provider, memohPayT)
  }

  let reviewMethodSubtitle: string
  if (isDirectAddTrigger) {
    reviewMethodSubtitle = setupRetryOpenInvoice
      ? m.billing_pastDue_updateAndPayHint()
      : m.billing_paymentMethods_addDescription()
  } else if (!selection) {
    if (usableInstrumentCount > 0) {
      reviewMethodSubtitle = m.billing_pay_savedMethodsHeading()
    } else if (mode === 'recurring-existing-only') {
      const hasDisabledChannel = disabledInstruments.some((pm) => pm.provider_active === false)
      reviewMethodSubtitle = hasDisabledChannel
        ? m.billing_pay_unavailableProviderDisabled()
        : m.billing_pay_noUsableSavedCardSubtitle()
    } else if (fallbackReviewProvider) {
      reviewMethodSubtitle =
        fallbackReviewProvider.available === false
          ? resolveUnavailableOptionText(fallbackReviewProvider, memohPayT)
          : providerOptionSubtitle(fallbackReviewProvider)
    } else {
      reviewMethodSubtitle =
        hasResolvedAmount && amountMinor <= 0
          ? m.billing_pay_providerRecurringZeroDueSubtitle()
          : m.billing_pay_providerRecurringSubtitle()
    }
  } else if (selection.kind === 'instrument') {
    const expiry = formatInstrumentShortExpiry(selection.instrument)
    const base = expiry
      ? m.billing_pay_savedCardSubtitleWithExpiry({ expiry })
      : m.billing_pay_savedCardSubtitle()
    const providersPool = allProviders.length > 0 ? allProviders : channelProviders
    const origin = resolveInstrumentOriginSuffix(
      selection.instrument,
      allInstruments,
      providersPool,
      memohPayT,
    )
    reviewMethodSubtitle = [base, origin].filter(Boolean).join(', ')
  } else {
    reviewMethodSubtitle =
      selection.provider.available === false
        ? resolveUnavailableOptionText(selection.provider, memohPayT)
        : providerOptionSubtitle(selection.provider)
  }

  if (nativePage) {
    // A delayed tap on an old amount or method must not submit the latest quote.
    const { orderKey, ...page } = nativePage
    const summary = settings.group(undefined, settings.info(summaryTitle, summarySubtitle, {
      value: stateLoading || stateBanner ? undefined : formattedTotal,
    }))
    if (stateLoading || stateBanner) {
      return (
        <NativePanel
          {...page}
          loading={stateLoading || summaryLoading}
          groups={[
            summary,
            !stateLoading && stateBanner && settings.group(undefined,
              settings.info(stateBanner.title || stateBanner.description, stateBanner.title ? stateBanner.description : undefined),
              showRetry && settings.action('retry', m.billing_plans_retry(), onRetry, { disabled: summaryLoading })),
          ]}
        />
      )
    }
    const description = [
      reviewMethodSubtitle,
      showReviewSandboxBadge && m.billing_topUp_sandbox(),
      selection?.kind === 'instrument' && selection.instrument.is_team_default && m.billing_paymentMethods_defaultBadge(),
    ].filter(Boolean).join(', ')
    return (
      <NativePanel
        {...page}
        loading={summaryLoading || busy}
        groups={[
          summary,
          ...page.groups,
          requiresPaymentMethod && settings.group(undefined, canSwitchMethod
            ? settings.action('method', reviewMethodHeadline, onOpenMethods, {
                description, disabled: busy,
                value: isDirectAddTrigger ? undefined : m.billing_pay_switchAction(),
              })
            : settings.info(reviewMethodHeadline, description)),
          settings.group(undefined,
            Boolean(inlineError) && settings.info(inlineError),
            Boolean(footerNotice) && settings.info(footerNotice)),
        ]}
        footer={[{
          id: `submitOrder:${orderKey}`, label: primaryCtaLabel, run: onSubmit,
          tone: 'primary', disabled: !canSubmit || busy,
        }]}
      />
    )
  }

  const checkoutTotalAttr = testIdPrefix === 'checkout' ? '' : undefined
  const topupTotalAttr = testIdPrefix === 'topup' ? '' : undefined
  const checkoutSubmitAttr = testIdPrefix === 'checkout' ? '' : undefined
  const topupSubmitAttr = testIdPrefix === 'topup' ? '' : undefined
  const checkoutNoticeAttr = testIdPrefix === 'checkout' ? '' : undefined

  return (
    <div className="space-y-4" data-pay-review-view="">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="truncate text-[15px] font-semibold text-ink">{summaryTitle}</p>
          {summarySubtitle && (
            <p className="mt-0.5 text-[13px] text-ink-3">{summarySubtitle}</p>
          )}
        </div>

        {formattedTotal && !stateLoading && !stateBanner ? (
          <div className="shrink-0 text-right">
            {strikethroughTotal && discountBadgeText && (
              <div className="mb-0.5 flex items-center justify-end gap-1.5">
                <span className="text-[13px] text-ink-3 tabular-nums line-through">
                  {strikethroughTotal}
                </span>
                <span className="rounded-sm bg-rail px-1.5 py-0.5 text-[11.5px] font-medium text-status-ok tabular-nums">
                  {discountBadgeText}
                </span>
              </div>
            )}
            <p
              className="text-[22px] leading-tight font-semibold tracking-tight text-ink tabular-nums"
              data-pay-total=""
              data-checkout-total={checkoutTotalAttr}
              data-topup-total={topupTotalAttr}
            >
              {formattedTotal}
            </p>
          </div>
        ) : summaryLoading && !stateLoading && !stateBanner ? (
          <div className="shrink-0 pt-1">
            <InlineLoadingRow>{m.common_loading()}</InlineLoadingRow>
          </div>
        ) : null}
      </div>

      {stateLoading ? (
        <InlineLoadingRow>{m.common_loading()}</InlineLoadingRow>
      ) : stateBanner ? (
        <>
          <CalloutBanner
            tone={mapBannerTone(stateBanner.tone)}
            title={stateBanner.title}
            description={stateBanner.description}
            details={
              hasApiErrorCorrelation(stateBanner.error) ? (
                <ErrorCorrelation error={stateBanner.error} />
              ) : undefined
            }
          />

          {showRetry ? (
            <Button
              type="button"
              variant="secondary"
              size="lg"
              shape="rounded"
              className="w-full"
              loading={summaryLoading}
              onClick={onRetry}
            >
              {m.billing_plans_retry()}
            </Button>
          ) : (
            <Button
              type="button"
              variant="primary"
              size="lg"
              shape="rounded"
              className="w-full"
              disabled
              data-pay-submit=""
              data-checkout-submit={checkoutSubmitAttr}
              data-topup-submit={topupSubmitAttr}
            >
              {primaryCtaLabel}
            </Button>
          )}
        </>
      ) : (
        <>
          {amountInputSlot}

          {(breakdownLines.length > 0 || allowPromoCode) && (
            <div className="space-y-2.5 rounded-inset border border-inset-border bg-inset p-3.5">
              {breakdownLines.length > 0 && (
                <div className="space-y-2">
                  {breakdownLines.map((line) => (
                    <div
                      key={line.key}
                      className={cn(
                        'flex items-baseline justify-between gap-4',
                        line.dividerAbove && 'border-t border-line pt-2',
                        line.tone === 'strong'
                          ? 'text-[13.5px] font-semibold text-ink'
                          : 'text-[13px]',
                        line.tone === 'success' && 'text-status-ok',
                      )}
                    >
                      <span
                        className={cn(
                          (!line.tone || line.tone === 'default' || line.tone === 'muted')
                            && 'text-ink-3',
                        )}
                      >
                        {line.label}
                      </span>
                      <span
                        className={cn(
                          'tabular-nums',
                          line.tone === 'muted' && 'text-ink',
                        )}
                      >
                        {line.value}
                      </span>
                    </div>
                  ))}

                  {breakdownFootnote && (
                    <p className="pt-0.5 text-[12px] text-ink-3">{breakdownFootnote}</p>
                  )}
                </div>
              )}

              {allowPromoCode && (
                <MemohPayPromoBox
                  promoCode={promoCode}
                  appliedPromoSummary={appliedPromoSummary}
                  appliedPromoDiscountText={appliedPromoDiscountText}
                  promoBreakdownItems={promoBreakdownItems}
                  promoError={promoError}
                  borderedAbove={breakdownLines.length > 0}
                  disabled={busy}
                  onPromoCodeChange={onPromoCodeChange}
                  onClear={onClearPromo}
                />
              )}
            </div>
          )}

          {noticeSlot}

          {requiresPaymentMethod && (
            <GroupedCard tone="inset" className="rounded-inset">
              {canSwitchMethod ? (
                <Button
                  type="button"
                  variant="ghost"
                  shape="rounded"
                  className="h-auto w-full justify-between gap-3 rounded-none px-3.5 py-3 text-left font-normal"
                  disabled={busy}
                  loading={creatingSetupSession && isDirectAddTrigger}
                  data-pay-method-trigger=""
                  data-provider-switcher=""
                  data-selected-method={selection?.key || ''}
                  onClick={onOpenMethods}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    {isDirectAddTrigger ? (
                      <span className="inline-flex h-7 w-10 shrink-0 items-center justify-center rounded-md border border-line bg-surface text-ink-3">
                        <Plus size={16} aria-hidden="true" />
                      </span>
                    ) : (
                      <PaymentBrandBadge kind={reviewBadgeKind} brand={reviewBadgeBrand} />
                    )}
                    <span className="min-w-0">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="truncate text-[13.5px] font-medium text-ink">
                          {reviewMethodHeadline}
                        </span>
                        {selection?.kind === 'instrument' && selection.instrument.is_team_default && (
                          <Badge variant="neutral" size="xs">
                            {m.billing_paymentMethods_defaultBadge()}
                          </Badge>
                        )}
                        {showReviewSandboxBadge && (
                          <Badge variant="surface" size="xs">
                            {m.billing_topUp_sandbox()}
                          </Badge>
                        )}
                      </span>
                      <span className="block truncate text-[12px] font-normal text-ink-3">
                        {reviewMethodSubtitle}
                      </span>
                    </span>
                  </span>

                  <span className="flex shrink-0 items-center gap-1 text-[12px] font-medium text-ink-3">
                    {!isDirectAddTrigger && <span>{m.billing_pay_switchAction()}</span>}
                    <ChevronRight size={16} aria-hidden="true" />
                  </span>
                </Button>
              ) : (
                <div
                  className="flex items-center justify-between gap-3 px-3.5 py-3"
                  data-pay-method-static=""
                  data-selected-method={selection?.key || ''}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <PaymentBrandBadge kind={reviewBadgeKind} brand={reviewBadgeBrand} />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate text-[13.5px] font-medium text-ink">
                          {reviewMethodHeadline}
                        </span>
                        {showReviewSandboxBadge && (
                          <Badge variant="surface" size="xs">
                            {m.billing_topUp_sandbox()}
                          </Badge>
                        )}
                      </div>
                      <p className="truncate text-[12px] text-ink-3">{reviewMethodSubtitle}</p>
                    </div>
                  </div>
                  <ShieldCheck size={16} className="shrink-0 text-ink-3" aria-hidden="true" />
                </div>
              )}
            </GroupedCard>
          )}

          {inlineError && (
            <CalloutBanner
              tone="danger"
              description={inlineError}
              details={
                hasApiErrorCorrelation(inlineErrorRaw) ? (
                  <ErrorCorrelation error={inlineErrorRaw} />
                ) : undefined
              }
            />
          )}

          <div className="space-y-3 pt-1">
            {footerNotice && (
              <p
                className="text-center text-[12px] text-ink-3"
                data-pay-notice=""
                data-checkout-notice={checkoutNoticeAttr}
              >
                {footerNotice}
              </p>
            )}

            <Button
              type="button"
              variant="primary"
              size="lg"
              shape="rounded"
              className="w-full"
              disabled={!canSubmit}
              loading={busy}
              leadingIcon={
                !busy && requiresPaymentMethod ? (
                  <Lock size={15} aria-hidden="true" />
                ) : undefined
              }
              data-pay-submit=""
              data-checkout-submit={checkoutSubmitAttr}
              data-topup-submit={topupSubmitAttr}
              onClick={onSubmit}
            >
              {primaryCtaLabel}
            </Button>
          </div>
        </>
      )}
    </div>
  )
}
