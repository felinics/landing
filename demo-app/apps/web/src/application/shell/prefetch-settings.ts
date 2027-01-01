import type { QueryClient } from '@tanstack/react-query'
import {
  authKeys,
  billingKeys,
  botKeys,
  canManageTeamRole,
  canUseBotList,
  dataPlaneTeamHeaders,
  fetchBillingProfile,
  fetchBillingSettings,
  fetchBillingUsage,
  fetchCurrentUser,
  fetchPaymentOptions,
  fetchSandboxMetrics,
  fetchSubscriptions,
  fetchTeams,
  fetchWallet,
  hasWorkspaceScope,
  integrationKeys,
  listPaymentMethods,
  platformJson,
  platformJsonOrNull,
  prefetchProvidersWorkspace,
  sdkClient,
  SUPPORT_TICKET_LIST_LIMIT,
  supportKeys,
  teamKeys,
  type AppCategory,
  type BotsBot,
  type BotsListResult,
  type ListInvoicesResponse,
  type StorefrontResponse,
  type SupportTicket,
  type TeamSummary,
} from '@/data'
import { activeEdition } from '@/editions'
import { canManageBotPermissions } from '@/modules/bots/shared/permissions'
import {
  browsableCategories,
  SECTION_PREVIEW_LIMIT,
} from '@/pages/settings/supermarket/category-sections'
import { afterUsageDay, recentUsageDays } from '@/shared/format/usage-dates'

const SETTINGS_PREFETCH_STALE_MS = 30_000
const CATALOG_PREFETCH_STALE_MS = 5 * 60_000
const MENU_OPEN_REFRESH_STALE_MS = 10_000
const MEMOH_NAMESPACE = 'memoh'
const DEFAULT_STOREFRONT_SURFACE = 'STOREFRONT_SURFACE_DEFAULT'
const DEFAULT_INVOICES_PAGE_SIZE = 10
const DEFAULT_USAGE_RECORDS_LIMIT = 20
const MAX_PREFETCHED_SUPERMARKET_CATEGORIES = 6

export interface PrefetchSettingsOptions {
  readonly supportsPlatformAccount?: boolean
}

function resolveTargetBotId(
  queryClient: QueryClient,
  teamId: string,
  activeBotId?: string | null,
): string {
  const bots = queryClient.getQueryState<BotsListResult>(botKeys.list(teamId))
  if (bots?.status !== 'success' || !canUseBotList(bots)) return ''
  const items =
    bots.data?.items?.filter((bot) => {
      const botId = bot.id?.trim() ?? ''
      const detail = botId
        ? queryClient.getQueryData<BotsBot>(botKeys.detail(teamId, botId))
        : undefined
      return canManageBotPermissions(detail?.current_user_permissions ?? bot.current_user_permissions)
    }) ?? []
  const trimmed = activeBotId?.trim() ?? ''
  if (trimmed && items.some((bot) => bot.id === trimmed)) {
    return trimmed
  }
  return items[0]?.id ?? ''
}

function canPrefetchAdminFinance(queryClient: QueryClient, teamId: string): boolean {
  const teams = queryClient.getQueryState<TeamSummary[]>(teamKeys.list())
  if (teams?.status !== 'success') return false
  return canManageTeamRole(teams.data?.find((team) => team.team_id === teamId)?.role)
}

async function prefetchSupermarketCatalog(queryClient: QueryClient, teamId: string): Promise<void> {
  if (!hasWorkspaceScope(teamId)) return
  const headers = dataPlaneTeamHeaders(teamId)

  void queryClient.prefetchQuery({
    queryKey: integrationKeys.supermarketRegistries(teamId),
    queryFn: async ({ signal }) =>
      (
        await sdkClient.get({
          url: '/supermarket/registries',
          headers,
          signal,
          throwOnError: true,
        })
      ).data,
    staleTime: CATALOG_PREFETCH_STALE_MS,
  })

  try {
    const categoriesResult = await queryClient.ensureQueryData<{ data?: AppCategory[] }>({
      queryKey: integrationKeys.supermarketCategories(teamId),
      queryFn: async ({ signal }) =>
        (
          await sdkClient.get({
            url: '/supermarket/categories',
            headers,
            signal,
            throwOnError: true,
          })
        ).data as { data?: AppCategory[] },
      staleTime: CATALOG_PREFETCH_STALE_MS,
    })

    const categories = browsableCategories(categoriesResult?.data ?? []).slice(
      0,
      MAX_PREFETCHED_SUPERMARKET_CATEGORIES,
    )
    for (const category of categories) {
      const query = {
        category: category.id,
        page: 1,
        limit: SECTION_PREVIEW_LIMIT,
        sort: 'relevance' as const,
      }
      void queryClient.prefetchQuery({
        queryKey: integrationKeys.supermarketApps(teamId, query),
        queryFn: async ({ signal }) =>
          (
            await sdkClient.get({
              url: '/supermarket/apps',
              query,
              headers,
              signal,
              throwOnError: true,
            })
          ).data,
        staleTime: CATALOG_PREFETCH_STALE_MS,
      })
    }
  } catch {
    // Non-blocking warm-up; Supermarket page handles error UI when opened.
  }
}

