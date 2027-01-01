import {
  Button,
  CalloutBanner,
  SegmentedControl,
  SegmentedItem,
  Spinner,
  cn,
  type BadgeProps,
  type ButtonProps,
} from '@memohai/ui'
import { useState } from 'react'
import {
  billingPeriodName,
  billingPeriodOnlyLabel,
  billingPeriodSuffix,
  canCheckout,
  computeCardSavingsMinor,
  computePeriodSavings,
  currencyMinorUnitDigits,
  extractSortedBillingPeriods,
  isFixedTermGrantSubscription,
  isPastDueCurrentCard,
  isPastDueManageableSubscription,
  minorToMajorAmount,
  resolveDefaultBillingPeriod,
  resolveVisibleStorefrontCards,
  safeHttpsUrl,
  useCurrentTeamId,
  useCurrentUserQuery,
  useStorefrontQuery,
  type StorefrontCard,
  type StorefrontSurface,
  type Subscription,
  type SubscriptionStatus,
  type VisibleStorefrontCardEntry,
} from '@/data'
import { getBrowserHost } from '@/infra/browser-host'
import { useLocale, useMessages, type Messages } from '@/infra/i18n'
import { FreeTeamLimitNotice } from '@/shared/FreeTeamLimitNotice'
import { ErrorCorrelation } from '@/shared/errors'
import { formatDate } from '@/shared/format'
import { createBillingPeriodT } from '../i18n-bridge'
import { requestedPlanCard } from '../utils'
import { PlanCard, type PlanCardFeature } from './PlanCard'

export interface PlanCardsProps {
  readonly mode?: 'manage' | 'select'
  readonly requestedPlan?: string
  readonly busy?: boolean
  readonly canManageBilling?: boolean
  readonly platformManaged?: boolean
  readonly planActionsBlocked?: boolean
  readonly primarySubscriptionStatus?: SubscriptionStatus
  readonly hasScheduledChange?: boolean
  readonly cancelAtPeriodEnd?: boolean
  readonly pastDueSubscription?: Subscription | null
  readonly fixedTermSubscription?: Subscription | null
  /** Already-translated line for the current card (scheduled change / cancel at period end). */
  readonly scheduledNote?: string
  readonly className?: string
  readonly onSelect: (card: StorefrontCard) => void
}

function resolveEligibilityReasonLabel(reason: string | undefined, m: Messages): string {
  switch (reason) {
    case 'SUBSCRIBE_AFTER_TEAM_CREATED':
      return m.billing_plans_subscribeAfterCreate()
    case 'FREE_TEAM_LIMIT_REACHED':
      return m.billing_plans_freeTeamLimitReached()
    default:
      return ''
  }
}

function currencyFormatter(currency: string): Intl.NumberFormat {
  const digits = currencyMinorUnitDigits(currency)
  return new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency,
    currencyDisplay: 'narrowSymbol',
    minimumFractionDigits: 0,
    maximumFractionDigits: digits,
  })
}

function formatCardPrice(card: StorefrontCard, m: Messages): string {
  const isContactOrExternal =
    card.cta_kind === 'STOREFRONT_CTA_KIND_CONTACT'
    || card.cta_kind === 'STOREFRONT_CTA_KIND_EXTERNAL'
  if (card.price_cents == null) {
    return card.is_default_plan && !isContactOrExternal
      ? m.billing_planFree()
      : m.billing_plans_priceCustom()
  }
  const cents = Number(card.price_cents)
  if (!Number.isFinite(cents)) {
    return card.is_default_plan && !isContactOrExternal
      ? m.billing_planFree()
      : m.billing_plans_priceCustom()
  }
  if (cents === 0) {
    return isContactOrExternal ? m.billing_plans_priceCustom() : m.billing_planFree()
  }
  const currency = card.currency_code || 'USD'
  return currencyFormatter(currency).format(minorToMajorAmount(cents, currency))
}

