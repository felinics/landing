import { useEffect, useRef } from 'react'
import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import {
  getBotsByBotIdTokenUsage,
  getWorkspaceResourceUsage,
  type HandlersDailyTokenUsage,
  type HandlersModelTokenUsage,
  type HandlersTokenUsageResponse,
} from '@memohai/sdk'
import {
  capabilitiesKeys,
  fetchServerCapabilities,
} from '../account/capabilities.queries'
import {
  canManageTeamRole,
  useTeamsQuery,
} from '../account/teams.queries'
import { botKeys } from '../bots/bots.queries'
import { appQueryClient } from '../sync/query-client'
import {
  dataPlaneTeamHeaders,
  getCurrentTeamId,
  hasWorkspaceScope,
  sdkClient,
  useCurrentTeamId,
} from '../transport/client'
import { shouldPreserveIdempotencyKeyOnError } from '../transport/errors'
import { platformJsonOrNull } from '../transport/platform'
import { pickPrimarySubscription, planNameOf } from './billing-formatters'
import type {
  ConfirmPaymentMethodSetupResult,
  PaymentIntent,
  SandboxMetricsUsage,
  SetupConfirmationOutcome,
} from './billing-models'
import {
  billingKeys,
  confirmPaymentMethodSetup,
  fetchPaymentIntent,
  fetchSubscriptions,
  invalidateTeamBillingCache,
  isPaymentIntentSettled,
  useSubscriptionsQuery,
} from './billing.queries'
import { resolveSetupConfirmation } from './checkout-settlement'
import { isHostedRedirectDescriptor, performHostedCheckoutRedirect } from './checkout-handoff'
import {
  buildBillingCheckoutReturnPath,
  hasNegativeCheckoutReturnHint,
  parsePaymentMethodSetupReturnQuery,
  resolveBillingReturnTeam,
  pickManagedSubscription,
  pickPlatformBillingSubscription,
} from './subscription-helpers'

const MEMOH_NAMESPACE = 'memoh'

// ─── Plan Name & Sandbox Resource Metrics ───

export async function fetchPlanName(teamId: string, subscriptionId: string): Promise<string> {
  const resolvedTeamId = (teamId ?? '').trim() || getCurrentTeamId()
  const subscriptions = await fetchSubscriptions({
    namespace: MEMOH_NAMESPACE,
    includeHistory: false,
    teamId: resolvedTeamId,
  })
  const current = pickPrimarySubscription(subscriptions)
  return current?.subscription_id === subscriptionId ? planNameOf(current) : ''
}

export async function fetchSandboxMetrics(
  teamId?: string,
  signal?: AbortSignal,
): Promise<SandboxMetricsUsage | null> {
  const resolvedTeamId = (teamId ?? '').trim() || getCurrentTeamId()
  if (!resolvedTeamId) return null

  const capabilities = await appQueryClient
    .ensureQueryData({
      queryKey: capabilitiesKeys.ping(resolvedTeamId),
      queryFn: ({ signal: pingSignal }) => fetchServerCapabilities(pingSignal, resolvedTeamId),
      staleTime: 5 * 60_000,
    })
    .catch(() => null)
  if (!capabilities?.cloudRuntime || signal?.aborted) return null

  const [profile, resourceUsageResult] = await Promise.all([
    platformJsonOrNull<{ effective_claims?: { claims?: Record<string, unknown> } }>(
      `/subscription/entitlements/${MEMOH_NAMESPACE}`,
      { signal },
      { teamId: resolvedTeamId },
    ),
    getWorkspaceResourceUsage({
      client: sdkClient,
      headers: { 'X-Team-ID': resolvedTeamId },
      signal,
      throwOnError: false,
    }),
  ])
  if (resourceUsageResult.error && resourceUsageResult.response?.status !== 404) {
    throw resourceUsageResult.error
  }
  const usage = resourceUsageResult.response?.status === 404 ? undefined : resourceUsageResult.data
  const used = (value: unknown, divisor: number): number | undefined => {
    if (typeof value !== 'number' && (typeof value !== 'string' || !value.trim())) return undefined
    const n = Number(value)
    return Number.isSafeInteger(n) && n >= 0 ? n / divisor : undefined
  }
  if (!profile) return null

  const claims = profile.effective_claims?.claims ?? {}
  const capacity = (key: string, divisor: number): number | undefined => {
    const raw = claims[key]
    if (typeof raw !== 'number' && (typeof raw !== 'string' || !raw.trim())) return undefined
    const value = Number(raw)
    return Number.isSafeInteger(value) && value >= 0 ? value / divisor : undefined
  }

  return {
    metrics: [
      { key: 'cpu', used: used(usage?.cpu_millicores, 1000), quota: capacity('max_cpu_milli', 1000) },
      {
        key: 'disk',
        used: usage?.storage_complete === true ? used(usage.storage_bytes, 1024 ** 3) : undefined,
        quota: capacity('max_storage_bytes', 1024 ** 3),
      },
      {
        key: 'memory',
        used: used(usage?.memory_bytes, 1024 ** 3),
        quota: capacity('max_memory_bytes', 1024 ** 3),
      },
    ],
  }
}

