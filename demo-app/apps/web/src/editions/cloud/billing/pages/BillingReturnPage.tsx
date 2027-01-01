import { useQueryClient } from '@tanstack/react-query'
import { useRouter } from '@tanstack/react-router'
import {
  Button,
  CalloutBanner,
  InlineCopyText,
  InlineLoadingRow,
  SurfaceCard,
  TargetScope,
  useUiPageTarget,
  cn,
} from '@memohai/ui'
import { CheckCircle2, Clock } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import {
  BILLING_PAGE_PATH,
  canManageTeamRole,
  getCurrentTeamId,
  hasApiErrorCorrelation,
  hasPositiveCheckoutReturnHint,
  invalidateTeamBillingCache,
  parsePaymentMethodSetupReturnQuery,
  setCurrentTeamId,
  resolveBillingReturnTeam,
  useTeamsQuery,
  type TeamSummary,
} from '@/data'
import { useMessages } from '@/infra/i18n'
import { ErrorCorrelation } from '@/shared/errors'
import { buildSettingsHash, usePageSearch } from '@/shared/routing'
import { useTargetOrchestrator } from '@/shared/targets'
import { boundPurchaseTeam, clearPurchaseReturn, isExplicitCancelQuery, matchingPurchaseReturn, parseCheckoutReturn } from '../checkout-return'
import { PlanUpgradedDialog } from '../components/PlanUpgradedDialog'
import { resolveBillingErrorMessage } from '../utils'
import { useCheckoutReturnPolling } from './useCheckoutReturnPolling'

function parseQueryRecord(searchStr: string): Record<string, string> {
  const params = new URLSearchParams(searchStr.startsWith('?') ? searchStr.slice(1) : searchStr)
  const record: Record<string, string> = {}
  for (const [key, value] of params.entries()) {
    if (record[key] === undefined) {
      record[key] = value.trim()
    }
  }
  return record
}

function buildPreservedSetupMandateTarget(searchStr: string, fallbackPath: string): string {
  const raw = searchStr.startsWith('?') ? searchStr.slice(1) : searchStr
  if (!raw) return fallbackPath
  return `/?${raw}${buildSettingsHash('billing')}`
}

interface BillingReturnSessionProps {
  readonly searchStr: string
  readonly resolvedTeamContext: string
  readonly teams: readonly TeamSummary[]
}

export function BillingReturnPage() {
  const m = useMessages()
  const router = useRouter()
  const searchStr = usePageSearch('/billing/return')
  const teamsQuery = useTeamsQuery()
  if (searchStr === null) return null

  const teams = teamsQuery.data ?? []
  const query = parseQueryRecord(searchStr)
  const flow = query.flow?.toLowerCase()
  const subscription = flow === 'subscription' || flow === 'change-plan'
  const cancelledPurchase = isExplicitCancelQuery(query) && subscription && !query.intent_id
  const boundTeamId = boundPurchaseTeam(searchStr)
  const team = resolveBillingReturnTeam(searchStr, teams, boundTeamId)
  const needsTeam = teams.length === 0 || query.team_id !== undefined || boundTeamId !== undefined
    || query.setup_mandate_id || query.intent_id || query.subscription_invoice_id
    || (subscription && !cancelledPurchase) || (flow === 'past-due' && query.invoice_id)

  const needsAdmin = query.setup_mandate_id || query.intent_id || query.subscription_invoice_id
    || (query.invoice_id && (subscription || flow === 'past-due'))
  if (needsTeam && (teamsQuery.isPending || teamsQuery.isError || !team
    || (needsAdmin && !canManageTeamRole(team.role)))) {
    // An old card setup link may not carry a team. Open only a clean
    // billing page for inspection, never replay the mandate against a guess.
    const reviewTeams = teamsQuery.isSuccess && teams.length > 1 && query.setup_mandate_id
      && query.team_id === undefined && boundTeamId === undefined && !query.intent_id
      && !query.invoice_id && !query.subscription_invoice_id
      ? teams.filter((entry) => canManageTeamRole(entry.role))
      : []
    return (
      <div className="grid min-h-dvh place-items-center bg-page p-4 text-ink">
        <div className="w-full max-w-md">
          {teamsQuery.isPending ? <InlineLoadingRow>{m.common_loading()}</InlineLoadingRow> : (
            <SurfaceCard padding="lg">
              <div className="space-y-4">
                <h1 className="text-lg font-semibold">{m.billing_checkoutReturn_title()}</h1>
                <p role="alert">
                  {reviewTeams.length ? m.billing_checkoutReturn_unknownCardTeam() : m.billing_checkoutReturn_teamUnavailable()}
                </p>
                {reviewTeams.length > 0 && (
                  <div className="flex max-h-[40dvh] flex-col gap-2 overflow-auto">
                    {reviewTeams.map((entry) => (
                      <Button
                        key={entry.team_id}
                        variant="secondary"
                        className="shrink-0"
                        onClick={() => router.history.replace(
                          `/?team_id=${encodeURIComponent(entry.team_id)}${buildSettingsHash('billing')}`,
                        )}
                      >
                        <span className="truncate">{entry.name || entry.slug || entry.team_id}</span>
                        <span>{m.sidebar_billing()}</span>
                      </Button>
                    ))}
                  </div>
                )}
                {teamsQuery.isError ? (
                  <Button onClick={() => void teamsQuery.refetch()}>{m.common_retry()}</Button>
                ) : (
                  <Button onClick={() => router.history.replace('/')}>{m.common_returnHome()}</Button>
                )}
              </div>
            </SurfaceCard>
          )}
        </div>
      </div>
    )
  }
  return (
    <BillingReturnSession
      key={`${team?.team_id ?? ''}:${searchStr}`}
      searchStr={searchStr}
      resolvedTeamContext={team?.team_id ?? ''}
      teams={teams}
    />
  )
}

