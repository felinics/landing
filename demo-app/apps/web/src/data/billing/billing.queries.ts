import { onlineManager, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { getMessages } from '@/infra/i18n'
import { fetchCurrentUser } from '../account/auth.queries'
import { currentWorkspaceSessionKey, matchesWorkspaceActor, workspaceSessionKey } from '../account/workspace-session'
import { containerKeys } from '../bots/container.queries'
import { getCurrentTeamId, useCurrentTeamId } from '../transport/client'
import { isPlatformApiErrorReason, UserFacingError } from '../transport/errors'
import {
  clientPlatformError,
  platformJson,
  platformJsonOrNull,
  safeHttpsUrl,
} from '../transport/platform'
import { readV10Renewal } from '../upgrade/v10-to-v15/renewal-invoice'
import { pollUntil, type PollUntilOutcome } from '../sync/polling'
import { QUERY_KEY_HEADS } from '../sync/query-keys'
import { createScopedMutation } from '../sync/scoped-mutation'
import { isSubscriptionPausedAtPeriodEnd } from './billing-formatters'
import { extractEditableInvoiceProfile } from './billing-invoice-helpers'
import type {
  ActiveSubscriptionDiscount,
  BillingProfile,
  BillingSettings,
  BillingUsage,
  ChangeSubscriptionPlanInput,
  ChangeSubscriptionPlanResult,
  ClientCheckoutDescriptor,
  ConfirmPaymentMethodSetupInput,
  ConfirmPaymentMethodSetupResult,
  CreateSubscriptionCheckoutInput,
  CreateSubscriptionCheckoutResult,
  CreateWalletTopupInput,
  GetBillingProfileResponse,
  Invoice,
  InvoiceDocumentResponse,
  ListInvoicesResponse,
  ListMyPromoCreditsResponse,
  ListWalletTransactionsResponse,
  PayPastDueSubscriptionInvoiceInput,
  PayPastDueSubscriptionInvoiceResult,
  PaymentInstrument,
  PaymentIntent,
  PaymentIntentStatus,
  PaymentMethodSetupSessionResult,
  PaymentOptions,
  PreviewSubscriptionChangeInput,
  PreviewSubscriptionCheckoutInput,
  RedeemCodeResponse,
  StorefrontResponse,
  StorefrontSurface,
  Subscription,
  SubscriptionChangePreview,
  SubscriptionCheckoutPreview,
  TeamWallet,
  UpdateBillingSettingsInput,
  UpdateInvoiceBuyerInfoInput,
  UpdateInvoiceBuyerInfoResponse,
  UpsertBillingProfileInput,
  WalletTopup,
  WalletTransactionCategory,
} from './billing-models'
import { pastDueQuoteKey, takeSetupRetry } from './setup-retry'
import {
  BILLING_CHECKOUT_RETURN_PATH,
  isPastDueManageableSubscription,
  pickCancelableSubscription,
  renewalReviewKey,
  resolvePastDueInvoiceAmount,
  validQuotedAmount,
} from './subscription-helpers'

export const POST_SETTLEMENT_REFRESH_DELAYS_MS = [800, 2_000, 4_500] as const

const MEMOH_NAMESPACE = 'memoh'
const REVISION_PATTERN = /^\d+$/
const TERMINAL_PAYMENT_INTENT_STATUSES = new Set([
  'SUCCEEDED',
  'FAILED',
  'CANCELED',
  'CANCELLED',
  'EXPIRED',
  'PAYMENT_INTENT_STATUS_SUCCEEDED',
  'PAYMENT_INTENT_STATUS_FAILED',
  'PAYMENT_INTENT_STATUS_CANCELED',
  'PAYMENT_INTENT_STATUS_CANCELLED',
  'PAYMENT_INTENT_STATUS_EXPIRED',
])

export const billingKeys = {
  all: [QUERY_KEY_HEADS.billing] as const,
  team: (teamId: string) => [QUERY_KEY_HEADS.billing, teamId] as const,
  wallet: (teamId: string) => [QUERY_KEY_HEADS.billing, teamId, 'wallet'] as const,
  transactionsRoot: (teamId: string) =>
    [QUERY_KEY_HEADS.billing, teamId, 'wallet-transactions'] as const,
  transactionsLatest: (teamId: string) =>
    [QUERY_KEY_HEADS.billing, teamId, 'wallet-transactions', 'latest'] as const,
  transactions: (
    teamId: string,
    params: {
      anchor: string
      pageSize: number
      category: string
      startTime: string
      endTime: string
    },
  ) =>
    [
      QUERY_KEY_HEADS.billing,
      teamId,
      'wallet-transactions',
      params.anchor,
      params.pageSize,
      params.category,
      params.startTime,
      params.endTime,
    ] as const,
  promoCreditsRoot: (teamId: string) =>
    [QUERY_KEY_HEADS.billing, teamId, 'promo-credits'] as const,
  promoCreditsFirstPage: (teamId: string) =>
    [QUERY_KEY_HEADS.billing, teamId, 'promo-credits', 1] as const,
  promoCredits: (teamId: string, page: number, pageSize: number) =>
    [QUERY_KEY_HEADS.billing, teamId, 'promo-credits', page, pageSize] as const,
  paymentOptions: (teamId: string, amountCents: number) =>
    [QUERY_KEY_HEADS.billing, teamId, 'payment-options', amountCents] as const,
  billingProfile: (teamId: string) => [QUERY_KEY_HEADS.billing, teamId, 'profile'] as const,
  invoicesRoot: (teamId: string) => [QUERY_KEY_HEADS.billing, teamId, 'invoices'] as const,
  invoices: (teamId: string, page: number, pageSize: number) =>
    [QUERY_KEY_HEADS.billing, teamId, 'invoices', page, pageSize] as const,
  invoiceDocument: (teamId: string, invoiceNo: string) =>
    [
      QUERY_KEY_HEADS.billing,
      teamId,
      'invoice-document',
      invoiceNo.trim().toUpperCase(),
    ] as const,
  paymentMethods: (teamId: string) => [QUERY_KEY_HEADS.billing, teamId, 'payment-methods'] as const,
  storefrontRoot: (teamId: string) => [QUERY_KEY_HEADS.billing, teamId, 'storefront'] as const,
  storefront: (teamId: string, namespace: string, surface = '', locale = '') =>
    [QUERY_KEY_HEADS.billing, teamId, 'storefront', namespace, surface, locale] as const,
  subscriptionsRoot: (teamId: string) =>
    [QUERY_KEY_HEADS.billing, teamId, 'subscriptions'] as const,
  subscriptions: (teamId: string, namespace: string, includeHistory: boolean) =>
    [QUERY_KEY_HEADS.billing, teamId, 'subscriptions', namespace, includeHistory] as const,
  llmUsage: (teamId: string) => [QUERY_KEY_HEADS.billing, teamId, 'llm-usage'] as const,
  llmSettings: (teamId: string) => [QUERY_KEY_HEADS.billing, teamId, 'llm-settings'] as const,
  sandboxMetrics: (teamId: string) =>
    [QUERY_KEY_HEADS.billing, teamId, 'sandbox-metrics'] as const,
  tokenUsage: (
    teamId: string,
    botId: string,
    from: string,
    to: string,
    modelId = '',
    sessionType = '',
  ) =>
    [QUERY_KEY_HEADS.billing, teamId, 'token-usage', botId, from, to, modelId, sessionType] as const,
  tokenUsageRecords: (
    teamId: string,
    botId: string,
    from: string,
    to: string,
    modelId = '',
    sessionType = '',
    limit = 20,
    offset = 0,
  ) =>
    [
      QUERY_KEY_HEADS.billing,
      teamId,
      'token-usage-records',
      botId,
      from,
      to,
      modelId,
      sessionType,
      limit,
      offset,
    ] as const,
}

const postSettlementRefreshTimers = new Map<string, ReturnType<typeof setTimeout>[]>()

export function clearPostSettlementBillingRefreshTimers(teamId?: string): void {
  if (teamId) {
    const timers = postSettlementRefreshTimers.get(teamId)
    if (timers) {
      for (const timer of timers) clearTimeout(timer)
      postSettlementRefreshTimers.delete(teamId)
    }
    return
  }
  for (const timers of postSettlementRefreshTimers.values()) {
    for (const timer of timers) clearTimeout(timer)
  }
  postSettlementRefreshTimers.clear()
}

export function invalidateTeamBillingCache(queryClient: QueryClient, teamId: string): void {
  if (!teamId) return
  void Promise.allSettled([
    queryClient.invalidateQueries({ queryKey: billingKeys.team(teamId) }),
    queryClient.invalidateQueries({ queryKey: containerKeys.workspaceClasses(teamId) }),
    queryClient.invalidateQueries({ queryKey: containerKeys.workspaceResourceUsage(teamId) }),
  ])
}

export function schedulePostSettlementRefresh(
  queryClient: QueryClient,
  teamId: string,
  delays: readonly number[] = POST_SETTLEMENT_REFRESH_DELAYS_MS,
): () => void {
  if (!teamId) return () => {}
  clearPostSettlementBillingRefreshTimers(teamId)
  invalidateTeamBillingCache(queryClient, teamId)

  const timers = delays.map((delay) =>
    setTimeout(() => {
      void queryClient.invalidateQueries({ queryKey: billingKeys.team(teamId) }).catch(() => {})
    }, delay),
  )
  postSettlementRefreshTimers.set(teamId, timers)

  return () => {
    for (const timer of timers) clearTimeout(timer)
    if (postSettlementRefreshTimers.get(teamId) === timers) {
      postSettlementRefreshTimers.delete(teamId)
    }
  }
}

// ─── 1. Wallet ───

export async function fetchWallet(teamId?: string, signal?: AbortSignal): Promise<TeamWallet | null> {
  const payload = await platformJsonOrNull<{ wallet?: TeamWallet } | TeamWallet>(
    '/finance/wallet',
    { signal },
    { teamId },
  )
  if (!payload) return null
  return (payload as { wallet?: TeamWallet }).wallet ?? (payload as TeamWallet)
}

export function useWalletQuery(options: { enabled?: boolean; teamId?: string } = {}) {
  const { teamId: activeTeamId } = useCurrentTeamId()
  const teamId = options.teamId ?? activeTeamId
  return useQuery({
    queryKey: billingKeys.wallet(teamId),
    queryFn: ({ signal }) => fetchWallet(teamId, signal),
    enabled: (options.enabled ?? true) && Boolean(teamId),
  })
}

// ─── 2 & 3. LLM Billing Usage & Settings ───

export async function fetchBillingUsage(
  teamId?: string,
  signal?: AbortSignal,
): Promise<BillingUsage> {
  // The portal returns a full snapshot even with no budget or usage. A missing
  // endpoint or a partial response must not look like a period with no charges.
  const usage = await platformJson<BillingUsage>('/llm/billing-usage', { signal }, { teamId })
  if (
    typeof usage?.included?.has_budget !== 'boolean'
    || !/^\d+$/.test(usage.overage?.total_micros ?? '')
    || !Array.isArray(usage.models)
    || usage.models.some((model) => !model || typeof model !== 'object')
  ) {
    throw clientPlatformError(502, 'BAD_GATEWAY')
  }
  return usage
}

export function useBillingUsageQuery(options: { enabled?: boolean; teamId?: string } = {}) {
  const { teamId: activeTeamId } = useCurrentTeamId()
  const teamId = options.teamId ?? activeTeamId
  return useQuery({
    queryKey: billingKeys.llmUsage(teamId),
    queryFn: ({ signal }) => fetchBillingUsage(teamId, signal),
    enabled: (options.enabled ?? true) && Boolean(teamId),
  })
}

export async function fetchBillingSettings(
  teamId?: string,
  signal?: AbortSignal,
): Promise<BillingSettings> {
  const payload = await platformJson<Partial<BillingSettings> | null>(
    '/llm/billing-settings',
    { signal },
    { teamId },
  )
  return requireBillingSettings(payload)
}

// Incomplete settings cannot default to zero. Zero authorizes uncapped wallet spending.
function requireBillingSettings(payload: Partial<BillingSettings> | null): BillingSettings {
  const isCounter = (value: unknown): value is string =>
    typeof value === 'string'
    && value.length <= 19
    && REVISION_PATTERN.test(value)
    && BigInt(value) <= 9_223_372_036_854_775_807n

  if (
    !isCounter(payload?.revision)
    || typeof payload.overage_enabled !== 'boolean'
    || !isCounter(payload.overage_cap_credit_micros)
  ) {
    throw clientPlatformError(502, 'BAD_GATEWAY')
  }
  return {
    ...payload,
    revision: payload.revision,
    overage_enabled: payload.overage_enabled,
    overage_cap_credit_micros: payload.overage_cap_credit_micros,
  }
}

export async function updateBillingSettings(
  input: UpdateBillingSettingsInput,
  teamId?: string,
): Promise<BillingSettings> {
  if (!REVISION_PATTERN.test(input.expected_revision)) {
    throw new Error('expected_revision must be a numeric revision string')
  }
  const overageCapCreditMicros =
    input.overage_cap_credit_micros !== undefined
      ? String(input.overage_cap_credit_micros)
      : '0'

  const wirePayload = {
    expected_revision: input.expected_revision,
    overage_enabled: Boolean(input.overage_enabled),
    overage_cap_credit_micros: overageCapCreditMicros,
  }

  const updated = await platformJson<Partial<BillingSettings>>(
    '/llm/billing-settings',
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(wirePayload),
    },
    { teamId },
  )
  const saved = requireBillingSettings(updated)
  if (
    BigInt(saved.revision) <= BigInt(input.expected_revision)
    || saved.overage_enabled !== wirePayload.overage_enabled
    || saved.overage_cap_credit_micros !== wirePayload.overage_cap_credit_micros
  ) {
    throw clientPlatformError(502, 'BAD_GATEWAY')
  }
  return saved
}

