import { useQueryClient } from '@tanstack/react-query'
import { useRouter } from '@tanstack/react-router'
import {
  Button,
  CalloutBanner,
  IconButton,
  InlineLoadingRow,
  MobileTopBar,
  TargetScope,
  useUiPageTarget,
  useIsMobileViewport,
} from '@memohai/ui'
import { ArrowLeft } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import {
  BILLING_PAGE_PATH,
  blocksNewCheckout,
  canChangePlan,
  canCheckout,
  currentStorefrontCard,
  hasApiErrorCorrelation,
  invalidateTeamBillingCache,
  isFixedTermGrantSubscription,
  isPastDueCurrentCard,
  isPastDueManageableSubscription,
  isSubscriptionPausedAtPeriodEnd,
  pickCancelableSubscription,
  pickManagedSubscription,
  planNameOf,
  scheduleNoteOf,
  useBillingInvoiceQuery,
  useBillingLiveRefresh,
  useCanManageBilling,
  useCancelScheduledSubscriptionChangeMutation,
  useCurrentTeamId,
  useStorefrontQuery,
  useSubscriptionBilling,
  type ComputerAmounts,
  type StorefrontCard,
  type Subscription,
} from '@/data'
import { getActiveBackHistoryTracker } from '@/infra/back-history'
import { useLocale, useMessages } from '@/infra/i18n'
import { ErrorCorrelation } from '@/shared/errors'
import { toastApiError } from '@/shared/feedback/toast-error'
import { formatClockTime } from '@/shared/format'
import { usePageSearch } from '@/shared/routing'
import { useTargetOrchestrator } from '@/shared/targets'
import {
  hasAttemptedAutoPurchase,
  sanitizePurchasePlanCode,
  tryAcquireAutoPurchaseLock,
} from '../checkout-return'
import { PastDuePayDialog } from '../components/PastDuePayDialog'
import { PaymentMethodSetupDialog } from '../components/PaymentMethodSetupDialog'
import { PlanUpgradedDialog } from '../components/PlanUpgradedDialog'
import { SubscriptionCancelDialog } from '../components/SubscriptionCancelDialog'
import { createBillingPeriodT } from '../i18n-bridge'
import { requestedPlanCard, resolveBillingErrorMessage } from '../utils'
import { PlanCards } from './PlanCards'
import { SubscriptionChangeDialog } from './SubscriptionChangeDialog'
import { SubscriptionCheckoutDialog } from './SubscriptionCheckoutDialog'
import type { PlanUpgradedPayload } from './usePlanActivation'

interface TeamPlansProps {
  teamId: string
  canManageBilling: boolean
  isSelecting: boolean
  requestedPlan: string
}

export function PlansPage() {
  const { teamId } = useCurrentTeamId()
  const canManageBilling = useCanManageBilling()
  const search = usePageSearch('/plans')
  if (search == null || !teamId) return null
  const params = new URLSearchParams(search)
  // The router publishes search changes before the membership check can
  // switch teams. Never start a preview for the previous team's account.
  if (params.getAll('team_id').some((id) => id.trim() !== teamId)) return null
  const isSelecting = params.get('flow') === 'new-team'
  return (
    <TeamPlans
      key={`${teamId}:${canManageBilling}:${isSelecting}`}
      isSelecting={isSelecting}
      requestedPlan={sanitizePurchasePlanCode(params.get('plan'))}
      teamId={teamId}
      canManageBilling={canManageBilling}
    />
  )
}