function formatCardPriceSuffix(
  card: StorefrontCard,
  billingPeriodT: ReturnType<typeof createBillingPeriodT>,
): string {
  if (card.price_cents == null || Number(card.price_cents) === 0) return ''
  if (card.price_suffix) return card.price_suffix
  return billingPeriodSuffix(card.period_iso8601, billingPeriodT)
}

function extractFeatureLines(card: StorefrontCard): PlanCardFeature[] {
  return (card.features ?? []).flatMap((feature) =>
    feature.text ? [{ text: feature.text, emphasis: feature.emphasis }] : [],
  )
}

function isExternalCard(card: StorefrontCard): boolean {
  return card.cta_kind === 'STOREFRONT_CTA_KIND_EXTERNAL' && Boolean(safeHttpsUrl(card.cta_url))
}

function resolveChangePlanLabel(card: StorefrontCard, m: Messages): string {
  switch (card.change_timing) {
    case 'STOREFRONT_CHANGE_TIMING_IMMEDIATE':
      return m.billing_plans_upgrade()
    case 'STOREFRONT_CHANGE_TIMING_PERIOD_END':
      return m.billing_plans_downgrade()
    default:
      return m.billing_plans_changePlan()
  }
}

export function PlanCards({
  mode = 'manage',
  requestedPlan = '',
  busy = false,
  canManageBilling = true,
  platformManaged = false,
  planActionsBlocked = false,
  primarySubscriptionStatus,
  hasScheduledChange = false,
  cancelAtPeriodEnd = false,
  pastDueSubscription = null,
  fixedTermSubscription = null,
  scheduledNote = '',
  className,
  onSelect,
}: PlanCardsProps) {
  const m = useMessages()
  const { teamId } = useCurrentTeamId()
  const { locale } = useLocale()
  const billingPeriodT = createBillingPeriodT(m)

  const surface: StorefrontSurface =
    mode === 'select' ? 'STOREFRONT_SURFACE_NEW_TEAM' : 'STOREFRONT_SURFACE_DEFAULT'

  const storefrontQuery = useStorefrontQuery('memoh', { surface, locale })
  const initialLoading = storefrontQuery.isPending && !storefrontQuery.data

  const account = useCurrentUserQuery({ enabled: mode === 'select' })
  const cards = storefrontQuery.data?.cards ?? []
  const creationClosed = mode === 'select' && account.data?.team_creation_allowed === false
  const freeLimitReached = mode === 'select' && cards.some(
    (card) => card.is_default_plan && card.eligibility?.reason === 'FREE_TEAM_LIMIT_REACHED',
  )
  const selectedCard = requestedPlanCard(cards, requestedPlan)
  const isPastDueMode =
    mode === 'manage' && isPastDueManageableSubscription(pastDueSubscription ?? undefined)
  const hasPaidManagedSub = Boolean(platformManaged) && !isPastDueMode
  const isFixedTermGrantMode =
    mode === 'manage'
    && !hasPaidManagedSub
    && !isPastDueMode
    && isFixedTermGrantSubscription(fixedTermSubscription ?? undefined)

  const periodResetKey = `${requestedPlan}:${teamId}`
  const [prevPeriodResetKey, setPrevPeriodResetKey] = useState(periodResetKey)
  const [userPickedPeriod, setUserPickedPeriod] = useState<string | null>(null)

  if (prevPeriodResetKey !== periodResetKey) {
    setPrevPeriodResetKey(periodResetKey)
    setUserPickedPeriod(null)
  }

  const distinctPeriods = extractSortedBillingPeriods(cards)
  const defaultPeriod = resolveDefaultBillingPeriod(cards, distinctPeriods, {
    mode,
    requestedCard: selectedCard,
  })
  const activePeriod =
    userPickedPeriod && distinctPeriods.includes(userPickedPeriod)
      ? userPickedPeriod
      : defaultPeriod

  const periodSavingsMap = new Map(
    distinctPeriods.map((period) => [period, computePeriodSavings(cards, period)]),
  )

  function periodSavingsLabel(period: string): string {
    const badge = periodSavingsMap.get(period)
    if (!badge || badge.maxPercent < 1) return ''
    return badge.uniform
      ? m.billing_plans_savePercent({ percent: badge.maxPercent })
      : m.billing_plans_saveUpToPercent({ percent: badge.maxPercent })
  }

  const visibleEntries = resolveVisibleStorefrontCards(cards, distinctPeriods, activePeriod)

  function isCurrentCard(card: StorefrontCard): boolean {
    if (isPastDueMode) return isPastDueCurrentCard(card, pastDueSubscription)
    return card.state === 'STOREFRONT_CARD_STATE_CURRENT'
  }

  function currentBadgeLabel(card: StorefrontCard): string {
    if (isPastDueMode && isCurrentCard(card)) return m.billing_plans_currentPastDue()
    if (planActionsBlocked && isCurrentCard(card)) {
      if (primarySubscriptionStatus === 'SUBSCRIPTION_STATUS_SUSPENDED') {
        return m.billing_subStatus_suspended()
      }
      if (primarySubscriptionStatus === 'SUBSCRIPTION_STATUS_PROVISIONING') {
        return m.billing_subStatus_provisioning()
      }
    }
    return m.billing_plans_current()
  }

  function currentBadgeVariant(card: StorefrontCard): BadgeProps['variant'] {
    if (isPastDueMode && isCurrentCard(card)) return 'warning'
    if (
      planActionsBlocked
      && isCurrentCard(card)
      && primarySubscriptionStatus === 'SUBSCRIPTION_STATUS_SUSPENDED'
    ) {
      return 'danger'
    }
    return 'neutral'
  }

  function isPausedCurrentCard(card: StorefrontCard): boolean {
    return (
      !isPastDueMode
      && mode === 'manage'
      && hasPaidManagedSub
      && Boolean(cancelAtPeriodEnd)
      && card.state === 'STOREFRONT_CARD_STATE_CURRENT'
    )
  }

  function isFixedTermCurrentUpgradeCard(card: StorefrontCard): boolean {
    return (
      isFixedTermGrantMode
      && card.state === 'STOREFRONT_CARD_STATE_CURRENT'
      && !card.is_default_plan
      && card.cta_kind === 'STOREFRONT_CTA_KIND_SUBSCRIBE'
      && Boolean(card.target_plan_id)
      && Boolean(card.period_iso8601)
      && card.eligibility?.eligible !== false
    )
  }

  function isPendingTarget(card: StorefrontCard): boolean {
    if (isPastDueMode) return false
    return (
      mode === 'manage'
      && Boolean(card.scheduled_at)
      && card.state !== 'STOREFRONT_CARD_STATE_CURRENT'
    )
  }

  function canCancelPendingOnCard(card: StorefrontCard): boolean {
    if (!hasPaidManagedSub || !isPendingTarget(card)) return false
    if (hasScheduledChange && !card.is_default_plan) return true
    if (cancelAtPeriodEnd && card.is_default_plan) return true
    return false
  }

  function resolvePriceNoteMeta(entry: VisibleStorefrontCardEntry<StorefrontCard>): {
    text: string
    tone: 'muted' | 'savings'
  } {
    const { card, crossPeriodFallback } = entry
    if (isCurrentCard(card) && scheduledNote) {
      return { text: scheduledNote, tone: 'muted' }
    }
    if (isPendingTarget(card)) {
      return {
        text: m.billing_plans_startsOn({ date: formatDate(card.scheduled_at, { locale }) }),
        tone: 'muted',
      }
    }
    if (card.price_note?.trim()) {
      return { text: card.price_note.trim(), tone: 'muted' }
    }
    if (!crossPeriodFallback) {
      const savedMinor = computeCardSavingsMinor(cards, card)
      if (savedMinor > 0) {
        const currency = card.currency_code || 'USD'
        const amount = currencyFormatter(currency).format(minorToMajorAmount(savedMinor, currency))
        return { text: m.billing_plans_saveAmount({ amount }), tone: 'savings' }
      }
    }
    return { text: '', tone: 'muted' }
  }

  const reservePriceNote = visibleEntries.some((entry) => resolvePriceNoteMeta(entry).text !== '')

  function isSelectableFree(card: StorefrontCard): boolean {
    return (
      mode === 'select'
      && !creationClosed && !freeLimitReached
      && Boolean(card.is_default_plan)
      && card.eligibility?.eligible !== false
    )
  }

  function isCrossPeriodUnavailable(entry: VisibleStorefrontCardEntry<StorefrontCard>): boolean {
    if (!entry.crossPeriodFallback) return false
    const { card } = entry
    if (isCurrentCard(card) || isPendingTarget(card)) return false
    if (isExternalCard(card) || card.cta_kind === 'STOREFRONT_CTA_KIND_CONTACT') return false
    return true
  }

  function cardHighlighted(entry: VisibleStorefrontCardEntry<StorefrontCard>): boolean {
    if (selectedCard) return entry.card === selectedCard
    if (isCrossPeriodUnavailable(entry)) return false
    return Boolean(entry.card.highlighted)
  }

  function changeNote(entry: VisibleStorefrontCardEntry<StorefrontCard>): string {
    if (isCrossPeriodUnavailable(entry) || isPastDueMode) return ''
    const { card } = entry
    if (mode !== 'manage' || !hasPaidManagedSub || isPendingTarget(card)) return ''
    if (
      card.state === 'STOREFRONT_CARD_STATE_CURRENT'
      || card.cta_kind !== 'STOREFRONT_CTA_KIND_SUBSCRIBE'
    ) {
      return ''
    }
    switch (card.change_timing) {
      case 'STOREFRONT_CHANGE_TIMING_IMMEDIATE':
        return m.billing_plans_changeImmediate()
      case 'STOREFRONT_CHANGE_TIMING_PERIOD_END': {
        const date = formatDate(card.change_effective_at, { locale })
        return date ? m.billing_plans_changeAtPeriodEnd({ date }) : ''
      }
      default:
        return ''
    }
  }

  const reserveChangeNote = visibleEntries.some((entry) => changeNote(entry) !== '')

  function isManagedCardAction(card: StorefrontCard): boolean {
    return (
      mode === 'manage'
      && hasPaidManagedSub
      && (
        (card.state === 'STOREFRONT_CARD_STATE_CURRENT' && Boolean(cancelAtPeriodEnd))
        || Boolean(card.is_default_plan)
        || (card.state !== 'STOREFRONT_CARD_STATE_CURRENT'
          && card.cta_kind === 'STOREFRONT_CTA_KIND_SUBSCRIBE')
      )
    )
  }

  function ctaVariant(
    entry: VisibleStorefrontCardEntry<StorefrontCard>,
  ): ButtonProps['variant'] | undefined {
    if ((isPastDueMode && isCurrentCard(entry.card)) || isFixedTermCurrentUpgradeCard(entry.card)) {
      return 'primary'
    }
    return undefined
  }

  function ctaLabel(entry: VisibleStorefrontCardEntry<StorefrontCard>): string {
    const { card } = entry
    if (isCrossPeriodUnavailable(entry)) {
      return (
        billingPeriodOnlyLabel(card.period_iso8601, billingPeriodT)
        || m.billing_plans_comingSoon()
      )
    }
    if (mode === 'select') {
      const reason = resolveEligibilityReasonLabel(card.eligibility?.reason, m)
      if (reason) return reason
    }
    if (isSelectableFree(card)) return card.cta_label || m.billing_plans_select()
    if (isExternalCard(card)) return card.cta_label || m.billing_plans_contact()
    if (card.cta_kind === 'STOREFRONT_CTA_KIND_CONTACT') {
      return card.cta_label || m.billing_plans_contact()
    }
    if (isPendingTarget(card)) {
      if (canCancelPendingOnCard(card)) {
        return card.is_default_plan
          ? m.billing_cancelSubscription_resumeAction()
          : m.billing_changePlan_cancelScheduled()
      }
      return m.billing_plans_pending()
    }
    if (isPastDueMode) {
      if (isCurrentCard(card)) return m.billing_plans_restorePastDueAction()
      if (card.is_default_plan) return m.billing_pastDue_cancelSubscriptionAction()
      if (card.cta_kind === 'STOREFRONT_CTA_KIND_SUBSCRIBE' && canCheckout(card)) {
        return card.cta_label || m.billing_plans_subscribe()
      }
    }
    if (mode === 'manage' && hasPaidManagedSub) {
      if (card.state === 'STOREFRONT_CARD_STATE_CURRENT') {
        return cancelAtPeriodEnd
          ? m.billing_cancelSubscription_resumeAction()
          : m.billing_plans_currentCta()
      }
      if (card.is_default_plan) return m.billing_plans_downgrade()
      if (card.cta_kind === 'STOREFRONT_CTA_KIND_SUBSCRIBE') return resolveChangePlanLabel(card, m)
    }
    if (isFixedTermCurrentUpgradeCard(card)) return m.billing_plans_enableAutoRenew()
    if (card.state === 'STOREFRONT_CARD_STATE_CURRENT') return m.billing_plans_currentCta()
    if (mode === 'manage' && card.cta_kind === 'STOREFRONT_CTA_KIND_SUBSCRIBE' && canCheckout(card)) {
      return card.cta_label || m.billing_plans_subscribe()
    }
    if (card.cta_label) return card.cta_label
    return resolveEligibilityReasonLabel(card.eligibility?.reason, m) || m.billing_plans_comingSoon()
  }

  function ctaDisabled(entry: VisibleStorefrontCardEntry<StorefrontCard>): boolean {
    if (isCrossPeriodUnavailable(entry)) return true
    const { card } = entry
    if (mode === 'manage' && !canManageBilling && !isExternalCard(card)) {
      return true
    }
    if (planActionsBlocked) {
      if (isExternalCard(card)) return Boolean(busy)
      return true
    }
    if (isPastDueMode) {
      if (isCurrentCard(card) || card.is_default_plan || isExternalCard(card) || canCheckout(card)) {
        return Boolean(busy)
      }
      return true
    }
    if (isPendingTarget(card)) {
      return canCancelPendingOnCard(card) ? Boolean(busy) : true
    }
    if (isManagedCardAction(card)) return Boolean(busy)
    if (isFixedTermCurrentUpgradeCard(card)) return Boolean(busy)
    return (
      busy
      || (!isSelectableFree(card)
        && !isExternalCard(card)
        && !(mode === 'manage' && canCheckout(card)))
    )
  }

  function handleSelectEntry(entry: VisibleStorefrontCardEntry<StorefrontCard>) {
    if (isCrossPeriodUnavailable(entry) || ctaDisabled(entry)) return
    const { card } = entry
    if (isExternalCard(card)) {
      const safe = safeHttpsUrl(card.cta_url)
      if (safe) {
        void getBrowserHost().openExternal(safe)
      }
      return
    }
    onSelect(card)
  }

  return (
    <div className={cn('flex flex-col items-center gap-6', className)}>
      {initialLoading ? (
        <div className="flex min-h-[24rem] items-center justify-center">
          <Spinner size="lg" className="text-ink-3" />
        </div>
      ) : storefrontQuery.isError ? (
        <div className="flex min-h-[24rem] flex-col items-center justify-center gap-3 text-center">
          <p className="text-[13.5px] text-ink-2">{m.billing_plans_loadFailed()}</p>
          <Button variant="secondary" size="sm" onClick={() => void storefrontQuery.refetch()}>
            {m.billing_plans_retry()}
          </Button>
          <ErrorCorrelation error={storefrontQuery.error} />
        </div>
      ) : (
        <>
          {creationClosed ? (
            <div className="w-full max-w-lg">
              <CalloutBanner tone="neutral" description={m.errors_TEAM_CREATION_NOT_ALLOWED()} />
            </div>
          ) : freeLimitReached ? (
            <div className="w-full max-w-lg">
              <FreeTeamLimitNotice
                refreshing={storefrontQuery.isFetching}
                onRefresh={() => void storefrontQuery.refetch()}
              />
            </div>
          ) : null}

          {cards.length === 0 ? (
            <div className="flex min-h-[16rem] max-w-md flex-col items-center justify-center gap-1.5 text-center">
              <p className="text-[14px] font-medium text-ink">{m.billing_plans_emptyTitle()}</p>
              <p className="text-[13px] text-ink-2">{m.billing_plans_noAvailable()}</p>
            </div>
          ) : requestedPlan && !selectedCard ? (
            <div className="w-full max-w-lg">
              <CalloutBanner
                tone="warning"
                title={m.billing_plans_requestedUnavailable()}
                description={m.billing_plans_chooseAvailable()}
              />
            </div>
          ) : null}

          {distinctPeriods.length > 1 ? (
            <div className="flex justify-center" data-billing-period-switcher="">
              <SegmentedControl label={m.billing_plans_billingCycleLabel()}>
                {distinctPeriods.map((period) => {
                  const savings = periodSavingsLabel(period)
                  return (
                    <SegmentedItem
                      key={period}
                      active={activePeriod === period}
                      onClick={() => setUserPickedPeriod(period)}
                    >
                      <span>{billingPeriodName(period, billingPeriodT) || period}</span>
                      {savings ? (
                        <span
                          className="ml-1 text-[11.5px] font-semibold text-status-ok"
                          data-period-savings=""
                        >
                          {savings}
                        </span>
                      ) : null}
                    </SegmentedItem>
                  )
                })}
              </SegmentedControl>
            </div>
          ) : null}

          {visibleEntries.length > 0 ? (
            <div className="flex w-full flex-wrap justify-center gap-3 max-md:grid max-md:grid-cols-1 max-md:gap-3.5">
              {visibleEntries.map((entry, idx) => {
                const { card } = entry
                const noteMeta = resolvePriceNoteMeta(entry)
                return (
                  <PlanCard
                    key={card.listing_id || card.code || String(idx)}
                    className="min-w-0 grow basis-[15rem] max-w-[18rem] max-md:min-h-0 max-md:max-w-none"
                    name={card.name || ''}
                    tagline={card.tagline || ''}
                    price={formatCardPrice(card, m)}
                    priceSuffix={formatCardPriceSuffix(card, billingPeriodT)}
                    priceNote={reservePriceNote ? noteMeta.text : undefined}
                    priceNoteTone={noteMeta.tone}
                    features={extractFeatureLines(card)}
                    highlighted={cardHighlighted(entry)}
                    highlightLabel={
                      card === selectedCard
                        ? m.billing_plans_selected()
                        : m.billing_plans_recommended()
                    }
                    current={isCurrentCard(card)}
                    currentLabel={currentBadgeLabel(card)}
                    currentBadgeVariant={currentBadgeVariant(card)}
                    pending={isPendingTarget(card)}
                    pendingLabel={m.billing_plans_pending()}
                    ctaLabel={ctaLabel(entry)}
                    ctaVariant={ctaVariant(entry)}
                    ctaDisabled={ctaDisabled(entry)}
                    ctaRestorePastDue={isPastDueMode && isCurrentCard(card)}
                    ctaResumeRenewal={isPausedCurrentCard(card)}
                    ctaEnableAutoRenew={isFixedTermCurrentUpgradeCard(card)}
                    ctaNote={reserveChangeNote ? changeNote(entry) : undefined}
                    onSelect={() => handleSelectEntry(entry)}
                  />
                )
              })}
            </div>
          ) : null}
        </>
      )}
    </div>
  )
}
