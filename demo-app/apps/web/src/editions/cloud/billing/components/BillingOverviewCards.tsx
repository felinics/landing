import { Badge, Button, Progress, Spinner, SurfaceCard, cn, useUiTarget, type BadgeProps } from '@memohai/ui'
import { useRouter } from '@tanstack/react-router'
import { Tag } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { toast } from 'sonner'
import {
  billingPeriodSuffix,
  currentStorefrontCard,
  formatActiveSubscriptionDiscountsList,
  formatCreditMicros,
  formatMoney,
  includedBudgetRemaining,
  includedBudgetRemainingPercent,
  isSubscriptionPausedAtPeriodEnd,
  pickCancelableSubscription,
  planDescriptionOf,
  planNameOf,
  planPriceOf,
  resolveSubscriptionNextRenewalQuote,
  scheduleNoteOf,
  useCancelScheduledSubscriptionChangeMutation,
  useCurrentTeamId,
  useStorefrontQuery,
  type BillingUsage,
  type Subscription,
  type SubscriptionStatus,
} from '@/data'
import { type Messages, useLocale, useMessages } from '@/infra/i18n'
import { ErrorCorrelation } from '@/shared/errors'
import { NativePanel, settings, type NativeGroup } from '@/shared/settings/native-panel'
import { toastApiError } from '@/shared/feedback/toast-error'
import { formatDate } from '@/shared/format'
import { createBillingPeriodT, createDiscountT } from '../i18n-bridge'
import { menuUpgradeTarget, resolveBillingErrorMessage } from '../utils'

export interface BillingOverviewCardsProps {
  readonly nativeSections?: { pastDue: NativeGroup | null; links: NativeGroup }
  readonly subscriptions: Subscription[] | undefined
  readonly subscriptionsInitialLoading: boolean
  readonly subscriptionsError?: unknown
  readonly primarySubscription: Subscription | undefined
  readonly platformSubscription: Subscription | undefined
  readonly usageData: BillingUsage | null | undefined
  readonly usageInitialLoading: boolean
  readonly usageError: unknown
  readonly walletCurrency?: string
  readonly canManageBilling?: boolean
  readonly onPlanDisplayNameChange?: (name: string) => void
  readonly onRequestCancel?: () => void
  readonly onRequestResumeSetup?: () => void
  readonly onRetrySubscriptions?: () => void
}

interface PlanDiscountBanner {
  state: 'active-renewal' | 'active-renewal-summary' | 'paused-cancel' | 'account-credit'
  muted: boolean
  formattedDue?: string
  formattedSubtotal?: string
  summary: string
  text?: string
}

function subStatusMeta(status: SubscriptionStatus | undefined, m: Messages): {
  variant: NonNullable<BadgeProps['variant']>
  label: string
} {
  switch (status) {
    case 'SUBSCRIPTION_STATUS_ACTIVE':
      return { variant: 'ok', label: m.billing_subStatus_active() }
    case 'SUBSCRIPTION_STATUS_PAST_DUE':
      return { variant: 'warning', label: m.billing_subStatus_pastDue() }
    case 'SUBSCRIPTION_STATUS_SUSPENDED':
      return { variant: 'danger', label: m.billing_subStatus_suspended() }
    case 'SUBSCRIPTION_STATUS_CANCELLED':
      return { variant: 'neutral', label: m.billing_subStatus_cancelled() }
    case 'SUBSCRIPTION_STATUS_EXPIRED':
      return { variant: 'neutral', label: m.billing_subStatus_expired() }
    case 'SUBSCRIPTION_STATUS_PENDING_ACTIVATION':
      return { variant: 'surface', label: m.billing_subStatus_pending() }
    case 'SUBSCRIPTION_STATUS_PROVISIONING':
      return { variant: 'surface', label: m.billing_subStatus_provisioning() }
    default:
      return { variant: 'surface', label: m.billing_subStatus_unknown() }
  }
}