export function useBillingSettingsQuery(options: { enabled?: boolean; teamId?: string } = {}) {
  const { teamId: activeTeamId } = useCurrentTeamId()
  const teamId = options.teamId ?? activeTeamId
  return useQuery({
    queryKey: billingKeys.llmSettings(teamId),
    queryFn: ({ signal }) => fetchBillingSettings(teamId, signal),
    enabled: (options.enabled ?? true) && Boolean(teamId),
  })
}

export const useUpdateBillingSettingsMutation = createScopedMutation<
  BillingSettings,
  { teamId?: string; settings: UpdateBillingSettingsInput }
>({
  resolveMeta: ({ teamId, settings }) => ({
    teamId,
    expectedRevision: settings.expected_revision,
  }),
  mutationFn: async ({ settings }, ctx) => {
    await verifyBillingActor(currentWorkspaceSessionKey(ctx.capturedTeamId))
    return updateBillingSettings(settings, ctx.capturedTeamId)
  },
  onCacheWrite: (queryClient, data, _vars, ctx) => {
    queryClient.setQueryData(billingKeys.llmSettings(ctx.capturedTeamId), data)
  },
  invalidateKeys: (teamId) => [billingKeys.llmSettings(teamId), billingKeys.llmUsage(teamId)],
})

// ─── 4 & 5. Wallet Topup & Payment Options ───

export async function fetchPaymentOptions(
  amountCents = 0,
  teamId?: string,
  signal?: AbortSignal,
): Promise<PaymentOptions> {
  const normalized = Math.trunc(amountCents)
  const safeAmount = Number.isFinite(normalized) && normalized > 0 ? normalized : 0
  const payload = await platformJson<{
    providers?: PaymentOptions['providers']
    self_serve_billing_open?: boolean
  }>(
    `/finance/payment/options?amount_cents=${encodeURIComponent(String(safeAmount))}`,
    { signal },
    { teamId },
  )
  return {
    providers: payload.providers ?? [],
    self_serve_billing_open: payload.self_serve_billing_open ?? false,
  }
}

export function usePaymentOptionsQuery(
  amountCents = 0,
  options: { enabled?: boolean; teamId?: string } = {},
) {
  const { teamId: activeTeamId } = useCurrentTeamId()
  const teamId = options.teamId ?? activeTeamId
  const normalized = Math.trunc(amountCents)
  const safeAmount = Number.isFinite(normalized) && normalized > 0 ? normalized : 0
  return useQuery({
    queryKey: billingKeys.paymentOptions(teamId, safeAmount),
    queryFn: ({ signal }) => fetchPaymentOptions(safeAmount, teamId, signal),
    placeholderData: (previous, prevQuery) =>
      prevQuery?.queryKey[1] === teamId ? previous : undefined,
    enabled: (options.enabled ?? true) && Boolean(teamId),
  })
}

function resolveTopupCheckoutDescriptor(topup: WalletTopup): ClientCheckoutDescriptor | undefined {
  if (topup.checkout?.mount_kind) return topup.checkout
  if (topup.payment_url) {
    return {
      mount_kind: 'REDIRECT_URL',
      redirect_url: topup.payment_url,
    }
  }
  return undefined
}

function normalizeReturnPath(returnPath?: string): string {
  const explicit = returnPath?.trim()
  if (explicit) return explicit.startsWith('/') ? explicit : `/${explicit}`
  return BILLING_CHECKOUT_RETURN_PATH
}

type WalletTopupSubmission = CreateWalletTopupInput & { beginAttempt?: () => string | undefined }