function BillingReturnSession({ searchStr, resolvedTeamContext, teams }: BillingReturnSessionProps) {
  const pageTarget = useUiPageTarget('billing.return')
  const m = useMessages()
  const router = useRouter()
  const targetOrchestrator = useTargetOrchestrator()
  const queryClient = useQueryClient()
  const query = parseQueryRecord(searchStr)
  const normalizedReturn = parseCheckoutReturn(searchStr, { consumeCancelReturn: false })
  const setupMandateReturn = parsePaymentMethodSetupReturnQuery(query)

  const intentId = query.intent_id || ''
  const queryInvoiceId = query.invoice_id || ''
  const subscriptionInvoiceId = query.subscription_invoice_id || ''
  const returnFlow = (query.flow || '').toLowerCase()
  const cancelled = isExplicitCancelQuery(query)
  const isTopupCancel = cancelled && returnFlow === 'topup'

  const isSetupMandateReturn = setupMandateReturn !== null
  const isPastDueReturn = !isSetupMandateReturn && returnFlow === 'past-due'
  const isPlatformSubscriptionReturn =
    !isSetupMandateReturn
    && !isPastDueReturn
    && (Boolean(subscriptionInvoiceId)
      || ((returnFlow === 'subscription' || returnFlow === 'change-plan') && (!cancelled || Boolean(intentId))))
  const isSubscriptionFlow = isPlatformSubscriptionReturn || isPastDueReturn
  const hasPositiveReturnHint = hasPositiveCheckoutReturnHint(query)
  const isIntentReturn =
    !isSetupMandateReturn
    && (Boolean(intentId)
      || isPlatformSubscriptionReturn
      || (isPastDueReturn && !cancelled && Boolean(subscriptionInvoiceId || queryInvoiceId)))
  const isCancelledReturn = !isSetupMandateReturn && !isIntentReturn && cancelled
  const isFallbackRedirect = !isSetupMandateReturn && !isIntentReturn && !isCancelledReturn

  const {
    confirmed,
    teamId,
    upgradedOpen,
    setUpgradedOpen,
    upgradedPlanName,
    upgradedQuota,
    topupPending,
    topupFailed,
    topupUnverified,
    topupStillProcessing,
    topupActionIncomplete,
    topupRawError,
    topupMessage,
    failedIntentId,
    isIntentSuccess,
    retryPollTopup,
  } = useCheckoutReturnPolling({
    intentId,
    queryInvoiceId,
    subscriptionInvoiceId,
    isIntentReturn,
    isPlatformSubscriptionReturn,
    isPastDueReturn,
    hasPositiveReturnHint,
    resolvedTeamContext,
  })

  const [openingBilling, setOpeningBilling] = useState(false)
  const [navRawError, setNavRawError] = useState<unknown>(null)
  const [navErrorMessage, setNavErrorMessage] = useState('')
  const navGenerationRef = useRef(0)

  useEffect(() => {
    return () => {
      navGenerationRef.current += 1
    }
  }, [])

  // Route 1: Setup mandate return -> forward to /?setup_mandate_id=...#settings/billing
  // so useSetupMandateReturn in UsageBillingSection confirms and strips query params.
  useEffect(() => {
    if (!isSetupMandateReturn) return
    const fallbackPath =
      normalizedReturn.kind === 'setup_mandate'
        ? normalizedReturn.redirectPath
        : BILLING_PAGE_PATH
    router.history.replace(buildPreservedSetupMandateTarget(searchStr, fallbackPath))
  }, [isSetupMandateReturn, normalizedReturn, router, searchStr])

  // Route 4: Bare /billing/return with no actionable query -> redirect to /#settings/billing.
  useEffect(() => {
    if (!isFallbackRedirect) return
    router.history.replace(BILLING_PAGE_PATH)
  }, [isFallbackRedirect, router])

  // A first lookup may race the payment provider creating the receipt.
  // Re-read only an identified payment. Never restart checkout to verify it.
  const canRecheck = topupStillProcessing || topupActionIncomplete
    || (topupUnverified && Boolean(intentId || subscriptionInvoiceId || queryInvoiceId))
  const hasPrimaryIntentAction =
    (isPlatformSubscriptionReturn && (confirmed || topupFailed || topupActionIncomplete))
    || canRecheck

  const pendingDisplayPaymentId = (failedIntentId || intentId).trim()

  async function resumePurchase() {
    if (openingBilling) return
    setOpeningBilling(true)
    setNavRawError(null)
    setNavErrorMessage('')
    try {
      const intent = matchingPurchaseReturn(resolvedTeamContext, intentId, subscriptionInvoiceId || queryInvoiceId)
      if (intent && intent.teamId === resolvedTeamContext) {
        clearPurchaseReturn()
        setCurrentTeamId(intent.teamId)
        router.history.replace(intent.path)
      } else {
        router.history.replace('/plans')
      }
    } catch (error) {
      setNavRawError(error)
      setNavErrorMessage(
        resolveBillingErrorMessage(error, m.billing_subscription_managementLoadFailed()),
      )
    } finally {
      setOpeningBilling(false)
    }
  }

  async function openBots() {
    if (openingBilling) return
    setOpeningBilling(true)
    setNavRawError(null)
    setNavErrorMessage('')
    const operation = navGenerationRef.current
    try {
      const targetTeamId = teamId
      if (targetTeamId && targetTeamId !== getCurrentTeamId()) {
        setCurrentTeamId(targetTeamId)
      }
      if (operation !== navGenerationRef.current) return
      targetOrchestrator?.invokeTarget({ target: 'workbench' })
    } catch (error) {
      if (operation !== navGenerationRef.current) return
      setNavRawError(error)
      setNavErrorMessage(resolveBillingErrorMessage(error, m.billing_checkoutReturn_confirmFailed()))
    } finally {
      if (operation === navGenerationRef.current) setOpeningBilling(false)
    }
  }

  async function openBilling() {
    if (openingBilling) return
    setOpeningBilling(true)
    setNavRawError(null)
    setNavErrorMessage('')
    const operation = navGenerationRef.current
    try {
      const targetTeamId = teamId
      if (targetTeamId) {
        invalidateTeamBillingCache(queryClient, targetTeamId)
      }
      const shouldSwitchTeam =
        Boolean(targetTeamId)
        && ((confirmed && Boolean(teamId))
          || (targetTeamId !== getCurrentTeamId()
            && teams.some((team) => team.team_id === targetTeamId)))
      if (shouldSwitchTeam && targetTeamId) {
        setCurrentTeamId(targetTeamId)
      }
      if (operation === navGenerationRef.current) {
        router.history.replace(BILLING_PAGE_PATH)
      }
    } catch (error) {
      if (operation !== navGenerationRef.current) return
      setNavRawError(error)
      setNavErrorMessage(
        resolveBillingErrorMessage(
          error,
          isPlatformSubscriptionReturn
            ? m.billing_checkoutReturn_confirmFailed()
            : m.billing_topUp_return_failedTitle(),
        ),
      )
    } finally {
      if (operation === navGenerationRef.current) setOpeningBilling(false)
    }
  }

  return (
    <TargetScope prefix="billing.return">
      <div {...pageTarget} className="flex min-h-dvh w-full items-center justify-center bg-page px-4 py-10 text-ink">
        <div className="w-full max-w-md">
          <SurfaceCard padding="lg">
            <div className="space-y-5">
              {isSetupMandateReturn ? (
                <>
                  <div className="space-y-1.5">
                    <h1 className="text-[18px] leading-snug font-semibold text-ink">
                      {m.billing_checkoutReturn_title()}
                    </h1>
                  </div>
                  <InlineLoadingRow>{m.common_loading()}</InlineLoadingRow>
                </>
              ) : isIntentReturn ? (
                <>
                  <div className="space-y-1.5">
                    {!topupPending && !topupFailed ? (
                      <div
                        className={cn(
                          'mb-2 inline-flex size-9 items-center justify-center rounded-full',
                          isIntentSuccess
                            ? 'bg-status-ok/14 text-status-ok'
                            : 'bg-selected text-ink-2',
                        )}
                        aria-hidden="true"
                      >
                        {isIntentSuccess ? (
                          <CheckCircle2 size={20} strokeWidth={1.75} />
                        ) : (
                          <Clock size={20} strokeWidth={1.75} />
                        )}
                      </div>
                    ) : null}
                    <h1 className="text-[18px] leading-snug font-semibold text-ink">
                      {m.billing_checkoutReturn_title()}
                    </h1>
                  </div>

                  {topupPending ? (
                    <InlineLoadingRow>
                      {isPlatformSubscriptionReturn
                        ? m.billing_checkoutReturn_confirming()
                        : m.billing_topUp_return_checking()}
                    </InlineLoadingRow>
                  ) : (
                    <>
                      {topupFailed || topupUnverified ? (
                        <CalloutBanner
                          tone="danger"
                          title={
                            isSubscriptionFlow
                              ? m.billing_checkoutReturn_confirmFailed()
                              : m.billing_topUp_return_failedTitle()
                          }
                          description={topupMessage}
                          details={
                            hasApiErrorCorrelation(topupRawError) ? (
                              <ErrorCorrelation error={topupRawError} compact />
                            ) : failedIntentId ? (
                              <div data-failed-payment-id="" className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[12px] text-ink-3">
                                <span className="shrink-0">
                                  {m.billing_topUp_return_paymentIdLabel()}
                                </span>
                                <InlineCopyText
                                  value={failedIntentId}
                                  truncate={false}
                                  copyLabel={`${m.common_copyErrorId()}: ${failedIntentId}`}
                                  copiedLabel={m.common_copied()}
                                >
                                  {failedIntentId}
                                </InlineCopyText>
                              </div>
                            ) : undefined
                          }
                        />
                      ) : topupActionIncomplete ? (
                        <CalloutBanner
                          tone="warning"
                          description={topupMessage}
                          details={
                            pendingDisplayPaymentId ? (
                              <div data-failed-payment-id="" className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[12px] text-ink-3">
                                <span className="shrink-0">
                                  {m.billing_topUp_return_paymentIdLabel()}
                                </span>
                                <InlineCopyText
                                  value={pendingDisplayPaymentId}
                                  truncate={false}
                                  copyLabel={`${m.common_copyErrorId()}: ${pendingDisplayPaymentId}`}
                                  copiedLabel={m.common_copied()}
                                >
                                  {pendingDisplayPaymentId}
                                </InlineCopyText>
                              </div>
                            ) : undefined
                          }
                        />
                      ) : (
                        <div className="space-y-3">
                          <p role="status" className="text-[13.5px] leading-relaxed text-ink-2">
                            {topupMessage}
                          </p>
                          {topupStillProcessing && pendingDisplayPaymentId ? (
                            <div className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[12px] text-ink-3">
                              <span className="shrink-0">
                                {m.billing_topUp_return_paymentIdLabel()}
                              </span>
                              <InlineCopyText
                                value={pendingDisplayPaymentId}
                                truncate={false}
                                copyLabel={`${m.common_copyErrorId()}: ${pendingDisplayPaymentId}`}
                                copiedLabel={m.common_copied()}
                              >
                                {pendingDisplayPaymentId}
                              </InlineCopyText>
                            </div>
                          ) : null}
                        </div>
                      )}

                      {navErrorMessage ? (
                        <CalloutBanner
                          tone="danger"
                          title={
                            isPlatformSubscriptionReturn
                              ? m.billing_checkoutReturn_confirmFailed()
                              : m.billing_topUp_return_failedTitle()
                          }
                          description={navErrorMessage}
                          details={
                            hasApiErrorCorrelation(navRawError) ? (
                              <ErrorCorrelation error={navRawError} compact />
                            ) : undefined
                          }
                        />
                      ) : null}

                      <div className="flex flex-col gap-2 pt-1">
                        {isPlatformSubscriptionReturn && confirmed ? (
                          <Button
                            variant="primary"
                            className="w-full"
                            loading={openingBilling}
                            onClick={() => {
                              void openBots()
                            }}
                          >
                            {m.billing_planChanged_viewBots()}
                          </Button>
                        ) : isPlatformSubscriptionReturn
                          && (topupFailed || topupActionIncomplete) ? (
                          <Button
                            variant="primary"
                            className="w-full"
                            loading={openingBilling}
                            onClick={() => {
                              void resumePurchase()
                            }}
                          >
                            {m.billing_plans_continuePurchase()}
                          </Button>
                        ) : canRecheck ? (
                          <Button
                            variant="primary"
                            className="w-full"
                            data-retry-poll-topup=""
                            onClick={retryPollTopup}
                          >
                            {m.billing_topUp_return_checkAgain()}
                          </Button>
                        ) : null}

                        <Button
                          variant={hasPrimaryIntentAction ? 'secondary' : 'primary'}
                          className="w-full"
                          loading={openingBilling}
                          data-open-billing=""
                          onClick={() => {
                            void openBilling()
                          }}
                        >
                          {isPlatformSubscriptionReturn && confirmed
                            ? m.billing_checkoutReturn_viewWorkspaceBilling()
                            : m.sidebar_billing()}
                        </Button>
                      </div>
                    </>
                  )}
                </>
              ) : isCancelledReturn ? (
                <>
                  <div className="space-y-1.5">
                    <h1 className="text-[18px] leading-snug font-semibold text-ink">
                      {m.billing_checkoutReturn_title()}
                    </h1>
                  </div>

                  {navErrorMessage ? (
                    <CalloutBanner
                      tone="danger"
                      title={
                        isTopupCancel
                          ? m.billing_topUp_return_failedTitle()
                          : m.billing_checkoutReturn_confirmFailed()
                      }
                      description={navErrorMessage}
                      details={
                        hasApiErrorCorrelation(navRawError) ? (
                          <ErrorCorrelation error={navRawError} compact />
                        ) : undefined
                      }
                    />
                  ) : (
                    <CalloutBanner
                      tone="neutral"
                      description={
                        isTopupCancel
                          ? m.billing_topUp_return_cancelled()
                          : m.billing_checkoutReturn_cancelled()
                      }
                    />
                  )}

                  <div className="flex flex-col gap-2 pt-1">
                    {!isTopupCancel ? (
                      <Button
                        variant="primary"
                        className="w-full"
                        loading={openingBilling}
                        onClick={() => {
                          void resumePurchase()
                        }}
                      >
                        {m.billing_plans_continuePurchase()}
                      </Button>
                    ) : null}
                    <Button
                      variant={isTopupCancel ? 'primary' : 'secondary'}
                      className="w-full"
                      loading={openingBilling}
                      data-open-billing=""
                      onClick={() => {
                        void openBilling()
                      }}
                    >
                      {m.sidebar_billing()}
                    </Button>
                  </div>
                </>
              ) : (
                <>
                  <div className="space-y-1.5">
                    <h1 className="text-[18px] leading-snug font-semibold text-ink">
                      {m.billing_checkoutReturn_title()}
                    </h1>
                  </div>
                  <InlineLoadingRow>{m.common_loading()}</InlineLoadingRow>
                </>
              )}
            </div>
          </SurfaceCard>
        </div>

        <PlanUpgradedDialog
          open={upgradedOpen}
          onOpenChange={setUpgradedOpen}
          planName={upgradedPlanName}
          after={upgradedQuota}
          onViewBots={() => {
            void openBots()
          }}
        />
      </div>
    </TargetScope>
  )
}