export function useSandboxMetricsQuery(options: { enabled?: boolean; teamId?: string } = {}) {
  const { teamId: activeTeamId } = useCurrentTeamId()
  const teamId = options.teamId ?? activeTeamId
  return useQuery({
    queryKey: billingKeys.sandboxMetrics(teamId),
    queryFn: ({ signal }) => fetchSandboxMetrics(teamId, signal),
    enabled: (options.enabled ?? true) && Boolean(teamId),
  })
}

// ─── Bot Token Usage (Summary / Daily / Records) ───

export type BotTokenUsageSessionType = 'chat' | 'discuss' | 'acp_agent' | 'schedule' | 'memory'

export interface BotTokenUsageParams {
  botId: string
  from: string
  to: string
  modelId?: string
  sessionType?: BotTokenUsageSessionType | string
  enabled?: boolean
  teamId?: string
}

export interface BotTokenUsageSummary {
  totalInputTokens: number
  totalOutputTokens: number
  totalCacheReadTokens: number
  totalReasoningTokens: number
  totalTokens: number
  byModel: HandlersModelTokenUsage[]
  raw: HandlersTokenUsageResponse
}

export interface BotTokenUsageDaily {
  chat: HandlersDailyTokenUsage[]
  discuss: HandlersDailyTokenUsage[]
  acp_agent: HandlersDailyTokenUsage[]
  schedule: HandlersDailyTokenUsage[]
  memory: HandlersDailyTokenUsage[]
  byModel: HandlersModelTokenUsage[]
  raw: HandlersTokenUsageResponse
}

export interface BotTokenUsageRecordsParams extends BotTokenUsageParams {
  limit?: number
  offset?: number
}

async function fetchBotTokenUsage(
  params: {
    botId: string
    from: string
    to: string
    modelId?: string
    sessionType?: string
    teamId: string
  },
  signal?: AbortSignal,
): Promise<HandlersTokenUsageResponse> {
  const { data } = await getBotsByBotIdTokenUsage({
    client: sdkClient,
    path: { bot_id: params.botId },
    query: {
      from: params.from,
      to: params.to,
      model_id: params.modelId || undefined,
      session_type: params.sessionType || undefined,
    },
    headers: dataPlaneTeamHeaders(params.teamId),
    signal,
    throwOnError: true,
  })
  return data
}

function summarizeTokenUsage(raw: HandlersTokenUsageResponse): BotTokenUsageSummary {
  const buckets: HandlersDailyTokenUsage[][] = [
    raw.chat ?? [],
    raw.discuss ?? [],
    raw.acp_agent ?? [],
    raw.schedule ?? [],
    raw.memory ?? [],
  ]
  let totalInputTokens = 0
  let totalOutputTokens = 0
  let totalCacheReadTokens = 0
  let totalReasoningTokens = 0

  for (const series of buckets) {
    for (const day of series) {
      totalInputTokens += day.input_tokens ?? 0
      totalOutputTokens += day.output_tokens ?? 0
      totalCacheReadTokens += day.cache_read_tokens ?? 0
      totalReasoningTokens += day.reasoning_tokens ?? 0
    }
  }

  return {
    totalInputTokens,
    totalOutputTokens,
    totalCacheReadTokens,
    totalReasoningTokens,
    totalTokens: totalInputTokens + totalOutputTokens,
    byModel: raw.by_model ?? [],
    raw,
  }
}