function prefetchBotTokenUsage(
  queryClient: QueryClient,
  teamId: string,
  activeBotId?: string | null,
): void {
  if (!hasWorkspaceScope(teamId)) return
  const botId = resolveTargetBotId(queryClient, teamId, activeBotId)
  if (!botId) return

  const headers = dataPlaneTeamHeaders(teamId)
  const { start: from, end } = recentUsageDays(7)
  const to = afterUsageDay(end)

  const summaryQuery = {
    from,
    to,
    model_id: undefined,
    session_type: undefined,
  }
  void queryClient.prefetchQuery({
    queryKey: botKeys.tokenUsage(teamId, botId, summaryQuery),
    queryFn: async ({ signal }) =>
      (
        await sdkClient.get({
          url: '/bots/{bot_id}/token-usage',
          path: { bot_id: botId },
          query: { from, to },
          headers,
          signal,
          throwOnError: true,
        })
      ).data,
    staleTime: SETTINGS_PREFETCH_STALE_MS,
  })

  const recordsQuery = {
    from,
    to,
    model_id: undefined,
    session_type: undefined,
    limit: DEFAULT_USAGE_RECORDS_LIMIT,
    offset: 0,
  }
  void queryClient.prefetchQuery({
    queryKey: botKeys.tokenUsageRecords(teamId, botId, recordsQuery),
    queryFn: async ({ signal }) =>
      (
        await sdkClient.get({
          url: '/bots/{bot_id}/token-usage/records',
          path: { bot_id: botId },
          query: { from, to, limit: DEFAULT_USAGE_RECORDS_LIMIT, offset: 0 },
          headers,
          signal,
          throwOnError: true,
        })
      ).data,
    staleTime: SETTINGS_PREFETCH_STALE_MS,
  })
}

function prefetchCloudBillingWorkspace(
  queryClient: QueryClient,
  teamId: string,
  staleTime: number,
): void {
  if (!teamId) return

  void queryClient.prefetchQuery({
    queryKey: billingKeys.llmUsage(teamId),
    queryFn: ({ signal }) => fetchBillingUsage(teamId, signal),
    staleTime,
  })

  void queryClient.prefetchQuery({
    queryKey: billingKeys.subscriptions(teamId, MEMOH_NAMESPACE, false),
    queryFn: ({ signal }) =>
      fetchSubscriptions({
        namespace: MEMOH_NAMESPACE,
        includeHistory: false,
        teamId,
        signal,
      }),
    staleTime,
  })

  void queryClient.prefetchQuery({
    queryKey: billingKeys.subscriptions(teamId, MEMOH_NAMESPACE, true),
    queryFn: ({ signal }) =>
      fetchSubscriptions({
        namespace: MEMOH_NAMESPACE,
        includeHistory: true,
        teamId,
        signal,
      }),
    staleTime,
  })

  void queryClient.prefetchQuery({
    queryKey: billingKeys.wallet(teamId),
    queryFn: ({ signal }) => fetchWallet(teamId, signal),
    staleTime,
  })

  void queryClient.prefetchQuery({
    queryKey: billingKeys.storefront(teamId, MEMOH_NAMESPACE, DEFAULT_STOREFRONT_SURFACE, ''),
    queryFn: ({ signal }) =>
      platformJson<StorefrontResponse>(
        `/subscription/storefront?namespace=${MEMOH_NAMESPACE}&surface=${DEFAULT_STOREFRONT_SURFACE}`,
        { signal },
        { teamId },
      ),
    staleTime,
  })

  void queryClient.prefetchQuery({
    queryKey: billingKeys.sandboxMetrics(teamId),
    queryFn: ({ signal }) => fetchSandboxMetrics(teamId, signal),
    staleTime,
  })

  void queryClient.prefetchQuery({
    queryKey: supportKeys.tickets(teamId),
    queryFn: async ({ signal }): Promise<SupportTicket[]> => {
      const payload = await platformJson<{ tickets?: SupportTicket[] }>(
        `/support/tickets?limit=${SUPPORT_TICKET_LIST_LIMIT}`,
        { signal },
        { teamId },
      )
      return payload.tickets ?? []
    },
    staleTime,
  })

  if (!canPrefetchAdminFinance(queryClient, teamId)) return

  void queryClient.prefetchQuery({
    queryKey: billingKeys.invoices(teamId, 1, DEFAULT_INVOICES_PAGE_SIZE),
    queryFn: async ({ signal }): Promise<ListInvoicesResponse> => {
      const payload = await platformJsonOrNull<ListInvoicesResponse>(
        `/finance/invoices?limit=${DEFAULT_INVOICES_PAGE_SIZE}&offset=0`,
        { signal },
        { teamId },
      )
      return {
        invoices: payload?.invoices ?? [],
        total: payload?.total ?? 0,
      }
    },
    staleTime,
  })

  void queryClient.prefetchQuery({
    queryKey: billingKeys.paymentMethods(teamId),
    queryFn: ({ signal }) => listPaymentMethods(teamId, signal),
    staleTime,
  })

  void queryClient.prefetchQuery({
    queryKey: billingKeys.paymentOptions(teamId, 0),
    queryFn: ({ signal }) => fetchPaymentOptions(0, teamId, signal),
    staleTime,
  })

  void queryClient.prefetchQuery({
    queryKey: billingKeys.billingProfile(teamId),
    queryFn: ({ signal }) => fetchBillingProfile(teamId, signal),
    staleTime,
  })

  void queryClient.prefetchQuery({
    queryKey: billingKeys.llmSettings(teamId),
    queryFn: ({ signal }) => fetchBillingSettings(teamId, signal),
    staleTime,
  })
}