export async function createWalletTopup(input: WalletTopupSubmission): Promise<WalletTopup> {
  const teamId = input.teamId ?? getCurrentTeamId()
  if (!teamId) throw clientPlatformError(401, 'FINANCE_UNAUTHENTICATED')

  const rawAmount = input.amountCents ?? input.amount_cents
  const parsedAmount = Math.trunc(Number(rawAmount ?? 0))
  if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
    throw clientPlatformError(400, 'MEMOH_INVALID_ARGUMENT')
  }

  const trimmedInstrumentId = (input.paymentInstrumentId ?? input.payment_instrument_id)?.trim()
  const trimmedProviderCode = trimmedInstrumentId
    ? undefined
    : (input.providerCode ?? input.provider_code)?.trim()
  const returnPath = normalizeReturnPath(input.returnPath ?? input.return_path)

  await verifyBillingActor(currentWorkspaceSessionKey(teamId))
  // Only a dispatched payment can leave an uncertain receipt. Keep an earlier
  // attempt intact if this check fails or the original dialog has gone away.
  const idempotencyKey = input.beginAttempt
    ? input.beginAttempt()
    : (input.idempotencyKey ?? input.idempotency_key)?.trim()
  if (input.beginAttempt && !idempotencyKey) {
    throw new UserFacingError(getMessages().billing_checkoutReturn_teamUnavailable())
  }
  const result = await platformJson<WalletTopup>(
    '/finance/wallet/topup',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        amount_cents: String(parsedAmount),
        ...(trimmedInstrumentId ? { payment_instrument_id: trimmedInstrumentId } : {}),
        ...(trimmedProviderCode ? { provider_code: trimmedProviderCode } : {}),
        ...(idempotencyKey ? { idempotency_key: idempotencyKey } : {}),
        return_path: returnPath,
      }),
    },
    { teamId },
  ).catch((err: unknown) => {
    if (err instanceof SyntaxError) throw clientPlatformError(502, 'BAD_GATEWAY')
    throw err
  })

  if (!result || typeof result !== 'object') {
    throw clientPlatformError(502, 'BAD_GATEWAY')
  }

  if (result.payment_url) {
    const safePaymentUrl = safeHttpsUrl(result.payment_url)
    if (!safePaymentUrl) throw clientPlatformError(502, 'UNSAFE_CHECKOUT_URL')
    result.payment_url = safePaymentUrl
  }

  if (result.status === 'SUCCEEDED') {
    return result
  }

  if (!result.intent_id && !result.checkout && !result.payment_url) {
    throw clientPlatformError(502, 'BAD_GATEWAY')
  }

  if (!result.checkout) {
    result.checkout = resolveTopupCheckoutDescriptor(result)
  }

  if (result.checkout?.mount_kind === 'REDIRECT_URL') {
    const safeRedirect = safeHttpsUrl(result.checkout.redirect_url)
    if (!safeRedirect) throw clientPlatformError(502, 'UNSAFE_CHECKOUT_URL')
    result.checkout = { ...result.checkout, redirect_url: safeRedirect }
  }

  return result
}

// A card can disappear after the pre-submit check. Refresh only the
// initiating team's list and let the existing selection checks require a new choice.
function stalePaymentMethods(teamId: string, _data: unknown, _variables: unknown, error: unknown) {
  return isPlatformApiErrorReason(error, 'PAYMENT_METHOD_NOT_FOUND')
    || isPlatformApiErrorReason(error, 'PAYMENT_MANDATE_NOT_FOUND')
    ? [billingKeys.paymentMethods(teamId)]
    : []
}

export const useWalletTopupMutation = createScopedMutation<WalletTopup, WalletTopupSubmission>({
  resolveMeta: (input) => ({
    teamId: input.teamId,
    idempotencyKey: input.idempotencyKey ?? input.idempotency_key,
  }),
  mutationFn: (input, ctx) => createWalletTopup({ ...input, teamId: ctx.capturedTeamId }),
  onCacheWrite: (queryClient, data, _vars, ctx) => {
    if (data.status === 'SUCCEEDED' && ctx.capturedTeamId) {
      schedulePostSettlementRefresh(queryClient, ctx.capturedTeamId)
    }
  },
  invalidateKeys: (teamId, data, input, error) => data?.status === 'SUCCEEDED'
    ? []
    : [billingKeys.wallet(teamId), ...stalePaymentMethods(teamId, data, input, error)],
})

// ─── 11. Payment Intents ───

export async function fetchPaymentIntent(
  intentId: string,
  teamId?: string,
  signal?: AbortSignal,
): Promise<PaymentIntent> {
  const resolvedTeamId = teamId ?? getCurrentTeamId()
  if (!resolvedTeamId) throw clientPlatformError(401, 'FINANCE_UNAUTHENTICATED')
  const payload = await platformJson<{ intent?: PaymentIntent } | PaymentIntent>(
    `/finance/payment/intents/${encodeURIComponent(intentId)}`,
    { signal },
    { teamId: resolvedTeamId },
  ).catch((err: unknown) => {
    if (err instanceof SyntaxError) throw clientPlatformError(502, 'BAD_GATEWAY')
    throw err
  })

  const intent =
    payload && typeof payload === 'object' && 'intent' in payload && payload.intent
      ? payload.intent
      : (payload as PaymentIntent)

  if (!intent?.status) {
    throw clientPlatformError(502, 'INVALID_PAYMENT_INTENT')
  }
  return intent
}

export const getPaymentIntent = fetchPaymentIntent

export function isPaymentIntentSettled(status: PaymentIntentStatus | string | undefined): boolean {
  if (!status) return false
  return TERMINAL_PAYMENT_INTENT_STATUSES.has(status.toUpperCase())
}

export function pollPaymentIntent(options: {
  intentId: string
  teamId?: string
  timeoutMs?: number
  signal?: AbortSignal
  isCurrent?: () => boolean
}): Promise<PollUntilOutcome<PaymentIntent>> {
  return pollUntil<PaymentIntent>({
    timeoutMs: options.timeoutMs ?? 60_000,
    intervalMs: (attempt) => Math.min(1_000 * 1.5 ** Math.max(0, attempt - 1), 8_000),
    signal: options.signal,
    isCurrent: options.isCurrent,
    check: async (signal) => {
      const intent = await fetchPaymentIntent(options.intentId, options.teamId, signal)
      return {
        done: isPaymentIntentSettled(intent.status),
        value: intent,
      }
    },
  })
}

// ─── 12. Wallet Transactions & Promo Credits ───

export interface UseWalletTransactionsParams {
  cursor?: string
  beforeCursor?: string
  pageSize: number
  category?: WalletTransactionCategory | string
  startTime?: string
  endTime?: string
  enabled?: boolean
  teamId?: string
}

export function useWalletTransactionsQuery(params: UseWalletTransactionsParams) {
  const { teamId: activeTeamId } = useCurrentTeamId()
  const teamId = params.teamId ?? activeTeamId
  const cursor = params.cursor?.trim() ?? ''
  const beforeCursor = params.beforeCursor?.trim() ?? ''
  const anchor = cursor ? `after:${cursor}` : beforeCursor ? `before:${beforeCursor}` : 'latest'
  const pageSize = Math.max(1, params.pageSize)
  const category = params.category && params.category !== 'ALL' ? params.category : 'ALL'
  const startTime = params.startTime?.trim() ?? ''
  const endTime = params.endTime?.trim() ?? ''

  return useQuery({
    queryKey: billingKeys.transactions(teamId, {
      anchor,
      pageSize,
      category,
      startTime,
      endTime,
    }),
    queryFn: async ({ signal }): Promise<ListWalletTransactionsResponse> => {
      const qs = new URLSearchParams({ limit: String(pageSize) })
      if (cursor) qs.set('cursor', cursor)
      else if (beforeCursor) qs.set('before_cursor', beforeCursor)
      if (category !== 'ALL') qs.set('category', category)
      if (startTime) qs.set('start_time', startTime)
      if (endTime) qs.set('end_time', endTime)
      const payload = await platformJsonOrNull<ListWalletTransactionsResponse>(
        `/finance/wallet/transactions?${qs.toString()}`,
        { signal },
        { teamId },
      )
      return {
        transactions: payload?.transactions ?? [],
        total: payload?.total ?? 0,
        has_more: payload?.has_more ?? false,
        has_prev: payload?.has_prev ?? false,
        next_cursor: payload?.next_cursor,
        prev_cursor: payload?.prev_cursor,
      }
    },
    enabled: (params.enabled ?? true) && Boolean(teamId),
  })
}

export function usePromoCreditsQuery(
  page: number,
  pageSize: number,
  options: { enabled?: boolean; teamId?: string } = {},
) {
  const { teamId: activeTeamId } = useCurrentTeamId()
  const teamId = options.teamId ?? activeTeamId
  const size = Math.max(1, pageSize)
  const offset = (Math.max(1, page) - 1) * size
  return useQuery({
    queryKey: billingKeys.promoCredits(teamId, page, size),
    queryFn: async ({ signal }): Promise<ListMyPromoCreditsResponse> => {
      const payload = await platformJsonOrNull<ListMyPromoCreditsResponse>(
        `/finance/wallet/promo-credits?limit=${size}&offset=${offset}`,
        { signal },
        { teamId },
      )
      return {
        credits: payload?.credits ?? [],
        total: payload?.total ?? 0,
      }
    },
    enabled: (options.enabled ?? true) && Boolean(teamId),
  })
}