export function useBotTokenUsageSummaryQuery(params: BotTokenUsageParams) {
  const { teamId: activeTeamId } = useCurrentTeamId()
  const teamId = params.teamId ?? activeTeamId
  const botId = params.botId.trim()
  const modelId = params.modelId?.trim() || undefined
  const sessionType = params.sessionType?.trim() || undefined
  const query = {
    from: params.from,
    to: params.to,
    ...(modelId ? { model_id: modelId } : {}),
    ...(sessionType ? { session_type: sessionType } : {}),
  }

  return useQuery({
    queryKey: botKeys.tokenUsage(teamId, botId, query),
    queryFn: ({ signal }) =>
      fetchBotTokenUsage(
        {
          botId,
          from: params.from,
          to: params.to,
          modelId,
          sessionType,
          teamId,
        },
        signal,
      ),
    select: summarizeTokenUsage,
    enabled:
      (params.enabled ?? true)
      && Boolean(botId)
      && Boolean(params.from)
      && Boolean(params.to)
      && hasWorkspaceScope(teamId),
  })
}

export function useBotTokenUsageDailyQuery(params: BotTokenUsageParams) {
  const { teamId: activeTeamId } = useCurrentTeamId()
  const teamId = params.teamId ?? activeTeamId
  const botId = params.botId.trim()
  const modelId = params.modelId?.trim() || undefined
  const sessionType = params.sessionType?.trim() || undefined
  const query = {
    from: params.from,
    to: params.to,
    ...(modelId ? { model_id: modelId } : {}),
    ...(sessionType ? { session_type: sessionType } : {}),
  }

  return useQuery({
    queryKey: botKeys.tokenUsage(teamId, botId, query),
    queryFn: ({ signal }) =>
      fetchBotTokenUsage(
        {
          botId,
          from: params.from,
          to: params.to,
          modelId,
          sessionType,
          teamId,
        },
        signal,
      ),
    select: (raw): BotTokenUsageDaily => ({
      chat: raw.chat ?? [],
      discuss: raw.discuss ?? [],
      acp_agent: raw.acp_agent ?? [],
      schedule: raw.schedule ?? [],
      memory: raw.memory ?? [],
      byModel: raw.by_model ?? [],
      raw,
    }),
    enabled:
      (params.enabled ?? true)
      && Boolean(botId)
      && Boolean(params.from)
      && Boolean(params.to)
      && hasWorkspaceScope(teamId),
  })
}

// ─── Settlement Polling Helpers ───

export async function pollPaymentIntentSettled(options: {
  intentId: string
  teamId?: string
  timeoutMs?: number
  initialIntervalMs?: number
  maxIntervalMs?: number
  isCancelled?: () => boolean
}): Promise<PaymentIntent | null> {
  const intentId = options.intentId.trim()
  if (!intentId) return null
  const teamId = options.teamId ?? getCurrentTeamId()
  const deadline = Date.now() + (options.timeoutMs ?? 12_000)
  let intervalMs = Math.max(1, options.initialIntervalMs ?? 500)
  const maxIntervalMs = Math.max(intervalMs, options.maxIntervalMs ?? 2_500)
  let lastIntent: PaymentIntent | null = null

  while (!options.isCancelled?.()) {
    try {
      const intent = await fetchPaymentIntent(intentId, teamId)
      if (options.isCancelled?.()) return null
      lastIntent = intent
      if (isPaymentIntentSettled(intent.status)) {
        return intent
      }
    } catch (err) {
      if (options.isCancelled?.()) return null
      if (!shouldPreserveIdempotencyKeyOnError(err)) {
        return lastIntent
      }
    }
    const remainingMs = deadline - Date.now()
    if (remainingMs <= 0) break
    await new Promise((resolve) => setTimeout(resolve, Math.min(intervalMs, remainingMs)))
    intervalMs = Math.min(maxIntervalMs, Math.round(intervalMs * 1.5))
  }
  return lastIntent
}

