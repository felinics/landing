import { getUsersMe } from '@memohai/sdk'
import { useQuery } from '@tanstack/react-query'
import { getAuthRequestVersion } from '../sync/auth-session'
import { pollUntil } from '../sync/polling'
import { dataPlaneTeamHeaders, sdkRawFetch } from '../transport/client'
import { apiErrorStatus, PlatformApiError } from '../transport/errors'
import { authKeys, fetchCurrentUser } from './auth.queries'
import {
  classifyRuntimeStatus,
  fetchTeamRuntime,
  fetchTeams,
  resolveInvitationToken,
  WorkspaceAccountChangedError,
} from './teams.queries'

// Accept commits membership in IAM. The worker then projects the member into
// the workspace. Until that happens even an active runtime can return 401.
async function checkAccess(teamId: string, userId: string, signal: AbortSignal): Promise<'missing' | 'projecting' | 'ready'> {
  async function checkSession(probe: AbortSignal) {
    if ((await fetchCurrentUser(probe)).id !== userId) {
      throw new WorkspaceAccountChangedError()
    }
  }

  // History survives both reload and login changes in another tab. A shared
  // membership alone cannot prove that this is the accepting account.
  await checkSession(signal)
  const teams = await fetchTeams(signal)
  if (!teams.some((team) => team.team_id === teamId)) return 'missing'

  // Setup handles provisioning and recovery without requiring a profile.
  const runtime = await fetchTeamRuntime(teamId, signal)
  if (classifyRuntimeStatus(runtime.status) !== 'active') {
    // No workspace profile is available to confirm the viewer at this stage.
    await checkSession(signal)
    return 'ready'
  }

  const outcome = await pollUntil({
    signal,
    timeoutMs: 5_000,
    intervalMs: (attempt) => Math.min(attempt * 180, 900),
    check: async (probe, attempt) => {
      try {
        // Only this read between acceptance and entry may wait for projection.
        // Keep the SDK's credentials and team scope, but verify a 401 against
        // IAM before treating it as expiry of the whole browser session.
        const { data } = await getUsersMe({
          headers: dataPlaneTeamHeaders(teamId),
          fetch: sdkRawFetch(),
          signal: probe,
          throwOnError: true,
        })
        if (data?.id !== userId) throw new PlatformApiError(403, 'Workspace identity changed')
        return { done: true }
      } catch (error) {
        if (apiErrorStatus(error) !== 401) throw error
        if (attempt === 1) await checkSession(probe)
        return { done: false }
      }
    },
  })
  if (outcome.status === 'timeout') await checkSession(signal)
  return outcome.status === 'resolved' ? 'ready' : 'projecting'
}

export function useInviteAccessQuery(teamId: string, userId: string, session: number, pendingToken?: string) {
  return useQuery({
    queryKey: [...authKeys.all, 'invite-access', teamId, userId, session, pendingToken],
    networkMode: 'always',
    refetchOnMount: 'always',
    gcTime: 0,
    retry: false,
    queryFn: async ({ signal }) => {
      const version = getAuthRequestVersion()
      const timeout = AbortSignal.timeout(12_000)
      const request = typeof AbortSignal.any === 'function' ? AbortSignal.any([signal, timeout]) : signal
      const access = await checkAccess(teamId, userId, request)
      if (access === 'missing' && pendingToken) {
        // A stale roster and a consumed email invitation can coexist. Only
        // return to the accept form if IAM still offers a valid preview.
        await resolveInvitationToken(pendingToken, request)
      }
      if (version !== getAuthRequestVersion()) throw new WorkspaceAccountChangedError()
      return access
    },
  })
}