// ─── 7. Billing Profile ───

export async function fetchBillingProfile(
  teamId?: string,
  signal?: AbortSignal,
): Promise<GetBillingProfileResponse> {
  const team = teamId ?? getCurrentTeamId()
  const payload = await platformJson<GetBillingProfileResponse>(
    '/finance/billing-profile',
    { signal },
    { teamId: team },
  )
  // Even a team without a saved profile gets its own team_id from the server.
  if (!team || payload?.profile?.team_id !== team) throw clientPlatformError(502, 'BILLING_PROFILE_INVALID')
  return payload
}

export function useBillingProfileQuery(options: { enabled?: boolean; teamId?: string } = {}) {
  const { teamId: activeTeamId } = useCurrentTeamId()
  const teamId = options.teamId ?? activeTeamId
  return useQuery({
    queryKey: billingKeys.billingProfile(teamId),
    queryFn: ({ signal }) => fetchBillingProfile(teamId, signal),
    enabled: (options.enabled ?? true) && Boolean(teamId),
  })
}

// Billing lives in the control plane. The active login can change in another
// tab even while the original team and form remain on screen.
async function verifyBillingActor(workspace: string) {
  // A preflight started offline can finish after reconnect and authorize a
  // write the user believes failed. Require a new confirmation instead.
  if (!onlineManager.isOnline() || navigator.onLine === false) {
    throw new UserFacingError(getMessages().common_networkError())
  }
  const actor = await fetchCurrentUser(AbortSignal.timeout(8_000))
  if (!matchesWorkspaceActor(actor.id, workspace, getCurrentTeamId())) {
    throw new UserFacingError(getMessages().billing_checkoutReturn_teamUnavailable())
  }
}

interface BuyerEdit {
  teamId: string
  workspace: string
  profileUpdatedAt?: string | null
}

function confirmBuyer(actual: Partial<BillingProfile> | null | undefined, expected: UpsertBillingProfileInput) {
  for (const key of Object.keys(expected) as (keyof UpsertBillingProfileInput)[]) {
    if ((actual?.[key] ?? '') !== expected[key]) throw clientPlatformError(502, 'BILLING_PROFILE_UNCONFIRMED')
  }
}

async function checkProfileVersion(edit: BuyerEdit) {
  const current = await fetchBillingProfile(edit.teamId, AbortSignal.timeout(10_000))
  if ((current.profile?.updated_at ?? '') !== (edit.profileUpdatedAt ?? '')) {
    throw clientPlatformError(409, 'BILLING_PROFILE_CHANGED')
  }
}

export const useUpdateBillingProfileMutation = createScopedMutation<
  GetBillingProfileResponse,
  BuyerEdit & { input: UpsertBillingProfileInput }
>({
  resolveMeta: ({ teamId }) => ({ teamId }),
  mutationFn: async (edit, ctx) => {
    await checkProfileVersion(edit)
    await verifyBillingActor(edit.workspace)
    const result = await platformJson<GetBillingProfileResponse>(
      '/finance/billing-profile',
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(edit.input),
      },
      { teamId: ctx.capturedTeamId },
    )
    if (result?.profile?.team_id !== ctx.capturedTeamId) throw clientPlatformError(502, 'BILLING_PROFILE_UNCONFIRMED')
    confirmBuyer(result.profile, edit.input)
    return result
  },
  onCacheWrite: (queryClient, data, _vars, ctx) => {
    queryClient.setQueryData(billingKeys.billingProfile(ctx.capturedTeamId), data)
  },
  invalidateKeys: (teamId) => [billingKeys.billingProfile(teamId)],
})

// ─── 8. Invoices & Printable Invoice Document ───

export async function fetchBillingInvoice(teamId: string, invoiceId: string, signal: AbortSignal) {
  const result = await platformJson<{ invoice?: Invoice }>(
    `/finance/invoices/${encodeURIComponent(invoiceId)}`, { signal }, { teamId },
  )
  return result.invoice
}

async function readRenewalInvoice(subscription: Subscription, teamId: string, signal: AbortSignal) {
  const id = subscription.active_renewal_invoice_id
  if (id !== undefined) {
    if (typeof id !== 'string' || !id.trim()) return
    return fetchBillingInvoice(teamId, id, signal)
  }
  const listed = await readV10Renewal(subscription, teamId, signal)
  if (!listed?.invoice_id) return
  const detail = await fetchBillingInvoice(teamId, listed.invoice_id, signal)
  if (detail?.invoice_id !== listed.invoice_id || detail.currency !== listed.currency
    || String(detail.outstanding_amount) !== String(listed.outstanding_amount)) return
  return detail
}

function renewalQuote(subscription: Subscription, invoice: Invoice | undefined, teamId: string) {
  const invoiceId = invoice?.invoice_id
  const linked = subscription.active_renewal_invoice_id === undefined && invoiceId
    ? { ...subscription, active_renewal_invoice_id: invoiceId }
    : subscription
  const amount = resolvePastDueInvoiceAmount(invoice, linked, teamId)
  if (!amount) return
  return {
    ...amount,
    invoiceId,
    key: pastDueQuoteKey(subscription, amount, invoiceId),
  }
}

export function usePastDueQuote(subscription: Subscription | null | undefined, open: boolean) {
  const { teamId } = useCurrentTeamId()
  const queryClient = useQueryClient()
  const platform = subscription?.driver === 'SUBSCRIPTION_DRIVER_PLATFORM_BILLING'
  const enabled = open && platform && Boolean(teamId && subscription.subscription_id && subscription.team_id === teamId)
  const invoice = useQuery({
    queryKey: [...billingKeys.invoicesRoot(teamId), 'renewal', subscription?.subscription_id,
      subscription?.current_period_end, subscription?.active_renewal_invoice_id],
    queryFn: async ({ signal }) => (platform && await readRenewalInvoice(subscription, teamId, signal)) || null,
    enabled,
    staleTime: 0,
    gcTime: 0,
    retry: false,
  })
  const loading = enabled && invoice.isFetching
  const amount = !open || loading || !subscription || (platform && invoice.error)
    ? null
    : renewalQuote(subscription, platform ? invoice.data ?? undefined : undefined, teamId)
  return {
    amount,
    loading,
    error: invoice.error,
    retry() {
      if (enabled) void invoice.refetch()
      void queryClient.invalidateQueries({ queryKey: billingKeys.subscriptionsRoot(teamId) })
    },
  }
}

export function useBillingInvoiceQuery(invoiceId: string) {
  const { teamId } = useCurrentTeamId()
  return useQuery({
    queryKey: [...billingKeys.invoicesRoot(teamId), 'detail', invoiceId],
    queryFn: async ({ signal }) => (await fetchBillingInvoice(teamId, invoiceId, signal)) ?? null,
    enabled: Boolean(teamId && invoiceId),
    retry: false,
  })
}

export function useInvoicesQuery(
  page: number,
  pageSize: number,
  options: { enabled?: boolean; teamId?: string } = {},
) {
  const { teamId: activeTeamId } = useCurrentTeamId()
  const teamId = options.teamId ?? activeTeamId
  const size = Math.max(1, pageSize)
  const offset = (Math.max(1, page) - 1) * size
  return useQuery({
    queryKey: billingKeys.invoices(teamId, page, size),
    queryFn: async ({ signal }): Promise<ListInvoicesResponse> => {
      const payload = await platformJsonOrNull<ListInvoicesResponse>(
        `/finance/invoices?limit=${size}&offset=${offset}`,
        { signal },
        { teamId },
      )
      return {
        invoices: payload?.invoices ?? [],
        total: payload?.total ?? 0,
      }
    },
    enabled: (options.enabled ?? true) && Boolean(teamId),
  })
}

async function readInvoiceDocument(teamId: string, invoiceNo: string, signal: AbortSignal) {
  const document = await platformJson<InvoiceDocumentResponse>(
    `/finance/invoices/${encodeURIComponent(invoiceNo)}/document`,
    { signal },
    { teamId },
  )
  if (!teamId || document?.invoice?.team_id !== teamId
    || document.invoice.invoice_no?.toUpperCase() !== invoiceNo.toUpperCase()) {
    throw clientPlatformError(502, 'BILLING_DOCUMENT_INVALID')
  }
  return document
}

export function useInvoiceDocumentQuery(
  invoiceNo: string,
  options: { enabled?: boolean; teamId?: string } = {},
) {
  const { teamId: activeTeamId } = useCurrentTeamId()
  const teamId = (options.teamId ?? '').trim() || activeTeamId
  const trimmedNo = invoiceNo.trim()
  return useQuery({
    queryKey: billingKeys.invoiceDocument(teamId, trimmedNo),
    queryFn: ({ signal }) => readInvoiceDocument(teamId, trimmedNo, signal),
    enabled: (options.enabled ?? true) && Boolean(teamId) && Boolean(trimmedNo),
  })
}