// ─── Role & Subscription Convenience Hooks ───

/**
 * Resolves whether the current user can manage billing/subscriptions for the
 * target workspace (`OWNER` or `ADMIN`). Returns `false` while the team roster
 * is still loading, failed, or does not contain the target team to avoid 403
 * bursts for non-admin members.
 */
export function useCanManageBilling(teamId?: string): boolean {
  const { teamId: activeTeamId } = useCurrentTeamId()
  const resolvedTeamId = (teamId ?? '').trim() || activeTeamId
  const teamsQuery = useTeamsQuery({ enabled: Boolean(resolvedTeamId) })
  if (!resolvedTeamId || teamsQuery.isPending || teamsQuery.isError) return false
  const matchedTeam = teamsQuery.data?.find((item) => item.team_id === resolvedTeamId)
  return canManageTeamRole(matchedTeam?.role)
}

export function useSubscriptionBilling(options: { enabled?: boolean; teamId?: string } = {}) {
  const query = useSubscriptionsQuery({
    namespace: MEMOH_NAMESPACE,
    includeHistory: true,
    enabled: options.enabled,
    teamId: options.teamId,
  })
  const subscriptions = query.data ?? []
  const primarySubscription = pickPrimarySubscription(subscriptions)
  const platformSubscription = pickPlatformBillingSubscription(subscriptions)
  const managedSubscription = pickManagedSubscription(subscriptions)

  return {
    query,
    subscriptions,
    primarySubscription,
    platformSubscription,
    managedSubscription,
    platformManaged: Boolean(platformSubscription),
    managed: Boolean(managedSubscription),
    ready: query.data !== undefined && !query.isError,
    error: query.error,
    isFetching: query.isFetching,
    refetch: query.refetch,
  }
}

// ─── Visibility-Aware Live Billing Refresh ───

export const BILLING_LIVE_POLL_INTERVAL_MS = 10_000
const BILLING_LIVE_FOCUS_MIN_ELAPSED_MS = 2_000

export interface UseBillingLiveRefreshOptions {
  enabled?: boolean
  teamId?: string
  intervalMs?: number
  minFocusElapsedMs?: number
  /** Also refresh subscriptions & invoices when an unsettled checkout/past-due/upgrade is present. */
  includeSubscriptionSlices?: boolean
}

function refreshLiveBillingSlices(
  queryClient: QueryClient,
  teamId: string,
  includeSubscriptionSlices: boolean,
) {
  if (!teamId) return
  const tasks = [
    queryClient.invalidateQueries({ queryKey: billingKeys.wallet(teamId) }),
    queryClient.invalidateQueries({ queryKey: billingKeys.llmUsage(teamId) }),
    queryClient.invalidateQueries({ queryKey: billingKeys.transactionsLatest(teamId) }),
    queryClient.invalidateQueries({ queryKey: billingKeys.promoCreditsFirstPage(teamId) }),
  ]
  if (includeSubscriptionSlices) {
    tasks.push(
      queryClient.invalidateQueries({ queryKey: billingKeys.subscriptionsRoot(teamId) }),
      queryClient.invalidateQueries({ queryKey: billingKeys.invoicesRoot(teamId) }),
    )
  }
  void Promise.allSettled(tasks)
}