function TeamPlans({ teamId, canManageBilling, requestedPlan, isSelecting }: TeamPlansProps) {
  const pageTarget = useUiPageTarget('plans')
  const m = useMessages()
  const isMobile = useIsMobileViewport()
  const router = useRouter()
  const targetOrchestrator = useTargetOrchestrator()
  const queryClient = useQueryClient()
  const { locale } = useLocale()

  const subscriptionBilling = useSubscriptionBilling({ enabled: !isSelecting })
  const catalogQuery = useStorefrontQuery('memoh', {
    surface: 'STOREFRONT_SURFACE_DEFAULT',
    locale,
    enabled: !isSelecting,
  })
  const cancelScheduledMutation = useCancelScheduledSubscriptionChangeMutation()

  const [checkoutDialogOpen, setCheckoutDialogOpen] = useState(false)
  // A billing refresh may reorder subscriptions while verification is still
  // running. The open checkout must stay attached to the user's selection.
  const [changeSubscriptionId, setChangeSubscriptionId] = useState('')
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false)
  const [setupMethodDialogOpen, setSetupMethodDialogOpen] = useState(false)
  const [pastDuePayOpen, setPastDuePayOpen] = useState(false)
  const [activeDialogCard, setActiveDialogCard] = useState<StorefrontCard | null>(null)

  const [upgradedDialogOpen, setUpgradedDialogOpen] = useState(false)
  const [upgradedPlanName, setUpgradedPlanName] = useState('')
  const [upgradedBefore, setUpgradedBefore] = useState<ComputerAmounts | null>(null)
  const [upgradedAfter, setUpgradedAfter] = useState<ComputerAmounts | null>(null)

  const [attemptedPurchaseKey, setAttemptedPurchaseKey] = useState('')
  const generationRef = useRef(0)

  useEffect(() => {
    return () => {
      generationRef.current += 1
    }
  }, [])

  const {
    primarySubscription,
    managedSubscription,
    subscriptions,
    managed,
    ready: billingReady,
    error: billingError,
    isFetching: billingFetching,
    refetch: refetchManagement,
  } = subscriptionBilling

  const catalog = catalogQuery.data
  const catalogError = catalogQuery.error

  const billingErrorDescription = (() => {
    if (!billingError) return ''
    const resolved = resolveBillingErrorMessage(billingError, '')
    return resolved && resolved !== m.billing_subscription_managementLoadFailed() ? resolved : ''
  })()

  const currentPlanName =
    currentStorefrontCard(catalog)?.name
    || planNameOf(managedSubscription ?? primarySubscription)
    || ''

  const pastDueSubscription: Subscription | null = isPastDueManageableSubscription(
    primarySubscription,
  )
    ? primarySubscription
    : null

  const isCanChangePlan = canChangePlan(managedSubscription)
  const isNewCheckoutBlocked = blocksNewCheckout(subscriptions)
  const planActionsBlocked = !pastDueSubscription && !isCanChangePlan && isNewCheckoutBlocked

  // An unpaid upgrade checkout holds the lock until the billing scheduler voids
  // it after its due time. The subscription itself is still paid, so the cards
  // keep their upgrade and downgrade labels, and polling brings them back
  // without a reload.
  const pendingUpgradeId = planActionsBlocked && !isSelecting
    ? managedSubscription?.active_upgrade_invoice_id?.trim() ?? ''
    : ''
  const pendingUpgradeQuery = useBillingInvoiceQuery(pendingUpgradeId)
  const pendingUpgradeReleaseTime = formatClockTime(pendingUpgradeQuery.data?.due_at, { locale })
  useBillingLiveRefresh({ enabled: Boolean(pendingUpgradeId), includeSubscriptionSlices: true })

  const blockedStatusLabel = (() => {
    switch (primarySubscription?.status) {
      case 'SUBSCRIPTION_STATUS_SUSPENDED':
        return m.billing_subStatus_suspended()
      case 'SUBSCRIPTION_STATUS_PROVISIONING':
        return m.billing_subStatus_provisioning()
      default:
        return ''
    }
  })()

  const fixedTermSubscription: Subscription | null =
    !managed && !pastDueSubscription && isFixedTermGrantSubscription(primarySubscription)
      ? primarySubscription
      : null

  const currentFixedTermCard: StorefrontCard | null = fixedTermSubscription
    ? (currentStorefrontCard(catalog) ?? null)
    : null

  const changeSubscription = changeSubscriptionId
    ? subscriptions.find((item) => item.subscription_id === changeSubscriptionId)
    : undefined
  const cancelDialogSubscription: Subscription | null = pickCancelableSubscription(subscriptions)
  const billingPeriodT = createBillingPeriodT(m)
  const scheduledNote = scheduleNoteOf(managedSubscription ?? primarySubscription, billingPeriodT)

  const pageBusy = cancelScheduledMutation.isPending

  const purchaseCard = requestedPlanCard(catalog?.cards ?? [], requestedPlan)
  const purchaseKey = `${teamId}:${requestedPlan}`

  const automaticPurchase =
    canManageBilling
    && Boolean(requestedPlan)
    && !isSelecting
    && Boolean(teamId)
    && attemptedPurchaseKey !== purchaseKey
    && !hasAttemptedAutoPurchase(purchaseKey)
    && !billingError
    && !catalogError

  function canFixedTermCheckout(card: StorefrontCard): boolean {
    return (
      Boolean(fixedTermSubscription)
      && !card.is_default_plan
      && card.cta_kind === 'STOREFRONT_CTA_KIND_SUBSCRIBE'
      && Boolean(card.target_plan_id)
      && Boolean(card.period_iso8601)
      && card.eligibility?.eligible !== false
    )
  }

  function handleBack() {
    const fallback = isSelecting ? '/' : BILLING_PAGE_PATH
    const tracker = getActiveBackHistoryTracker()
    if (tracker) {
      tracker.backOr(fallback)
      return
    }
    router.history.replace(fallback)
  }

  function handleBillingUpdated() {
    if (teamId) {
      invalidateTeamBillingCache(queryClient, teamId)
    }
    void refetchManagement()
  }

  function handlePlanUpgraded(payload: PlanUpgradedPayload) {
    setUpgradedPlanName(payload.planName)
    setUpgradedBefore(payload.before)
    setUpgradedAfter(payload.after)
    setUpgradedDialogOpen(true)
  }

  function handleViewBots() {
    targetOrchestrator?.invokeTarget({ target: 'workbench' })
  }

  async function handleManagedSelect(
    card: StorefrontCard,
    source: 'click' | 'link' | 'conflict',
    subOverride?: Subscription,
  ) {
    const sub = subOverride ?? managedSubscription
    if (!sub?.subscription_id) return

    const isPausedLegacyStripe =
      sub.driver === 'SUBSCRIPTION_DRIVER_STRIPE' && isSubscriptionPausedAtPeriodEnd(sub)
    const isPending = Boolean(card.scheduled_at) && card.state !== 'STOREFRONT_CARD_STATE_CURRENT'
    if (isPending) {
      // A plan link may open a checkout, but only a click on the scheduled
      // card may cancel a change (including a legacy Stripe schedule).
      if (source !== 'click') return
      if (card.is_default_plan && sub.cancel_at_period_end) {
        if (isPausedLegacyStripe) {
          setSetupMethodDialogOpen(true)
        } else {
          setCancelDialogOpen(true)
        }
        return
      }
      if (sub.pending_change) {
        try {
          await cancelScheduledMutation.mutateAsync({
            subscriptionId: sub.subscription_id,
            teamId,
          })
          toast.success(m.billing_changePlan_cancelledScheduleToast())
        } catch (err) {
          toastApiError(err, m.billing_changePlan_cancelScheduleFailed())
        }
        return
      }
    }

    if (card.state === 'STOREFRONT_CARD_STATE_CURRENT') {
      if (isSubscriptionPausedAtPeriodEnd(sub)) {
        if (isPausedLegacyStripe) {
          setSetupMethodDialogOpen(true)
        } else {
          setCancelDialogOpen(true)
        }
      }
      return
    }

    if (card.is_default_plan) {
      if (isPausedLegacyStripe) {
        setSetupMethodDialogOpen(true)
      } else {
        setCancelDialogOpen(true)
      }
      return
    }

    if (
      card.cta_kind === 'STOREFRONT_CTA_KIND_SUBSCRIBE'
      && card.target_plan_id
      && card.period_iso8601
    ) {
      setActiveDialogCard(card)
      setChangeSubscriptionId(sub.subscription_id)
    }
  }

  async function handleCheckoutConflict(card: StorefrontCard) {
    const operation = generationRef.current
    try {
      const refetched = await refetchManagement()
      if (operation !== generationRef.current) return
      const refreshedManaged = pickManagedSubscription(refetched.data ?? [])
      if (canChangePlan(refreshedManaged)) {
        await handleManagedSelect(card, 'conflict', refreshedManaged)
        return
      }
      toast.error(m.errors_SUBSCRIPTION_ALREADY_ACTIVE())
    } catch (err) {
      if (operation === generationRef.current) {
        toastApiError(err, m.billing_subscription_managementLoadFailed())
      }
    }
  }

  async function handleSelect(card: StorefrontCard, source: 'click' | 'link') {
    if (isSelecting) {
      if (card.is_default_plan) {
        router.history.push('/setup?mode=create&intent=new')
      }
      return
    }
    if (!canManageBilling || !billingReady || pageBusy) return

    if (pastDueSubscription) {
      if (isPastDueCurrentCard(card, pastDueSubscription)) {
        setPastDuePayOpen(true)
        return
      }
      if (card.is_default_plan) {
        setCancelDialogOpen(true)
        return
      }
      if (canCheckout(card) && card.target_plan_id && card.period_iso8601) {
        setActiveDialogCard(card)
        setCheckoutDialogOpen(true)
      }
      return
    }

    if (isCanChangePlan) {
      await handleManagedSelect(card, source)
      return
    }

    if (isNewCheckoutBlocked) return

    if (
      (!canCheckout(card) && !canFixedTermCheckout(card))
      || !card.target_plan_id
      || !card.period_iso8601
    ) {
      return
    }
    setActiveDialogCard(card)
    setCheckoutDialogOpen(true)
  }

  const autoSelectRef = useRef(handleSelect)
  const autoEligibilityRef = useRef<() => StorefrontCard | null>(() => null)
  useEffect(() => {
    autoSelectRef.current = handleSelect
    autoEligibilityRef.current = () => {
      if (!purchaseCard) return null
      if (
        pastDueSubscription
        || isCanChangePlan
        || (!isNewCheckoutBlocked
          && (canCheckout(purchaseCard) || canFixedTermCheckout(purchaseCard)))
      ) {
        return purchaseCard
      }
      return null
    }
  })

  useEffect(() => {
    if (!automaticPurchase || !billingReady || !catalog) return
    let cancelled = false
    const timer = setTimeout(() => {
      if (cancelled) return
      setAttemptedPurchaseKey(purchaseKey)
      if (!tryAcquireAutoPurchaseLock(purchaseKey)) return
      const eligibleCard = autoEligibilityRef.current()
      if (eligibleCard) {
        void autoSelectRef.current(eligibleCard, 'link')
      }
    }, 0)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [automaticPurchase, billingReady, catalog, purchaseKey])

  return (
    <TargetScope prefix="plans">
      <div
        {...pageTarget}
        className={
          isMobile
            ? 'relative flex min-h-dvh w-full flex-col bg-page text-ink'
            : 'relative flex min-h-dvh w-full flex-col items-center justify-center bg-page px-6 py-16 text-ink'
        }
      >
        {!isMobile && (
          <div
            data-desktop-drag-strip=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-10"
          />
        )}
        {isMobile ? (
          <MobileTopBar
            surface="page"
            onBack={handleBack}
            backLabel={m.common_back()}
            title={m.billing_plans_title()}
          />
        ) : (
          <div className="absolute top-[calc(24px-clamp(0px,var(--desktop-traffic-light-inset,0px),13px))] left-[calc(24px+var(--desktop-traffic-light-inset,0px))] z-10 [-webkit-app-region:no-drag]">
            <IconButton label={m.common_back()} size="md" onClick={handleBack}>
              <ArrowLeft size={16} strokeWidth={1.75} aria-hidden="true" />
            </IconButton>
          </div>
        )}

        <div
          className={
            isMobile
              ? 'mx-auto flex w-full max-w-[1120px] flex-col items-center gap-5 px-4 pt-4 pb-[calc(var(--safe-bottom)+24px)]'
              : 'mx-auto flex w-full max-w-[1120px] flex-col items-center gap-6'
          }
        >
          <div className="flex flex-col items-center gap-3 text-center">
            <img
              src="/logo.svg"
              className={isMobile ? 'size-10' : 'size-12'}
              alt=""
              aria-hidden="true"
            />
            {!isMobile && (
              <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.02em] text-ink">
                {m.billing_plans_title()}
              </h1>
            )}
            {isSelecting && (
              <p className="max-w-[26rem] text-[14px] leading-relaxed text-ink-2">
                {m.billing_plans_selectHint()}
              </p>
            )}
          </div>

          {!isSelecting && !billingReady && billingFetching ? (
            <InlineLoadingRow>{m.common_loading()}</InlineLoadingRow>
          ) : !isSelecting && billingError ? (
            <div className="w-full max-w-md">
              <CalloutBanner
                tone="danger"
                title={m.billing_subscription_managementLoadFailed()}
                description={billingErrorDescription || undefined}
                details={
                  hasApiErrorCorrelation(billingError) ? (
                    <ErrorCorrelation error={billingError} />
                  ) : undefined
                }
                action={
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => void refetchManagement()}
                  >
                    {m.billing_plans_retry()}
                  </Button>
                }
              />
            </div>
          ) : null}

          {planActionsBlocked && !isSelecting && billingReady ? (
            <div className="w-full max-w-lg" data-subscription-status-banner="">
              {pendingUpgradeId ? (
                <CalloutBanner
                  tone="neutral"
                  title={m.billing_plans_upgradePendingTitle()}
                  description={
                    pendingUpgradeReleaseTime
                      ? m.billing_plans_upgradePendingReleaseAt({ time: pendingUpgradeReleaseTime })
                      : m.billing_plans_upgradePendingRelease()
                  }
                />
              ) : (
                <CalloutBanner
                  tone={
                    primarySubscription?.status === 'SUBSCRIPTION_STATUS_SUSPENDED'
                      ? 'danger'
                      : 'warning'
                  }
                  title={blockedStatusLabel || undefined}
                  description={m.errors_SUBSCRIPTION_STATE_CONFLICT()}
                />
              )}
            </div>
          ) : null}

          {!isSelecting && !canManageBilling ? (
            <div className="w-full max-w-lg" data-plans-readonly-notice="">
              <CalloutBanner tone="neutral" description={m.errors_SUBSCRIPTION_FORBIDDEN()} />
            </div>
          ) : null}

          {automaticPurchase ? (
            <InlineLoadingRow>{m.billing_plans_openingCheckout()}</InlineLoadingRow>
          ) : (
            <PlanCards
              className="w-full"
              mode={isSelecting ? 'select' : 'manage'}
              busy={pageBusy || (!isSelecting && !billingReady)}
              canManageBilling={isSelecting || canManageBilling}
              platformManaged={(isCanChangePlan || Boolean(pendingUpgradeId)) && !pastDueSubscription}
              planActionsBlocked={planActionsBlocked}
              primarySubscriptionStatus={primarySubscription?.status}
              hasScheduledChange={Boolean(managedSubscription?.pending_change)}
              cancelAtPeriodEnd={isSubscriptionPausedAtPeriodEnd(managedSubscription)}
              pastDueSubscription={pastDueSubscription}
              fixedTermSubscription={fixedTermSubscription}
              requestedPlan={isSelecting ? '' : requestedPlan}
              scheduledNote={scheduledNote}
              onSelect={(card) => {
                void handleSelect(card, 'click')
              }}
            />
          )}
        </div>

        <SubscriptionCheckoutDialog
          open={checkoutDialogOpen}
          onOpenChange={setCheckoutDialogOpen}
          card={activeDialogCard}
          fixedTermSubscription={fixedTermSubscription}
          currentFixedTermCard={currentFixedTermCard}
          catalogCards={catalog?.cards ?? []}
          onActivated={handlePlanUpgraded}
          onConflict={(card) => {
            void handleCheckoutConflict(card)
          }}
        />

        <SubscriptionChangeDialog
          open={Boolean(changeSubscription)}
          onOpenChange={(open) => { if (!open) setChangeSubscriptionId('') }}
          subscription={changeSubscription ?? null}
          card={activeDialogCard}
          onUpgraded={handlePlanUpgraded}
        />

        <SubscriptionCancelDialog
          open={cancelDialogOpen}
          onOpenChange={setCancelDialogOpen}
          subscription={cancelDialogSubscription}
          planName={currentPlanName}
          onUpdated={handleBillingUpdated}
        />

        <PaymentMethodSetupDialog
          open={setupMethodDialogOpen}
          onOpenChange={setSetupMethodDialogOpen}
          pastDueSubscription={pastDueSubscription}
          onSaved={handleBillingUpdated}
        />

        <PastDuePayDialog
          open={pastDuePayOpen}
          onOpenChange={setPastDuePayOpen}
          subscription={pastDueSubscription}
          onSettled={handleBillingUpdated}
        />

        <PlanUpgradedDialog
          open={upgradedDialogOpen}
          onOpenChange={setUpgradedDialogOpen}
          planName={upgradedPlanName}
          before={upgradedBefore}
          after={upgradedAfter}
          onViewBots={handleViewBots}
        />
      </div>
    </TargetScope>
  )
}