export const useUpdateInvoiceBuyerInfoMutation = createScopedMutation<
  UpdateInvoiceBuyerInfoResponse,
  BuyerEdit & {
    invoiceNo: string
    invoiceUpdatedAt?: string | null
    input: UpdateInvoiceBuyerInfoInput
  }
>({
  resolveMeta: ({ teamId }) => ({ teamId }),
  mutationFn: async (edit, ctx) => {
    const { save_as_workspace_default: saveDefault, ...buyer } = edit.input
    const teamId = ctx.capturedTeamId
    const [current] = await Promise.all([
      readInvoiceDocument(teamId, edit.invoiceNo, AbortSignal.timeout(10_000)),
      saveDefault && checkProfileVersion(edit),
    ])
    if ((current.invoice.updated_at ?? '') !== (edit.invoiceUpdatedAt ?? '')) {
      throw clientPlatformError(409, 'BILLING_PROFILE_CHANGED')
    }
    await verifyBillingActor(edit.workspace)
    const result = await platformJson<UpdateInvoiceBuyerInfoResponse>(
      `/finance/invoices/${encodeURIComponent(edit.invoiceNo)}/buyer-info`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(edit.input),
      },
      { teamId },
    )
    if (result?.invoice?.team_id !== teamId || result.invoice.invoice_no !== edit.invoiceNo) {
      throw clientPlatformError(502, 'BILLING_PROFILE_UNCONFIRMED')
    }
    confirmBuyer(extractEditableInvoiceProfile(result.invoice), buyer)
    return result
  },
  invalidateKeys: (teamId, _data, vars) => {
    const keys: readonly (readonly unknown[])[] = [
      billingKeys.invoiceDocument(teamId, vars.invoiceNo),
      billingKeys.invoicesRoot(teamId),
      ...(vars.input?.save_as_workspace_default ? [billingKeys.billingProfile(teamId)] : []),
    ]
    return keys
  },
})

// ─── 6. Payment Methods ───

export async function listPaymentMethods(
  teamId?: string,
  signal?: AbortSignal,
): Promise<PaymentInstrument[]> {
  const resolvedTeamId = teamId ?? getCurrentTeamId()
  if (!resolvedTeamId) throw clientPlatformError(401, 'FINANCE_UNAUTHENTICATED')
  const payload = await platformJson<{ payment_methods?: PaymentInstrument[] }>(
    '/finance/payment-methods',
    { signal },
    { teamId: resolvedTeamId },
  )
  const methods = payload?.payment_methods
  // Cloud always emits a list, including when a team has no saved cards.
  // Never let an incomplete or mixed list drive a payment or a deletion.
  if (!Array.isArray(methods)
    || !methods.every(method => validTeamMethod(method, resolvedTeamId))
    || new Set(methods.map(method => method.payment_instrument_id)).size !== methods.length
    || methods.filter(method => method.is_team_default).length > 1) {
    throw clientPlatformError(502, 'PAYMENT_METHODS_INVALID')
  }
  return methods
}

function validTeamMethod(method: PaymentInstrument | undefined, teamId: string) {
  return method?.team_id === teamId
    && typeof method.payment_instrument_id === 'string' && Boolean(method.payment_instrument_id.trim())
    && method.status === 'PAYMENT_INSTRUMENT_STATUS_ACTIVE'
    && typeof method.is_team_default === 'boolean'
}

export function usePaymentMethodsQuery(options: { enabled?: boolean; teamId?: string } = {}) {
  const { teamId: activeTeamId } = useCurrentTeamId()
  const teamId = options.teamId ?? activeTeamId
  return useQuery({
    queryKey: billingKeys.paymentMethods(teamId),
    queryFn: ({ signal }) => listPaymentMethods(teamId, signal),
    enabled: (options.enabled ?? true) && Boolean(teamId),
  })
}

// A saved method can be removed or reauthorized while a quote is open.
// Read outside the 30-second query cache, scoped to this checkout attempt.
export const useCheckPaymentMethodsMutation = createScopedMutation<
  PaymentInstrument[], { teamId: string; workspace: string }
>({
  resolveMeta: ({ teamId }) => ({ teamId }),
  networkMode: 'always',
  mutationFn: ({ teamId }) => listPaymentMethods(teamId, AbortSignal.timeout(8000)),
  onCacheWrite: (queryClient, methods, { teamId, workspace }) => {
    if (workspace === currentWorkspaceSessionKey()) {
      queryClient.setQueryData(billingKeys.paymentMethods(teamId), methods)
    }
  },
})

export async function createPaymentMethodSetupSession(
  input: {
    providerCode?: string
    idempotencyKey: string
    setAsDefault?: boolean
    termsVersion?: string
    returnPath?: string
  },
  teamId = getCurrentTeamId(),
): Promise<PaymentMethodSetupSessionResult> {
  if (!teamId) throw clientPlatformError(401, 'FINANCE_UNAUTHENTICATED')
  await verifyBillingActor(currentWorkspaceSessionKey(teamId))
  return platformJson<PaymentMethodSetupSessionResult>(
    '/finance/payment-methods/setup-sessions',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...(input.providerCode ? { provider_code: input.providerCode } : {}),
        idempotency_key: input.idempotencyKey,
        ...(input.setAsDefault !== undefined ? { set_as_default: input.setAsDefault } : {}),
        ...(input.termsVersion ? { terms_version: input.termsVersion } : {}),
        ...(input.returnPath ? { return_path: input.returnPath } : {}),
      }),
    },
    { teamId },
  )
}

// Both endpoints pay the current renewal, which can change after the user
// reviews the bill. Bypass cached subscriptions and invoices before submitting.
async function readPastDueQuote(teamId: string) {
  const signal = AbortSignal.timeout(8000)
  const subscriptions = await fetchSubscriptions({ teamId, signal })
  const overdue = subscriptions.filter(isPastDueManageableSubscription)
  if (overdue.length !== 1 || overdue[0].namespace !== MEMOH_NAMESPACE || overdue[0].team_id !== teamId) return
  const subscription = overdue[0]
  const invoice = subscription.driver === 'SUBSCRIPTION_DRIVER_PLATFORM_BILLING'
    ? await readRenewalInvoice(subscription, teamId, signal)
    : undefined
  const amount = renewalQuote(subscription, invoice, teamId)
  if (!amount || !subscription.subscription_id) return
  return {
    ...amount,
    subscriptionId: subscription.subscription_id,
    // Platform renewals with an explicit ID support a server-checked quote.
    // Cloud 1.0 and Stripe handovers use the original public payment contract.
    useV10: subscription.active_renewal_invoice_id === undefined,
    review: {
      subscription_id: subscription.subscription_id,
      current_period_end: subscription.current_period_end,
      invoice_id: invoice?.invoice_id,
      amount_minor: String(amount.cents),
      currency: amount.currency,
    },
  }
}

async function resolveSetupRetryQuote(teamId: string, input: ConfirmPaymentMethodSetupInput) {
  // Consume consent before the first await so two callbacks cannot reuse it.
  const pending = takeSetupRetry(input.mandateId)
  if (!pending || !input.retryOpenInvoice || teamId !== getCurrentTeamId()) return
  // A previous Web version can confirm the card without consuming this tab's
  // consent. A provider notification can also activate it before the return.
  // In either case, leave payment to an explicit review in Billing.
  const [quote, methods] = await Promise.all([
    readPastDueQuote(teamId),
    input.fromRedirect ? listPaymentMethods(teamId, AbortSignal.timeout(8000)) : undefined,
  ])
  if (methods?.some(method => method.mandate_id === input.mandateId)) return
  if (pending.workspace === currentWorkspaceSessionKey() && pending.quote === quote?.key) return quote
}

export async function confirmPaymentMethodSetup(
  input: ConfirmPaymentMethodSetupInput,
  teamId = getCurrentTeamId(),
): Promise<ConfirmPaymentMethodSetupResult> {
  if (!teamId) throw clientPlatformError(401, 'FINANCE_UNAUTHENTICATED')
  // A missing or changed invoice must not prevent saving the new card.
  const workspace = currentWorkspaceSessionKey()
  const quote = await resolveSetupRetryQuote(teamId, input).catch(() => undefined)
  if (workspace !== currentWorkspaceSessionKey() || teamId !== getCurrentTeamId()) {
    throw clientPlatformError(401, 'FINANCE_UNAUTHENTICATED')
  }
  await verifyBillingActor(workspace)
  const result = await platformJson<ConfirmPaymentMethodSetupResult>(
    `/finance/payment-methods/setup-sessions/${encodeURIComponent(input.mandateId)}:confirm`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        set_as_default: input.setAsDefault ?? true,
        // Only a consumed, matching Save & pay consent can request either retry.
        retry_open_invoice: quote?.useV10 === true,
        retry_reviewed_invoice: quote?.useV10 ? undefined : quote?.review,
      }),
    },
    { teamId },
  )
  const intent = result.retry_intent
  // The legacy Stripe handover creates its invoice during confirmation.
  // In either case, don't open a challenge for a different charge.
  const verifiedRetry = quote && intent?.team_id === teamId && intent.intent_id && intent.invoice_id
    && (!quote.invoiceId || intent.invoice_id === quote.invoiceId)
    && Number(intent.amount_cents) === quote.cents && intent.currency === quote.currency
    ? { intentId: intent.intent_id, invoiceId: intent.invoice_id, subscriptionId: quote.subscriptionId }
    : undefined
  return { ...result, verifiedRetry }
}