export function useBillingLiveRefresh(options: UseBillingLiveRefreshOptions = {}): void {
  const queryClient = useQueryClient()
  const { teamId: activeTeamId } = useCurrentTeamId()
  const teamId = (options.teamId ?? '').trim() || activeTeamId
  const enabled = options.enabled ?? true
  const intervalMs = options.intervalMs ?? BILLING_LIVE_POLL_INTERVAL_MS
  const minFocusElapsedMs = options.minFocusElapsedMs ?? BILLING_LIVE_FOCUS_MIN_ELAPSED_MS
  const includeSubscriptionSlices = Boolean(options.includeSubscriptionSlices)

  useEffect(() => {
    if (!enabled || !teamId) return

    let lastRefreshAt = Date.now()
    let pollTimer: ReturnType<typeof setInterval> | undefined

    const isDocumentVisible = () =>
      typeof document === 'undefined' || document.visibilityState !== 'hidden'

    const stopTimer = () => {
      if (pollTimer !== undefined) {
        clearInterval(pollTimer)
        pollTimer = undefined
      }
    }

    const triggerLiveRefresh = () => {
      lastRefreshAt = Date.now()
      refreshLiveBillingSlices(queryClient, teamId, includeSubscriptionSlices)
    }

    const startTimer = () => {
      stopTimer()
      if (!isDocumentVisible()) return
      pollTimer = setInterval(() => {
        if (!isDocumentVisible()) {
          stopTimer()
          return
        }
        triggerLiveRefresh()
      }, intervalMs)
    }

    const onVisibilityOrFocus = () => {
      if (!isDocumentVisible()) {
        stopTimer()
        return
      }
      if (Date.now() - lastRefreshAt >= minFocusElapsedMs) {
        triggerLiveRefresh()
      }
      startTimer()
    }

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibilityOrFocus)
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('focus', onVisibilityOrFocus)
    }

    startTimer()

    return () => {
      stopTimer()
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibilityOrFocus)
      }
      if (typeof window !== 'undefined') {
        window.removeEventListener('focus', onVisibilityOrFocus)
      }
    }
  }, [enabled, includeSubscriptionSlices, intervalMs, minFocusElapsedMs, queryClient, teamId])
}

// ─── Hosted Setup Mandate Return Hook ───

export const SETUP_MANDATE_QUERY_KEYS = [
  'setup_mandate_id',
  'set_as_default',
  'retry_open_invoice',
  'session_id',
  'flow',
  'team_id',
  'redirect_status',
  'setup_intent',
  'setup_intent_client_secret',
] as const

export interface UseSetupMandateReturnOptions {
  /** Parsed query object or raw search string containing `setup_mandate_id`. */
  query: Record<string, unknown> | string | URLSearchParams
  teamId?: string
  boundTeamId?: string | null
  onTeamUnavailable?: () => void
  canManageBilling?: boolean
  locale?: string
  onConfirmed?: (result: ConfirmPaymentMethodSetupResult, outcome: SetupConfirmationOutcome) => void
  onOutcome?: (
    outcome: SetupConfirmationOutcome,
    result: ConfirmPaymentMethodSetupResult,
    teamId: string,
  ) => boolean | void
  onError?: (error: unknown) => void
  onStripQuery?: (keys: readonly string[]) => void
}

function queryInputToRecord(
  input: Record<string, unknown> | string | URLSearchParams,
): Record<string, unknown> {
  if (typeof input === 'string' || input instanceof URLSearchParams) {
    const params =
      typeof input === 'string'
        ? new URLSearchParams(input.startsWith('?') ? input.slice(1) : input)
        : input
    const out: Record<string, string> = {}
    for (const [k, v] of params.entries()) {
      if (out[k] === undefined) out[k] = v
    }
    return out
  }
  return input
}

/**
 * Handles return redirects from hosted payment-method setup sessions
 * (`?setup_mandate_id=...`), confirming the mandate and triggering any
 * 3DS/open-invoice retry redirect cleanly.
 */