/**
 * Warms React Query caches across Billing, Usage, Token Usage, Providers, and Supermarket
 * so opening the User Menu or Settings overlay renders with zero loading spinner.
 */
export function prefetchSettingsWorkspace(
  queryClient: QueryClient,
  teamId: string,
  activeBotId?: string | null,
  options: PrefetchSettingsOptions = {},
): void {
  activeEdition.preloadSettingsChunks?.()
  prefetchProvidersWorkspace(queryClient, teamId)
  void prefetchSupermarketCatalog(queryClient, teamId)
  prefetchBotTokenUsage(queryClient, teamId, activeBotId)

  if (options.supportsPlatformAccount !== false && teamId) {
    prefetchCloudBillingWorkspace(queryClient, teamId, SETTINGS_PREFETCH_STALE_MS)
  }
}

/**
 * Refreshes stale User Menu account/quota/subscription/team queries in the background when the
 * menu opens without clearing existing cached values.
 */
export function refreshUserMenuWorkspace(
  queryClient: QueryClient,
  teamId: string,
  options: PrefetchSettingsOptions = {},
): void {
  activeEdition.preloadSettingsChunks?.()
  if (options.supportsPlatformAccount === false) return

  void queryClient.prefetchQuery({
    queryKey: authKeys.me(),
    queryFn: ({ signal }) => fetchCurrentUser(signal),
    staleTime: MENU_OPEN_REFRESH_STALE_MS,
  })

  void queryClient.prefetchQuery({
    queryKey: teamKeys.list(),
    queryFn: ({ signal }) => fetchTeams(signal),
    staleTime: MENU_OPEN_REFRESH_STALE_MS,
  })

  if (!teamId) return

  void queryClient.prefetchQuery({
    queryKey: billingKeys.llmUsage(teamId),
    queryFn: ({ signal }) => fetchBillingUsage(teamId, signal),
    staleTime: MENU_OPEN_REFRESH_STALE_MS,
  })

  void queryClient.prefetchQuery({
    queryKey: billingKeys.subscriptions(teamId, MEMOH_NAMESPACE, false),
    queryFn: ({ signal }) =>
      fetchSubscriptions({
        namespace: MEMOH_NAMESPACE,
        includeHistory: false,
        teamId,
        signal,
      }),
    staleTime: MENU_OPEN_REFRESH_STALE_MS,
  })

  void queryClient.prefetchQuery({
    queryKey: billingKeys.storefront(teamId, MEMOH_NAMESPACE, DEFAULT_STOREFRONT_SURFACE, ''),
    queryFn: ({ signal }) =>
      platformJson<StorefrontResponse>(
        `/subscription/storefront?namespace=${MEMOH_NAMESPACE}&surface=${DEFAULT_STOREFRONT_SURFACE}`,
        { signal },
        { teamId },
      ),
    staleTime: MENU_OPEN_REFRESH_STALE_MS,
  })

  void queryClient.prefetchQuery({
    queryKey: supportKeys.tickets(teamId),
    queryFn: async ({ signal }): Promise<SupportTicket[]> => {
      const payload = await platformJson<{ tickets?: SupportTicket[] }>(
        `/support/tickets?limit=${SUPPORT_TICKET_LIST_LIMIT}`,
        { signal },
        { teamId },
      )
      return payload.tickets ?? []
    },
    staleTime: MENU_OPEN_REFRESH_STALE_MS,
  })
}