interface PaymentMethodEdit {
  teamId: string
  workspace: string
  method: PaymentInstrument
  action: 'default' | 'delete'
}

async function changePaymentMethod({ teamId, workspace, method, action }: PaymentMethodEdit) {
  const id = method.payment_instrument_id
  const changed = () => new UserFacingError(getMessages().billing_paymentMethods_changed())
  if (!teamId || !id || !validTeamMethod(method, teamId) || workspace !== currentWorkspaceSessionKey()) {
    throw changed()
  }
  const path = `/finance/payment-methods/${encodeURIComponent(id)}`
  let receipt: PaymentInstrument | undefined
  if (action === 'delete') {
    // Another admin may have selected this card for renewals since the
    // confirmation dialog opened. Require a fresh decision in that case.
    const methods = await listPaymentMethods(teamId, AbortSignal.timeout(8000))
    const current = methods.find(card => card.payment_instrument_id === id)
    if (!current || current.is_team_default !== method.is_team_default
      || current.mandate_id !== method.mandate_id || current.display_last4 !== method.display_last4
      || current.bound_to_active_subscription !== method.bound_to_active_subscription) {
      throw changed()
    }
    await verifyBillingActor(workspace)
    await platformJson<Record<string, unknown>>(path, { method: 'DELETE' }, { teamId })
  } else {
    await verifyBillingActor(workspace)
    const result = await platformJson<{ payment_method?: PaymentInstrument }>(
      `${path}:set-default`,
      { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' },
      { teamId },
    )
    receipt = result?.payment_method
  }

  // Delete returns an empty response. Both operations may also update the
  // renewal mandate separately. Only confirm what the team can read back.
  const unconfirmed = (cause?: unknown) =>
    new UserFacingError(getMessages().billing_paymentMethods_unconfirmed(), { cause })
  const methods = await listPaymentMethods(teamId, AbortSignal.timeout(8000)).catch((error: unknown) => {
    throw unconfirmed(error)
  })
  const updated = methods.find(card => card.payment_instrument_id === id)
  if (action === 'delete') {
    if (updated) throw unconfirmed()
  } else if (!receipt?.is_team_default || !validTeamMethod(receipt, teamId)
    || receipt.payment_instrument_id !== id || !updated?.is_team_default
    || !receipt.mandate_id || receipt.mandate_id !== updated.mandate_id
    || receipt.mandate_status !== 'PAYMENT_MANDATE_STATUS_ACTIVE'
    || updated.mandate_status !== receipt.mandate_status
    || receipt.bound_to_active_subscription !== updated.bound_to_active_subscription) {
    throw unconfirmed()
  }
  return methods
}

export const useCreatePaymentMethodSetupSessionMutation = createScopedMutation<
  PaymentMethodSetupSessionResult,
  {
    teamId?: string
    providerCode?: string
    idempotencyKey: string
    setAsDefault?: boolean
    termsVersion?: string
    returnPath?: string
  }
>({
  resolveMeta: ({ teamId, idempotencyKey }) => ({ teamId, idempotencyKey }),
  mutationFn: (input, ctx) => createPaymentMethodSetupSession(input, ctx.capturedTeamId),
})

export const useConfirmPaymentMethodSetupMutation = createScopedMutation<
  ConfirmPaymentMethodSetupResult,
  ConfirmPaymentMethodSetupInput & { teamId?: string }
>({
  resolveMeta: ({ teamId }) => ({ teamId }),
  mutationFn: (input, ctx) => confirmPaymentMethodSetup(input, ctx.capturedTeamId),
  onCacheWrite: (queryClient, _data, _vars, ctx) => {
    invalidateTeamBillingCache(queryClient, ctx.capturedTeamId)
  },
})

export const useChangePaymentMethodMutation = createScopedMutation<PaymentInstrument[], PaymentMethodEdit>({
  resolveMeta: ({ teamId }) => ({ teamId }),
  mutationFn: changePaymentMethod,
  onCacheWrite: (queryClient, methods, edit) => {
    if (edit.workspace === currentWorkspaceSessionKey()) {
      queryClient.setQueryData(billingKeys.paymentMethods(edit.teamId), methods)
    }
  },
  invalidateKeys: (teamId, methods) => methods ? [] : [billingKeys.paymentMethods(teamId)],
})

// ─── 9 & 10. Storefront & Subscriptions ───

export interface UseStorefrontOptions {
  surface?: StorefrontSurface
  locale?: string
  enabled?: boolean
  teamId?: string
}

export function useStorefrontQuery(
  namespace = MEMOH_NAMESPACE,
  options: UseStorefrontOptions = {},
) {
  const { teamId: activeTeamId } = useCurrentTeamId()
  const teamId = options.teamId ?? activeTeamId
  const surface = options.surface ?? 'STOREFRONT_SURFACE_DEFAULT'
  const locale = options.locale?.trim() ?? ''

  return useQuery({
    queryKey: billingKeys.storefront(teamId, namespace, surface, locale),
    queryFn: ({ signal }) => {
      const qs = new URLSearchParams({
        namespace,
        surface,
      })
      if (locale) qs.set('locale', locale)
      return platformJson<StorefrontResponse>(
        `/subscription/storefront?${qs.toString()}`,
        { signal },
        { teamId },
      )
    },
    enabled: (options.enabled ?? true) && Boolean(teamId),
  })
}

export async function fetchSubscriptions(
  options: { namespace?: string; includeHistory?: boolean; teamId?: string; signal?: AbortSignal } = {},
): Promise<Subscription[]> {
  const namespace = options.namespace ?? MEMOH_NAMESPACE
  const includeHistory = options.includeHistory ?? false
  const teamId = options.teamId ?? getCurrentTeamId()
  const payload = await platformJson<{ subscriptions?: Subscription[] }>(
    `/subscription/subscriptions?namespace=${encodeURIComponent(namespace)}&include_history=${includeHistory}`,
    { signal: options.signal },
    { teamId },
  )
  // A team without a plan gets an empty array. An invalid response must not
  // be cached as "no subscription" or reach plan and renewal selectors.
  const rows = payload?.subscriptions
  if (!Array.isArray(rows) || rows.some(row =>
    typeof row?.subscription_id !== 'string' || !row.subscription_id.trim()
    || (row.team_id !== undefined && row.team_id !== teamId)
    || (row.namespace !== undefined && row.namespace !== namespace)
    || (row.items != null && (!Array.isArray(row.items)
      || row.items.some(item => !item || typeof item !== 'object' || Array.isArray(item)))),
  )) throw clientPlatformError(502, 'SUBSCRIPTION_LIST_INVALID')
  return rows
}

export function useSubscriptionsQuery(
  options: { namespace?: string; includeHistory?: boolean; enabled?: boolean; teamId?: string } = {},
) {
  const { teamId: activeTeamId } = useCurrentTeamId()
  const teamId = options.teamId ?? activeTeamId
  const namespace = options.namespace ?? MEMOH_NAMESPACE
  const includeHistory = options.includeHistory ?? false
  return useQuery({
    queryKey: billingKeys.subscriptions(teamId, namespace, includeHistory),
    queryFn: ({ signal }) => fetchSubscriptions({ namespace, includeHistory, teamId, signal }),
    enabled: (options.enabled ?? true) && Boolean(teamId),
  })
}

async function scopedBillingPost<T>(
  path: string,
  body: Record<string, unknown>,
  teamId = getCurrentTeamId(),
  workspace = currentWorkspaceSessionKey(teamId),
): Promise<T> {
  if (!teamId) throw clientPlatformError(401, 'SUBSCRIPTION_UNAUTHENTICATED')
  // Quotes can refresh as the customer edits a promotion code. Recheck the
  // authenticated account on submission, including the raw-body mutations.
  if (!path.endsWith(':preview')) await verifyBillingActor(workspace)
  return platformJson<T>(
    path,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    },
    { teamId },
  )
}

function hasQuotedTotal(preview: SubscriptionCheckoutPreview | SubscriptionChangePreview) {
  return validQuotedAmount(preview?.amount_due_minor)
    && typeof preview.currency === 'string' && /^[a-z]{3}$/i.test(preview.currency)
}