export function useSetupMandateReturn(options: UseSetupMandateReturnOptions): void {
  const queryClient = useQueryClient()
  const { teamId: activeTeamId } = useCurrentTeamId()
  const teamsQuery = useTeamsQuery()
  const lastConfirmedMandateIdRef = useRef('')
  const mountedRef = useRef(false)

  const queryRecord = queryInputToRecord(options.query)
  const parsed = parsePaymentMethodSetupReturnQuery(queryRecord)
  const mandateId = parsed?.mandateId ?? ''
  const setAsDefault = parsed?.setAsDefault ?? true
  // Old links may opt out explicitly. New returns identify the flow only.
  // Confirmation still requires the tab's consent and a fresh matching quote.
  const retryOpenInvoice = parsed?.flow.toLowerCase() === 'past-due'
    && (queryRecord.retry_open_invoice === undefined || parsed.retryOpenInvoice)
    && !hasNegativeCheckoutReturnHint(queryRecord)

  const target = resolveBillingReturnTeam(options.query, teamsQuery.data ?? [], options.boundTeamId)
  const resolvedTeamId = target?.team_id ?? ''
  const currentTeamId = options.teamId?.trim() || activeTeamId
  const allowed = teamsQuery.isSuccess && Boolean(resolvedTeamId)
    && resolvedTeamId === currentTeamId
    && canManageTeamRole(target?.role)
    && (options.canManageBilling ?? true)
  const latestRef = useRef({ options, mandateId, resolvedTeamId, allowed })
  useEffect(() => {
    latestRef.current = { options, mandateId, resolvedTeamId, allowed }
  })

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  useEffect(() => {
    if (!mandateId || mandateId === lastConfirmedMandateIdRef.current) return
    if (teamsQuery.isPending) return
    lastConfirmedMandateIdRef.current = mandateId

    if (!allowed) {
      latestRef.current.options.onTeamUnavailable?.()
      latestRef.current.options.onStripQuery?.(SETUP_MANDATE_QUERY_KEYS)
      return
    }

    // A late mandate must not redirect or strip a newer checkout's parameters.
    const isCurrent = () => mountedRef.current
      && latestRef.current.allowed
      && latestRef.current.mandateId === mandateId
      && latestRef.current.resolvedTeamId === resolvedTeamId

    let navigatedAway = false

    void (async () => {
      try {
        const res = await confirmPaymentMethodSetup(
          {
            mandateId,
            setAsDefault,
            retryOpenInvoice,
            fromRedirect: true,
          },
          resolvedTeamId,
        )
        invalidateTeamBillingCache(queryClient, resolvedTeamId)
        if (!isCurrent()) return

        const outcome = await resolveSetupConfirmation(res, retryOpenInvoice, resolvedTeamId, isCurrent)
        if (!isCurrent()) return
        if (
          outcome.kind === 'saved-retry-action' && res.verifiedRetry
          && res.retry_intent?.checkout
          && isHostedRedirectDescriptor(res.retry_intent.checkout)
        ) {
          latestRef.current.options.onConfirmed?.(res, outcome)
          navigatedAway = true
          await performHostedCheckoutRedirect(res.retry_intent.checkout, {
            locale: latestRef.current.options.locale,
            returnPath: buildBillingCheckoutReturnPath({
              teamId: resolvedTeamId,
              intentId: res.verifiedRetry.intentId,
              subscriptionInvoiceId: res.verifiedRetry.invoiceId,
              flow: 'past-due',
            }),
            isCancelled: () => !isCurrent(),
          })
          return
        }

        if (outcome.kind !== 'mandate-failed' && outcome.kind !== 'mandate-incomplete') {
          latestRef.current.options.onConfirmed?.(res, outcome)
        }
        const navigatedByOutcome =
          latestRef.current.options.onOutcome?.(outcome, res, resolvedTeamId) === true
        if (navigatedByOutcome) {
          navigatedAway = true
        }
      } catch (err) {
        if (isCurrent()) {
          latestRef.current.options.onError?.(err)
        }
      } finally {
        if (isCurrent() && !navigatedAway) {
          latestRef.current.options.onStripQuery?.(SETUP_MANDATE_QUERY_KEYS)
        }
      }
    })()
  }, [
    allowed,
    mandateId,
    queryClient,
    resolvedTeamId,
    retryOpenInvoice,
    setAsDefault,
    teamsQuery.isPending,
  ])
}
