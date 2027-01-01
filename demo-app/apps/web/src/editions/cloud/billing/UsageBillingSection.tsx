import { useTargetGate, useTargetPendingBarrier } from '@memohai/ui'
import { useQueryClient } from '@tanstack/react-query'
import { useRouter, useRouterState } from '@tanstack/react-router'
import { useState } from 'react'
import { toast } from 'sonner'
import {
  buildBillingCheckoutReturnPath,
  invalidateTeamBillingCache,
  isPastDueManageableSubscription,
  pickCancelableSubscription,
  pickPlatformBillingSubscription,
  pickPrimarySubscription,
  planNameOf,
  resolvePaymentDeclineMessage,
  setCurrentTeamId,
  useBillingLiveRefresh,
  useBillingUsageQuery,
  useCanManageBilling,
  useCurrentTeamId,
  useSetupMandateReturn,
  useSubscriptionsQuery,
  useTeamsQuery,
  useWalletQuery,
  type Subscription,
} from '@/data'
import { useLocale, useMessages } from '@/infra/i18n'
import { toastApiError } from '@/shared/feedback/toast-error'
import { parseSettingsHash } from '@/shared/routing'
import { settings, useNativePanel } from '@/shared/settings/native-panel'
import { useTargetOrchestrator } from '@/shared/targets'
import { boundPurchaseTeam, clearPurchaseReturn, peekPurchaseReturn } from './checkout-return'
import { BillingBalanceSection } from './components/BillingBalanceSection'
import { BillingOverviewCards } from './components/BillingOverviewCards'
import { BillingProfileSection } from './components/BillingProfileSection'
import { InvoicesSection } from './components/InvoicesSection'
import { PastDueBanner } from './components/PastDueBanner'
import { pastDueDescription } from './utils'
import { PastDuePayDialog } from './components/PastDuePayDialog'
import { PaymentMethodsSection } from './components/PaymentMethodsSection'
import { SubscriptionCancelDialog } from './components/SubscriptionCancelDialog'
import { createPaymentDeclineT } from './i18n-bridge'

export function UsageBillingSection() {
  const { teamId } = useCurrentTeamId()
  const canManageBilling = useCanManageBilling()
  return (
    <TeamBillingSection
      key={`${teamId}:${canManageBilling}`}
      teamId={teamId}
      canManageBilling={canManageBilling}
    />
  )
}

type BillingPage = 'overview' | 'balance' | 'payment' | 'billing-profile' | 'invoices'

function billingPageForTarget(target: string | undefined, manage: boolean): BillingPage {
  switch (target) {
    case 'settings.billing.balance':
    case 'settings.billing.overage':
    case 'settings.billing.redeem-code': return 'balance'
    case 'settings.billing.payment': return manage ? 'payment' : 'overview'
    case 'settings.billing.billing-profile': return manage ? 'billing-profile' : 'overview'
    case 'settings.billing.invoices': return manage ? 'invoices' : 'overview'
    default: return 'overview'
  }
}