export async function previewSubscriptionCheckout(
  input: PreviewSubscriptionCheckoutInput,
  teamId = getCurrentTeamId(),
): Promise<SubscriptionCheckoutPreview> {
  const promo = input.promotionCode?.trim()
  const quote = await scopedBillingPost<SubscriptionCheckoutPreview>(
    '/subscription/billing/checkout:preview',
    {
      plan_id: input.planId,
      billing_interval: input.billingInterval,
      ...(promo ? { promotion_code: promo } : {}),
    },
    teamId,
  )
  if (!hasQuotedTotal(quote)) throw clientPlatformError(502, 'INVALID_CHECKOUT_PREVIEW')
  return quote
}

export async function createSubscriptionCheckout(
  input: CreateSubscriptionCheckoutInput,
  teamId = getCurrentTeamId(),
): Promise<CreateSubscriptionCheckoutResult> {
  const promo = input.promotionCode?.trim()
  const paymentInstrumentId = input.paymentInstrumentId?.trim()
  const providerCode = paymentInstrumentId ? undefined : input.providerCode?.trim()
  return scopedBillingPost<CreateSubscriptionCheckoutResult>(
    '/subscription/billing/checkout',
    {
      plan_id: input.planId,
      billing_interval: input.billingInterval,
      ...(promo ? { promotion_code: promo } : {}),
      ...(paymentInstrumentId ? { payment_instrument_id: paymentInstrumentId } : {}),
      ...(providerCode ? { provider_code: providerCode } : {}),
      idempotency_key: input.idempotencyKey,
    },
    teamId,
  )
}

export async function previewSubscriptionChange(
  input: PreviewSubscriptionChangeInput,
  teamId = getCurrentTeamId(),
): Promise<SubscriptionChangePreview> {
  const quote = await scopedBillingPost<SubscriptionChangePreview>(
    `/subscription/billing/subscriptions/${encodeURIComponent(input.subscriptionId)}/change:preview`,
    {
      target_plan_id: input.targetPlanId,
      target_billing_interval: input.targetBillingInterval,
      ...(input.timing ? { timing: input.timing } : {}),
    },
    teamId,
  )
  const validTiming = quote?.timing === 'PERIOD_END'
    ? Number.isFinite(Date.parse(quote.next_period_end ?? ''))
    : quote?.timing === 'IMMEDIATE' && quote.preview_fingerprint?.trim()
      && Number.isFinite(Date.parse(quote.proration_timestamp ?? ''))
  if (!hasQuotedTotal(quote) || !validTiming
    || (quote.forfeited_credit_minor !== undefined && !validQuotedAmount(quote.forfeited_credit_minor))) {
    throw clientPlatformError(502, 'INVALID_CHANGE_PREVIEW')
  }
  return quote
}

export async function changeSubscriptionPlan(
  input: ChangeSubscriptionPlanInput,
  teamId = getCurrentTeamId(),
): Promise<ChangeSubscriptionPlanResult> {
  const paymentInstrumentId = input.paymentInstrumentId?.trim()
  const providerCode = input.providerCode?.trim()
  return scopedBillingPost<ChangeSubscriptionPlanResult>(
    `/subscription/billing/subscriptions/${encodeURIComponent(input.subscriptionId)}:change-plan`,
    {
      target_plan_id: input.targetPlanId,
      target_billing_interval: input.targetBillingInterval,
      ...(input.timing ? { timing: input.timing } : {}),
      ...(paymentInstrumentId ? { payment_instrument_id: paymentInstrumentId } : {}),
      ...(providerCode ? { provider_code: providerCode } : {}),
      ...(input.prorationTimestamp ? { proration_timestamp: input.prorationTimestamp } : {}),
      ...(input.previewFingerprint ? { preview_fingerprint: input.previewFingerprint } : {}),
      ...(input.acknowledgeForfeitedCredit ? { acknowledge_forfeited_credit: true } : {}),
      idempotency_key: input.idempotencyKey,
    },
    teamId,
  )
}

export async function cancelScheduledSubscriptionChange(
  subscriptionId: string,
  teamId = getCurrentTeamId(),
): Promise<{ subscription?: Subscription }> {
  const result = await scopedBillingPost<{ subscription?: Subscription }>(
    `/subscription/billing/subscriptions/${encodeURIComponent(subscriptionId)}/scheduled-change:cancel`,
    {},
    teamId,
  )
  if (!result.subscription || result.subscription.subscription_id !== subscriptionId || result.subscription.pending_change) {
    throw clientPlatformError(409, 'SUBSCRIPTION_STATE_CONFLICT')
  }
  return result
}

interface RenewalDecision {
  workspace: string
  reviewKey: string
  reason?: string
}

export async function setSubscriptionCancelAtPeriodEnd(
  input: RenewalDecision,
  teamId = getCurrentTeamId(),
): Promise<{ subscription?: Subscription }> {
  const isCurrent = () => Boolean(input.workspace) && teamId === getCurrentTeamId()
    && input.workspace === currentWorkspaceSessionKey()
  if (!isCurrent()) throw clientPlatformError(401, 'SUBSCRIPTION_UNAUTHENTICATED')
  const subscriptions = await fetchSubscriptions({ teamId, signal: AbortSignal.timeout(8_000) })
  const target = pickCancelableSubscription(subscriptions)
  if (!isCurrent() || !target?.subscription_id || !input.reviewKey
    || renewalReviewKey(target) !== input.reviewKey) {
    throw clientPlatformError(409, 'SUBSCRIPTION_STATE_CONFLICT')
  }
  const immediate = target.status === 'SUBSCRIPTION_STATUS_PAST_DUE'
  const cancel = immediate || !isSubscriptionPausedAtPeriodEnd(target)
  const result = await scopedBillingPost<{ subscription?: Subscription }>(
    `/subscription/billing/subscriptions/${encodeURIComponent(target.subscription_id)}:cancel-at-period-end`,
    {
      cancel_at_period_end: cancel,
      ...(input.reason?.trim() ? { reason: input.reason.trim() } : {}),
    },
    teamId,
  )
  const updated = result.subscription
  if (!updated || updated.subscription_id !== target.subscription_id
    || (immediate
      ? updated.status !== 'SUBSCRIPTION_STATUS_CANCELLED'
      : updated.status !== 'SUBSCRIPTION_STATUS_ACTIVE'
        || Boolean(updated.cancel_at_period_end) !== cancel
        || (!cancel && isSubscriptionPausedAtPeriodEnd(updated)))) {
    throw clientPlatformError(409, 'SUBSCRIPTION_STATE_CONFLICT')
  }
  return result
}

type PayPastDueMutationVariables = PayPastDueSubscriptionInvoiceInput & { teamId?: string }

export async function payPastDueSubscriptionInvoice(
  input: PayPastDueMutationVariables,
  teamId = input.teamId ?? getCurrentTeamId(),
): Promise<PayPastDueSubscriptionInvoiceResult> {
  if (!teamId) throw clientPlatformError(401, 'SUBSCRIPTION_UNAUTHENTICATED')
  const workspace = currentWorkspaceSessionKey(teamId)
  const current = await readPastDueQuote(teamId)
  if (!current || current.subscriptionId !== input.subscriptionId || current.key !== input.reviewedQuote) {
    throw clientPlatformError(409, 'PAST_DUE_QUOTE_CHANGED')
  }
  const instrument = input.paymentInstrumentId?.trim()
  const mandate = input.mandateId?.trim()
  const provider = input.providerCode?.trim()
  const validSelection = provider ? !instrument && !mandate : instrument && mandate
  if (!validSelection) throw clientPlatformError(409, 'PAST_DUE_QUOTE_CHANGED')
  return scopedBillingPost<PayPastDueSubscriptionInvoiceResult>(
    `/subscription/billing/subscriptions/${encodeURIComponent(input.subscriptionId)}:pay-past-due`,
    {
      payment_instrument_id: instrument,
      provider_code: provider,
      // Choose the contract before sending. Never retry an ambiguous charge
      // under another contract after an error or a lost response.
      idempotency_key: current.useV10 ? input.idempotencyKey : undefined,
      reviewed_payment: current.useV10 ? undefined : {
        idempotency_key: input.idempotencyKey,
        mandate_id: mandate,
        quote: current.review,
      },
    },
    teamId,
    workspace,
  )
}

type PreviewCheckoutMutationVariables =
  | (PreviewSubscriptionCheckoutInput & { teamId?: string })
  | { teamId?: string; body: Record<string, unknown> }

export const usePreviewSubscriptionCheckoutMutation = createScopedMutation<
  SubscriptionCheckoutPreview,
  PreviewCheckoutMutationVariables
