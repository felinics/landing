import { useQuery } from '@tanstack/react-query'
import {
  deleteBotsByBotIdContainerEgressProxy,
  getBotsByBotIdContainerEgressProxy,
  putBotsByBotIdContainerEgressProxy,
  type ContainerEgressProxy,
  type ContainerEgressProxySettings,
} from '@memohai/sdk'
import { getMessages } from '@/infra/i18n'
import { currentWorkspaceSessionKey } from '../account/workspace-session'
import { QUERY_KEY_HEADS } from '../sync/query-keys'
import { createScopedMutation } from '../sync/scoped-mutation'
import { dataPlaneTeamHeaders } from '../transport/client'
import { UserFacingError } from '../transport/errors'

export type WorkspaceEgressProxy = ContainerEgressProxy
export type WorkspaceProxyChange = ContainerEgressProxySettings | 'clear' | undefined

interface Target {
  readonly teamId: string
  readonly botId: string
  readonly containerId: string
  readonly scope: string
}

interface Change extends Target {
  readonly previous?: WorkspaceEgressProxy
  readonly connected: () => boolean
  readonly change: () => WorkspaceProxyChange
}

function proxyKey({ teamId, botId, scope, containerId }: Target) {
  return [QUERY_KEY_HEADS.container, 'egress-proxy', teamId, botId, scope, containerId] as const
}

export function useWorkspaceEgressQuery(target: Target, editing: boolean, startedAt: number) {
  return useQuery({
    queryKey: proxyKey(target),
    enabled: Boolean(target.scope && target.botId && target.teamId) && !editing,
    queryFn: async ({ signal }) => {
      const { data } = await getBotsByBotIdContainerEgressProxy({
        path: { bot_id: target.botId },
        headers: dataPlaneTeamHeaders(target.teamId),
        signal,
        throwOnError: true,
      })
      return data ?? { configured: false }
    },
    retry: false,
    gcTime: 0,
    staleTime: 0,
    refetchOnWindowFocus: true,
    refetchInterval: ({ state }) => {
      const proxy = state.data
      if (editing || state.error || !proxy?.configured) return false
      return proxy.state === 'applying' && !proxy.fault && Date.now() - startedAt < 30_000 ? 2_000 : 10_000
    },
  })
}

export const useUpdateWorkspaceEgressMutation = createScopedMutation<WorkspaceEgressProxy, Change>({
  networkMode: 'always',
  gcTime: 0,
  resolveMeta: ({ teamId }) => ({ teamId }),
  mutationFn: async (target, ctx) => {
    const change = target.change()
    if (!change) throw new UserFacingError(getMessages().errors_workspace_state_changed())
    const options = {
      path: { bot_id: target.botId },
      headers: ctx.dataPlaneHeaders,
      signal: AbortSignal.timeout(65_000),
      throwOnError: true as const,
    }
    const response = change === 'clear'
      ? await deleteBotsByBotIdContainerEgressProxy(options)
      : await putBotsByBotIdContainerEgressProxy({ ...options, body: change })
    return response.data ?? { configured: change !== 'clear' }
  },
  onCacheWrite: (client, result, target, ctx) => {
    if (!ctx.isCurrentTeam() || currentWorkspaceSessionKey() !== target.scope || !target.connected()) return
    const queryKey = proxyKey(target)
    if (!client.getQueryState(queryKey)) return
    void client.cancelQueries({ queryKey })
    client.setQueryData(queryKey, result)
  },
  invalidateKeys: (_teamId, _data, target) => [proxyKey(target)],
})