export function BillingOverviewCards({
  nativeSections,
  subscriptions,
  subscriptionsInitialLoading,
  subscriptionsError,
  primarySubscription,
  platformSubscription,
  usageData,
  usageInitialLoading,
  usageError,
  walletCurrency,
  canManageBilling = true,
  onPlanDisplayNameChange,
  onRequestCancel,
  onRequestResumeSetup,
  onRetrySubscriptions,
}: BillingOverviewCardsProps) {
  const m = useMessages()
  const { ref: overviewRef, targetProps: overviewProps } = useUiTarget<HTMLDivElement>('settings.billing.overview', { absolute: true })
  const { locale } = useLocale()
  const billingPeriodT = createBillingPeriodT(m)
  const discountT = createDiscountT(m)
  const router = useRouter()
  const { teamId } = useCurrentTeamId()
  const emptyValue = '—'

  const cancelScheduledMutation = useCancelScheduledSubscriptionChangeMutation()
  const storefrontQuery = useStorefrontQuery('memoh', {
    surface: 'STOREFRONT_SURFACE_DEFAULT',
    locale,
    teamId,
  })

  const hadPreviousSubscriptionsRef = useRef(false)
  const refetchStorefrontRef = useRef(storefrontQuery.refetch)
  useEffect(() => {
    refetchStorefrontRef.current = storefrontQuery.refetch
  })
  useEffect(() => {
    if (hadPreviousSubscriptionsRef.current && subscriptions) {
      void refetchStorefrontRef.current()
    }
    if (subscriptions) {
      hadPreviousSubscriptionsRef.current = true
    }
  }, [subscriptions])

  const currentCard = currentStorefrontCard(storefrontQuery.data)
  const upgradeTarget = storefrontQuery.error ? undefined : menuUpgradeTarget(storefrontQuery.data)

  const planDisplayName = currentCard?.name || planNameOf(primarySubscription) || emptyValue
  const onPlanDisplayNameChangeRef = useRef(onPlanDisplayNameChange)
  useEffect(() => {
    onPlanDisplayNameChangeRef.current = onPlanDisplayNameChange
  })
  useEffect(() => {
    onPlanDisplayNameChangeRef.current?.(planDisplayName)
  }, [planDisplayName])

  const planDescription = currentCard?.tagline || planDescriptionOf(primarySubscription)

  const planScheduleNote = (() => {
    const note = scheduleNoteOf(primarySubscription, billingPeriodT)
    if (note) return note
    const sub = primarySubscription
    if (
      (sub?.driver === 'SUBSCRIPTION_DRIVER_PLATFORM_BILLING'
        || sub?.driver === 'SUBSCRIPTION_DRIVER_STRIPE')
      && sub.status === 'SUBSCRIPTION_STATUS_ACTIVE'
      && !isSubscriptionPausedAtPeriodEnd(sub)
    ) {
      const end = sub.current_period_end ? formatDate(sub.current_period_end, { locale }) : ''
      if (end) return m.billing_changePlan_nextRenewalOn({ date: end })
    }
    return ''
  })()

  const planPriceLabel = (() => {
    const price = planPriceOf(primarySubscription, walletCurrency)
    if (!price) return ''
    if (price.cents === 0) return m.billing_planFree()
    const amount = formatMoney(price.cents, price.currency)
    const suffix = billingPeriodSuffix(price.interval, billingPeriodT)
    return suffix ? `${amount}${suffix}` : amount
  })()

  const planNeedsAttention =
    Boolean(primarySubscription)
    && primarySubscription?.status !== 'SUBSCRIPTION_STATUS_ACTIVE'

  const isActiveLegacyStripe =
    !platformSubscription
    && primarySubscription?.driver === 'SUBSCRIPTION_DRIVER_STRIPE'
    && primarySubscription?.status === 'SUBSCRIPTION_STATUS_ACTIVE'

  const manageableSubscription =
    platformSubscription ?? (isActiveLegacyStripe ? primarySubscription : undefined)

  const cancelableSubscription = pickCancelableSubscription(
    subscriptions
      ?? [platformSubscription, primarySubscription].filter((item): item is Subscription =>
        Boolean(item),
      ),
  )

  const showCancelRenewalButton =
    canManageBilling
    && Boolean(cancelableSubscription?.subscription_id)
    && (cancelableSubscription?.status === 'SUBSCRIPTION_STATUS_ACTIVE'
      || cancelableSubscription?.status === 'SUBSCRIPTION_STATUS_PAST_DUE')

  const cancelRenewalButtonLabel =
    cancelableSubscription?.status === 'SUBSCRIPTION_STATUS_PAST_DUE'
      ? m.billing_pastDue_cancelSubscriptionAction()
      : isSubscriptionPausedAtPeriodEnd(cancelableSubscription ?? undefined)
        ? m.billing_cancelSubscription_resumeAction()
        : m.billing_cancelSubscription_cancelAction()

  const showLegacyStripeResumeButton =
    canManageBilling
    && isActiveLegacyStripe
    && isSubscriptionPausedAtPeriodEnd(primarySubscription)

  const showUndoScheduledChange =
    canManageBilling
    && Boolean(manageableSubscription?.subscription_id && manageableSubscription?.pending_change)

  const includedBudget = usageData?.included
  const includedRemainingPct = includedBudgetRemainingPercent(includedBudget)
  const includedRemainingLabel = (() => {
    const core = includedBudgetRemaining(includedBudget)
    if (!core) return emptyValue
    const limit = m.billing_units_creditAmount({
      amount: formatCreditMicros(core.limit.toString()),
    })
    return `${formatCreditMicros(core.remaining.toString(), 'floor')} / ${limit}`
  })()
  const usageResetLabel = usageData?.period_end
    ? m.billing_usage_resetsOn({ date: formatDate(usageData.period_end, { locale }) })
    : ''

  const planDiscountBanner: PlanDiscountBanner | null = (() => {
    const sub = primarySubscription
    if (!sub || sub.driver === 'SUBSCRIPTION_DRIVER_STRIPE') return null
    const discounts = sub.active_discounts ?? []
    if (discounts.length === 0) return null

    const fallbackCurrency =
      sub.next_renewal_currency
      || planPriceOf(sub, walletCurrency)?.currency
      || walletCurrency

    if (
      sub.driver === 'SUBSCRIPTION_DRIVER_PLATFORM_BILLING'
      && isSubscriptionPausedAtPeriodEnd(sub)
    ) {
      const summary = formatActiveSubscriptionDiscountsList(
        discounts,
        fallbackCurrency,
        discountT,
        'standby',
      )
      if (!summary) return null
      return {
        state: 'paused-cancel',
        muted: true,
        summary,
        text: m.billing_discount_savedOnCancelled({ summary }),
      }
    }

    if (sub.driver === 'SUBSCRIPTION_DRIVER_PLATFORM_BILLING') {
      const hasExplicitFlag = discounts.some((d) => typeof d.applies_to_next_renewal === 'boolean')
      const renewalDiscounts = hasExplicitFlag
        ? discounts.filter((d) => d.applies_to_next_renewal === true)
        : discounts

      if (renewalDiscounts.length === 0) {
        const summary = formatActiveSubscriptionDiscountsList(
          discounts,
          fallbackCurrency,
          discountT,
          'standby',
        )
        if (!summary) return null
        return {
          state: 'account-credit',
          muted: false,
          summary,
          text: m.billing_discount_accountAvailable({ summary }),
        }
      }

      const summary = formatActiveSubscriptionDiscountsList(
        renewalDiscounts,
        fallbackCurrency,
        discountT,
        'renewal',
      )
      if (!summary) return null

      const quote = resolveSubscriptionNextRenewalQuote(sub, walletCurrency)
      if (quote) {
        return {
          state: 'active-renewal',
          muted: false,
          formattedDue: formatMoney(quote.amountDueMinor, quote.currency),
          formattedSubtotal: formatMoney(quote.subtotalMinor, quote.currency),
          summary,
        }
      }

      return {
        state: 'active-renewal-summary',
        muted: false,
        summary,
        text: m.billing_inviteCode_nextRenewalDiscount({ summary }),
      }
    }

    const summary = formatActiveSubscriptionDiscountsList(
      discounts,
      fallbackCurrency,
      discountT,
      'standby',
    )
    if (!summary) return null
    return {
      state: 'account-credit',
      muted: false,
      summary,
      text: m.billing_discount_accountAvailable({ summary }),
    }
  })()

  function handleGoToPlans() {
    router.history.push('/plans')
  }

  async function handleUndoScheduledChange() {
    const subId = manageableSubscription?.subscription_id
    if (!canManageBilling || !subId || cancelScheduledMutation.isPending) return
    try {
      await cancelScheduledMutation.mutateAsync({ subscriptionId: subId, teamId })
      toast.success(m.billing_changePlan_cancelledScheduleToast())
    } catch (err) {
      toastApiError(err, m.billing_changePlan_cancelScheduleFailed())
    }
  }

  const statusMeta = primarySubscription ? subStatusMeta(primarySubscription.status, m) : null

  if (nativeSections) {
    const renewal = planDiscountBanner?.state === 'active-renewal' ? planDiscountBanner : null
    const planFailed = Boolean(subscriptionsError && !subscriptions?.length)
    return (
      <NativePanel
        name="billing"
        pageTarget="settings.billing.overview"
        loading={subscriptionsInitialLoading || usageInitialLoading}
        groups={[
          nativeSections.pastDue,
          !usageInitialLoading && settings.group(undefined, usageError
            ? settings.info(m.billing_usage_remainingTitle(), m.billing_loadFailed())
            : settings.info(m.billing_usage_remainingTitle(), usageResetLabel, {
                value: includedRemainingLabel, progress: includedRemainingPct === null ? undefined : includedRemainingPct / 100,
              })),
          !subscriptionsInitialLoading && (planFailed
            ? settings.group(m.billing_plans_title(), settings.action('retry', m.billing_plans_retry(),
                () => onRetrySubscriptions?.(), { description: resolveBillingErrorMessage(subscriptionsError, m.billing_loadFailed()) }))
            : settings.group(m.billing_plans_title(),
                settings.info(primarySubscription ? planDisplayName : m.billing_planNone(),
                  [planDescription, planScheduleNote, planNeedsAttention && statusMeta?.label].filter(Boolean).join('\n'),
                  { value: planPriceLabel }),
                renewal && settings.info(m.billing_discount_nextRenewalDueLabel(), renewal.summary, { value: renewal.formattedDue }),
                planDiscountBanner?.text ? settings.info(planDiscountBanner.text) : null,
                canManageBilling && settings.action('plans', upgradeTarget ? m.billing_plans_upgradePlan() : m.billing_plans_changePlan(),
                  handleGoToPlans, { tone: 'link' }),
                showUndoScheduledChange && settings.action('undo', m.billing_changePlan_cancelScheduled(), handleUndoScheduledChange,
                  { disabled: cancelScheduledMutation.isPending }),
                showCancelRenewalButton
                  ? settings.action('renewal', cancelRenewalButtonLabel, () => onRequestCancel?.(), { tone: 'link' })
                  : showLegacyStripeResumeButton && settings.action('resume', m.billing_cancelSubscription_resumeAction(),
                      () => onRequestResumeSetup?.(), { tone: 'link' }))),
          nativeSections.links,
        ]}
      />
    )
  }

  return (
    <div ref={overviewRef} {...overviewProps} className="grid grid-cols-1 gap-3 md:grid-cols-2">
      {usageInitialLoading ? (
        <SurfaceCard className="flex min-h-[7.5rem] items-center justify-center">
          <Spinner size="md" />
        </SurfaceCard>
      ) : (
        <SurfaceCard>
          <p className="text-[12px] text-ink-3">{m.billing_usage_remainingTitle()}</p>
          {usageError ? (
            <p className="mt-2 text-[13.5px] text-danger">{m.billing_loadFailed()}</p>
          ) : (
            <p className="mt-2 text-[20px] leading-snug font-semibold text-ink tabular-nums">
              {includedRemainingLabel}
            </p>
          )}
          {!usageError && includedRemainingPct !== null && (
            <Progress value={includedRemainingPct} className="mt-3" />
          )}
          {!usageError && usageResetLabel && (
            <p className="mt-3 text-[12px] text-ink-3">{usageResetLabel}</p>
          )}
        </SurfaceCard>
      )}

      {subscriptionsInitialLoading ? (
        <SurfaceCard className="flex min-h-[7.5rem] items-center justify-center">
          <Spinner size="md" />
        </SurfaceCard>
      ) : subscriptionsError && !subscriptions?.length ? (
        <SurfaceCard
          className="flex flex-col justify-between gap-3"
          data-subscriptions-error=""
        >
          <div className="space-y-1.5">
            <p className="text-[13.5px] text-danger">
              {resolveBillingErrorMessage(subscriptionsError, m.billing_loadFailed())}
            </p>
            <ErrorCorrelation error={subscriptionsError} />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => onRetrySubscriptions?.()}
            >
              {m.billing_plans_retry()}
            </Button>
          </div>
        </SurfaceCard>
      ) : (
        <SurfaceCard className="flex flex-col">
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-1">
            <span
              className={cn(
                'min-w-0 truncate text-[20px] leading-snug font-semibold',
                primarySubscription ? 'text-ink' : 'text-ink-3',
              )}
            >
              {primarySubscription ? planDisplayName : m.billing_planNone()}
            </span>
            {planPriceLabel && (
              <span className="text-[13.5px] text-ink-3 tabular-nums">{planPriceLabel}</span>
            )}
            {planNeedsAttention && statusMeta && (
              <Badge variant={statusMeta.variant} size="sm">
                {statusMeta.label}
              </Badge>
            )}
          </div>

          {planDescription && (
            <p className="mt-1 truncate text-[12px] text-ink-3">{planDescription}</p>
          )}

          {planScheduleNote && (
            <p className="mt-1 text-[12px] text-ink-3">{planScheduleNote}</p>
          )}

          {planDiscountBanner && (
            <div
              className={cn(
                'mt-2.5 flex items-start gap-2 rounded-xl border px-2.5 py-1.5 text-[12px]',
                planDiscountBanner.muted
                  ? 'border-line bg-rail text-ink-3'
                  : 'border-line bg-inset text-ink-2',
              )}
              data-active-renewal-discount=""
              data-discount-state={planDiscountBanner.state}
            >
              <Tag
                size={14}
                className={cn(
                  'mt-0.5 shrink-0',
                  planDiscountBanner.muted ? 'text-ink-3' : 'text-ink-2',
                )}
                aria-hidden="true"
              />
              <div className="min-w-0 leading-relaxed">
                {planDiscountBanner.state === 'active-renewal' ? (
                  <>
                    <span className="font-medium text-ink">
                      {m.billing_discount_nextRenewalDueLabel()}
                    </span>{' '}
                    <span
                      className="font-semibold text-ink tabular-nums"
                      data-next-renewal-due=""
                    >
                      {planDiscountBanner.formattedDue}
                    </span>{' '}
                    <span
                      className="text-ink-3 tabular-nums line-through"
                      data-next-renewal-subtotal=""
                    >
                      {planDiscountBanner.formattedSubtotal}
                    </span>
                    <span className="ml-2 text-ink-3">{planDiscountBanner.summary}</span>
                  </>
                ) : (
                  <span>{planDiscountBanner.text}</span>
                )}
              </div>
            </div>
          )}

          {canManageBilling && (
            <div className="mt-auto flex flex-wrap items-center gap-2 pt-4">
              <Button type="button" variant="secondary" size="sm" onClick={handleGoToPlans}>
                {upgradeTarget ? m.billing_plans_upgradePlan() : m.billing_plans_changePlan()}
              </Button>

              {showUndoScheduledChange && (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  loading={cancelScheduledMutation.isPending}
                  onClick={() => {
                    void handleUndoScheduledChange()
                  }}
                >
                  {m.billing_changePlan_cancelScheduled()}
                </Button>
              )}

              {showCancelRenewalButton ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  data-overview-cancel-subscription=""
                  onClick={() => onRequestCancel?.()}
                >
                  {cancelRenewalButtonLabel}
                </Button>
              ) : showLegacyStripeResumeButton ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  data-legacy-stripe-resume=""
                  onClick={() => onRequestResumeSetup?.()}
                >
                  {m.billing_cancelSubscription_resumeAction()}
                </Button>
              ) : null}
            </div>
          )}
        </SurfaceCard>
      )}
    </div>
  )
}