>({
  resolveMeta: ({ teamId }) => ({ teamId }),
  mutationFn: (vars, ctx) =>
    'body' in vars
      ? scopedBillingPost<SubscriptionCheckoutPreview>(
          '/subscription/billing/checkout:preview',
          vars.body,
          ctx.capturedTeamId,
        )
      : previewSubscriptionCheckout(vars, ctx.capturedTeamId),
})

type CreateCheckoutMutationVariables =
  | (CreateSubscriptionCheckoutInput & { teamId?: string })
  | { teamId?: string; idempotencyKey?: string; body: Record<string, unknown> }

export const useCreateSubscriptionCheckoutMutation = createScopedMutation<
  CreateSubscriptionCheckoutResult,
  CreateCheckoutMutationVariables
>({
  resolveMeta: (vars) => ({ teamId: vars.teamId, idempotencyKey: vars.idempotencyKey }),
  mutationFn: (vars, ctx) =>
    'body' in vars
      ? scopedBillingPost<CreateSubscriptionCheckoutResult>(
          '/subscription/billing/checkout',
          {
            ...vars.body,
            ...(vars.idempotencyKey && !vars.body.idempotency_key
              ? { idempotency_key: vars.idempotencyKey }
              : {}),
          },
          ctx.capturedTeamId,
        )
      : createSubscriptionCheckout(vars, ctx.capturedTeamId),
  invalidateKeys: stalePaymentMethods,
  onCacheWrite: (queryClient, data, _vars, ctx) => {
    if (data.status === 'ACTIVATED') {
      invalidateTeamBillingCache(queryClient, ctx.capturedTeamId)
    }
  },
})

type PreviewChangeMutationVariables =
  | (PreviewSubscriptionChangeInput & { teamId?: string })
  | { teamId?: string; subscriptionId: string; body: Record<string, unknown> }

export const usePreviewSubscriptionChangeMutation = createScopedMutation<
  SubscriptionChangePreview,
  PreviewChangeMutationVariables
>({
  resolveMeta: ({ teamId }) => ({ teamId }),
  mutationFn: (vars, ctx) =>
    'body' in vars
      ? scopedBillingPost<SubscriptionChangePreview>(
          `/subscription/billing/subscriptions/${encodeURIComponent(vars.subscriptionId)}/change:preview`,
          vars.body,
          ctx.capturedTeamId,
        )
      : previewSubscriptionChange(vars, ctx.capturedTeamId),
})

type ChangePlanMutationVariables =
  | (ChangeSubscriptionPlanInput & { teamId?: string })
  | { teamId?: string; subscriptionId: string; idempotencyKey?: string; body: Record<string, unknown> }

export const useChangeSubscriptionPlanMutation = createScopedMutation<
  ChangeSubscriptionPlanResult,
  ChangePlanMutationVariables
>({
  resolveMeta: (vars) => ({ teamId: vars.teamId, idempotencyKey: vars.idempotencyKey }),
  mutationFn: (vars, ctx) =>
    'body' in vars
      ? scopedBillingPost<ChangeSubscriptionPlanResult>(
          `/subscription/billing/subscriptions/${encodeURIComponent(vars.subscriptionId)}:change-plan`,
          {
            ...vars.body,
            ...(vars.idempotencyKey && !vars.body.idempotency_key
              ? { idempotency_key: vars.idempotencyKey }
              : {}),
          },
          ctx.capturedTeamId,
        )
      : changeSubscriptionPlan(vars, ctx.capturedTeamId),
  invalidateKeys: stalePaymentMethods,
  onCacheWrite: (queryClient, data, _vars, ctx) => {
    if (data.status === 'APPLIED' || data.status === 'SCHEDULED') {
      invalidateTeamBillingCache(queryClient, ctx.capturedTeamId)
    }
  },
})

export const useCancelSubscriptionAtPeriodEndMutation = createScopedMutation<
  { subscription?: Subscription },
  RenewalDecision & { teamId: string }
>({
  resolveMeta: ({ teamId }) => ({ teamId }),
  mutationFn: (input, ctx) => setSubscriptionCancelAtPeriodEnd(input, ctx.capturedTeamId),
  invalidateKeys: (teamId, data) => data ? [] : [billingKeys.subscriptionsRoot(teamId)],
  onCacheWrite: (queryClient, _data, _vars, ctx) => {
    invalidateTeamBillingCache(queryClient, ctx.capturedTeamId)
  },
})

export const useCancelScheduledSubscriptionChangeMutation = createScopedMutation<
  { subscription?: Subscription },
  { teamId?: string; subscriptionId: string }
>({
  resolveMeta: ({ teamId }) => ({ teamId }),
  mutationFn: ({ subscriptionId }, ctx) =>
    cancelScheduledSubscriptionChange(subscriptionId, ctx.capturedTeamId),
  onCacheWrite: (queryClient, _data, _vars, ctx) => {
    invalidateTeamBillingCache(queryClient, ctx.capturedTeamId)
  },
})

export const usePayPastDueSubscriptionMutation = createScopedMutation<
  PayPastDueSubscriptionInvoiceResult,
  PayPastDueMutationVariables
>({
  resolveMeta: (vars) => ({ teamId: vars.teamId, idempotencyKey: vars.idempotencyKey }),
  mutationFn: (vars, ctx) => payPastDueSubscriptionInvoice(vars, ctx.capturedTeamId),
  invalidateKeys: stalePaymentMethods,
  onCacheWrite: (queryClient, data, _vars, ctx) => {
    if (data.status === 'PAID') {
      invalidateTeamBillingCache(queryClient, ctx.capturedTeamId)
    }
  },
})

interface CodeAttempt {
  code: string
  teamId: string
  workspace: string
  idempotencyKey: string
}

type CodeReceipt =
  | { kind: 'discount'; discount: ActiveSubscriptionDiscount }
  | { kind: 'credit'; amount: number; currency: string; pending: boolean }
  | { kind: 'plan'; subscriptionId: string; outcome?: string }

function codeReceipt(response: RedeemCodeResponse, attempt: CodeAttempt): CodeReceipt {
  const discount = response?.applied_discount
  const receipt = response?.redemption
  const unknown = () => clientPlatformError(502, 'REDEMPTION_NOT_CONFIRMED')
  const hasId = (id: unknown): id is string => typeof id === 'string' && Boolean(id.trim())
  if (discount) {
    if (receipt || !hasId(discount.applied_discount_id) || typeof discount.promotion_code !== 'string'
      || discount.promotion_code.trim().toUpperCase() !== attempt.code.toUpperCase()) throw unknown()
    return { kind: 'discount', discount }
  }

  if (!hasId(receipt?.activation_code_redemption_id) || receipt.team_id !== attempt.teamId
    || receipt.idempotency_key !== attempt.idempotencyKey
    || workspaceSessionKey(receipt.redeemed_by_user_id, receipt.team_id) !== attempt.workspace) {
    throw unknown()
  }

  const status = receipt.wallet_status
  if (status === 'WALLET_CREDIT_STATUS_GRANTING' || status === 'WALLET_CREDIT_STATUS_GRANTED') {
    const amount = receipt.wallet_amount_minor
    const currency = receipt.wallet_currency
    if (receipt.subscription_id || !validQuotedAmount(amount) || Number(amount) <= 0
      || typeof currency !== 'string' || !/^[A-Z]{3}$/.test(currency)) throw unknown()
    return { kind: 'credit', amount: Number(amount), currency, pending: status === 'WALLET_CREDIT_STATUS_GRANTING' }
  }
  if (status === 'WALLET_CREDIT_STATUS_FAILED' || status === 'WALLET_CREDIT_STATUS_REVOKING'
    || status === 'WALLET_CREDIT_STATUS_REVOKED') {
    throw clientPlatformError(409, 'REDEMPTION_CREDIT_UNAVAILABLE')
  }
  // A replay returns the existing receipt without repeating the original grant outcome.
  if ((status && status !== 'WALLET_CREDIT_STATUS_UNSPECIFIED') || !hasId(receipt.subscription_id)) throw unknown()
  return { kind: 'plan', subscriptionId: receipt.subscription_id, outcome: response.outcome }
}

export const useRedeemActivationCodeMutation = createScopedMutation<CodeReceipt, CodeAttempt>({
  resolveMeta: ({ teamId, idempotencyKey }) => ({ teamId, idempotencyKey }),
  mutationFn: async (attempt, ctx) => {
    const result = await scopedBillingPost<RedeemCodeResponse>(
      '/subscription/activation-codes:redeem',
      { code: attempt.code, idempotency_key: attempt.idempotencyKey },
      ctx.capturedTeamId,
      attempt.workspace,
    )
    return codeReceipt(result, attempt)
  },
  onCacheWrite: (queryClient, data, _vars, ctx) => {
    if (data.kind === 'credit' && data.pending) {
      schedulePostSettlementRefresh(queryClient, ctx.capturedTeamId)
    } else {
      invalidateTeamBillingCache(queryClient, ctx.capturedTeamId)
    }
  },
})