function TeamBillingSection({ teamId, canManageBilling }: { teamId: string; canManageBilling: boolean }) {
  const m = useMessages()
  const { locale } = useLocale()
  const router = useRouter()
  const queryClient = useQueryClient()
  const teamsQuery = useTeamsQuery({ enabled: Boolean(teamId) })

  const location = useRouterState({
    select: (state) => ({
      pathname: state.location.pathname,
      searchStr: state.location.searchStr,
      hash: state.location.hash,
    }),
  })

  const native = useNativePanel()
  const requested = useTargetOrchestrator()?.activeTarget ?? undefined
  const billingAccessPending = Boolean(teamId) && teamsQuery.isPending
  const billingAdminGate = Boolean(teamId) && !teamsQuery.isPending && !teamsQuery.isError && !canManageBilling
    ? 'forbidden'
    : 'allowed'
  useTargetPendingBarrier(billingAccessPending, 'settings.billing')
  useTargetGate('settings.billing.payment', billingAdminGate, { absolute: true })
  useTargetGate('settings.billing.billing-profile', billingAdminGate, { absolute: true })
  useTargetGate('settings.billing.invoices', billingAdminGate, { absolute: true })
  useTargetGate('settings.billing.overage', billingAdminGate, { absolute: true })
  useTargetGate('settings.billing.redeem-code', billingAdminGate, { absolute: true })
  const [page, setPage] = useState(() => billingPageForTarget(requested, canManageBilling))
  const [previous, setPrevious] = useState(requested)
  if (previous !== requested) {
    setPrevious(requested)
    if (requested) setPage(billingPageForTarget(requested, canManageBilling))
  }
  const [payOpen, setPayOpen] = useState(false)
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false)
  const [setupDialogOpen, setSetupDialogOpen] = useState(false)
  const [overviewPlanDisplayName, setOverviewPlanDisplayName] = useState('')

  const subscriptionsQuery = useSubscriptionsQuery({ includeHistory: true })
  const subscriptions = subscriptionsQuery.data
  const subscriptionsInitialLoading =
    subscriptionsQuery.isPending && subscriptions === undefined

  const primarySubscription = pickPrimarySubscription(subscriptions ?? [])
  const platformSubscription = pickPlatformBillingSubscription(subscriptions ?? [])
  const pastDueSubscription: Subscription | null = isPastDueManageableSubscription(
    primarySubscription,
  )
    ? primarySubscription
    : null
  const cancelDialogSubscription: Subscription | null = pickCancelableSubscription(
    subscriptions ?? [],
  )
  const cancelPlanName =
    overviewPlanDisplayName || planNameOf(primarySubscription) || ''

  const walletQuery = useWalletQuery()
  const wallet = walletQuery.data
  const walletInitialLoading = walletQuery.isPending && wallet === undefined

  const usageQuery = useBillingUsageQuery()
  const usageData = usageQuery.data
  const usageInitialLoading = usageQuery.isPending && usageData === undefined

  function refreshAll() {
    if (!teamId) return
    invalidateTeamBillingCache(queryClient, teamId)
  }

  const searchParams = new URLSearchParams(
    location.searchStr.startsWith('?') ? location.searchStr.slice(1) : location.searchStr,
  )
  const pendingPurchase = peekPurchaseReturn()

  const hasUnsettledBillingState = Boolean(
    pastDueSubscription
      || subscriptions?.some(
        (sub) =>
          Boolean(
            sub.active_upgrade_invoice_id?.trim() || sub.active_renewal_invoice_id?.trim(),
          )
          || sub.status === 'SUBSCRIPTION_STATUS_PROVISIONING'
          || sub.status === 'SUBSCRIPTION_STATUS_PENDING_ACTIVATION',
      )
      || searchParams.get('setup_mandate_id')
      || searchParams.get('intent_id')
      || searchParams.get('subscription_invoice_id')
      || (pendingPurchase && pendingPurchase.teamId === teamId),
  )

  const mandateQuery = parseSettingsHash(location.hash, location.searchStr)?.section === 'billing'
    ? location.searchStr
    : ''
  useSetupMandateReturn({
    query: mandateQuery,
    boundTeamId: boundPurchaseTeam(mandateQuery),
    onTeamUnavailable: () => toast.error(m.billing_checkoutReturn_teamUnavailable()),
    teamId,
    canManageBilling,
    locale,
    onConfirmed: refreshAll,
    onOutcome: (outcome, _res, resolvedTeamId) => {
      if (outcome.kind === 'mandate-failed') {
        toast.error(m.errors_PAYMENT_METHOD_SETUP_FAILED())
        return
      }
      if (outcome.kind === 'mandate-incomplete') {
        toast.error(m.errors_PAYMENT_METHOD_SETUP_INCOMPLETE())
        return
      }
      if (outcome.kind === 'saved-retry-unverified') {
        toast.info(m.billing_checkoutReturn_unverified())
        return
      }
      if (outcome.kind === 'saved-retry-skipped') {
        toast.info(m.billing_paymentMethods_savedButRetrySkipped())
        return
      }
      if (outcome.kind === 'saved-retry-failed') {
        toast.error(
          m.billing_paymentMethods_savedButRetryFailed({
            reason: resolvePaymentDeclineMessage(outcome.failureCode, createPaymentDeclineT()),
          }),
        )
        return
      }
      if (outcome.kind === 'saved-retry-action') {
        toast.info(m.billing_changePlan_actionRequiredHint())
        return
      }
      if (outcome.kind === 'saved-retry-processing') {
        toast.info(m.billing_checkoutReturn_stillProcessing())
        return
      }

      toast.success(
        outcome.kind === 'saved-and-paid'
          ? m.billing_pastDue_paidToast()
          : m.billing_paymentMethods_savedToast(),
      )

      if (outcome.kind === 'saved') {
        const pending = peekPurchaseReturn()
        if (pending && pending.teamId === resolvedTeamId
          && (pending.mandateId === searchParams.get('setup_mandate_id')
            || (!pending.mandateId && !pending.intentId && searchParams.get('flow') === 'subscription'))) {
          if (pending.mandateId && pending.invoiceId) {
            router.history.replace(buildBillingCheckoutReturnPath({
              teamId: resolvedTeamId,
              subscriptionInvoiceId: pending.invoiceId,
              flow: 'subscription',
            }))
            return true
          }
          clearPurchaseReturn()
          const teams = teamsQuery.data ?? []
          if (
            resolvedTeamId !== teamId
            && teams.some((item) => item.team_id === resolvedTeamId)
          ) {
            setCurrentTeamId(resolvedTeamId)
          }
          router.history.replace(pending.path)
          return true
        }
      }
    },
    onError: (err) => {
      toastApiError(err, m.billing_paymentMethods_setupFailed())
    },
    onStripQuery: (keys) => {
      const current = router.state.location
      const parsedHash = parseSettingsHash(current.hash, current.searchStr)
      if (parsedHash?.section !== 'billing') return
      const nextParams = new URLSearchParams(
        current.searchStr.startsWith('?') ? current.searchStr.slice(1) : current.searchStr,
      )
      let changed = false
      for (const key of keys) {
        if (nextParams.has(key)) {
          nextParams.delete(key)
          changed = true
        }
      }
      if (!changed) return
      const nextSearch = nextParams.toString()
      const nextHash = current.hash
        ? (current.hash.startsWith('#') ? current.hash : `#${current.hash}`)
        : ''
      const nextHref = `${current.pathname}${nextSearch ? `?${nextSearch}` : ''}${nextHash}`
      router.history.replace(nextHref)
    },
  })

  useBillingLiveRefresh({ includeSubscriptionSlices: hasUnsettledBillingState })

  const nativeBack = native ? () => {
    setSetupDialogOpen(false)
    setPage('overview')
  } : undefined
  const sections = native ? {
    pastDue: pastDueSubscription && settings.group(undefined,
      settings.info(m.billing_pastDue_title(), pastDueDescription(pastDueSubscription, locale, m)),
      canManageBilling && settings.action('pay', m.billing_pastDue_payNowAction(), () => setPayOpen(true), { tone: 'primary' })),
    links: settings.group(undefined,
      settings.action('balance', m.billing_sections_balance(), () => setPage('balance'), { tone: 'link' }),
      canManageBilling && settings.action('payment', m.billing_sections_paymentMethods(), () => setPage('payment'), { tone: 'link' }),
      canManageBilling && settings.action('profile', m.billing_billingProfile_sectionTitle(), () => setPage('billing-profile'), { tone: 'link' }),
      canManageBilling && settings.action('invoices', m.billing_invoices_sectionTitle(), () => setPage('invoices'), { tone: 'link' })),
  } : undefined

  const overview = (
    <BillingOverviewCards
      nativeSections={sections}
      subscriptions={subscriptions}
      subscriptionsInitialLoading={subscriptionsInitialLoading}
      subscriptionsError={subscriptionsQuery.error}
      primarySubscription={primarySubscription}
      platformSubscription={platformSubscription}
      usageData={usageData}
      usageInitialLoading={usageInitialLoading}
      usageError={usageQuery.error}
      walletCurrency={wallet?.currency}
      canManageBilling={canManageBilling}
      onPlanDisplayNameChange={setOverviewPlanDisplayName}
      onRequestCancel={() => setCancelDialogOpen(true)}
      onRequestResumeSetup={() => setSetupDialogOpen(true)}
      onRetrySubscriptions={() => {
        void subscriptionsQuery.refetch()
      }}
    />
  )
  const balance = (
    <BillingBalanceSection
      nativeBack={nativeBack}
      wallet={wallet}
      walletInitialLoading={walletInitialLoading}
      walletError={walletQuery.error}
      usageData={usageData}
      usageInitialLoading={usageInitialLoading}
      usageError={usageQuery.error}
      canManageBilling={canManageBilling}
    />
  )
  const methods = (
    <PaymentMethodsSection
      nativeBack={nativeBack}
      enabled={canManageBilling}
      pastDueSubscription={pastDueSubscription}
      setupDialogOpen={setupDialogOpen}
      onSetupDialogOpenChange={setSetupDialogOpen}
      onUpdated={refreshAll}
    />
  )
  const profile = (
    <BillingProfileSection nativeBack={nativeBack} enabled={canManageBilling} />
  )
  const invoices = (
    <InvoicesSection nativeBack={nativeBack} enabled={canManageBilling} />
  )
  const cancel = (
    <SubscriptionCancelDialog
      open={cancelDialogOpen}
      onOpenChange={setCancelDialogOpen}
      subscription={cancelDialogSubscription}
      planName={cancelPlanName}
      onUpdated={refreshAll}
    />
  )

  if (native) {
    if (cancelDialogOpen && canManageBilling) return cancel
    if (payOpen && pastDueSubscription && canManageBilling) {
      return (
        <PastDuePayDialog open onOpenChange={setPayOpen} subscription={pastDueSubscription} onSettled={refreshAll} />
      )
    }
    if (page === 'balance') return balance
    if (canManageBilling) {
      if (page === 'payment' || setupDialogOpen) return methods
      if (page === 'billing-profile') return profile
      if (page === 'invoices') return invoices
    }
    return overview
  }

  return (
    <div className="space-y-6">
      <PastDueBanner
        subscription={primarySubscription}
        canManage={canManageBilling}
        onRequestCancel={() => setCancelDialogOpen(true)}
        onSettled={refreshAll}
      />
      {overview}
      {balance}
      {methods}
      {profile}
      {invoices}
      {cancel}
    </div>
  )
}

export const BillingSettingsPage = UsageBillingSection
