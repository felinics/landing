import { useMutation, useQuery, useQueryClient, type MutationFilters, type Query, type QueryClient } from '@tanstack/react-query'
import { getCurrentTeamId, setCurrentTeamId, useCurrentTeamId } from '../transport/client'
import { PlatformApiError, platformJson } from '../transport/platform'
import { apiErrorStatus } from '../transport/errors'
import { invalidateAccessSessionCache } from '../sync/auth-session'
import { QUERY_KEY_HEADS } from '../sync/query-keys'
import { createScopedMutation } from '../sync/scoped-mutation'
import { authKeys, fetchBrowserSessionUser, type PlatformUserProfile } from './auth.queries'

export type TeamRole =
  | 'TEAM_ROLE_OWNER'
  | 'TEAM_ROLE_ADMIN'
  | 'TEAM_ROLE_MEMBER'
  | 'TEAM_ROLE_UNSPECIFIED'

export function normalizeTeamRole(role?: string): TeamRole {
  const value = typeof role === 'string' ? role.trim().toUpperCase() : ''
  if (value === 'OWNER' || value === 'TEAM_ROLE_OWNER') return 'TEAM_ROLE_OWNER'
  if (value === 'ADMIN' || value === 'TEAM_ROLE_ADMIN') return 'TEAM_ROLE_ADMIN'
  if (value === 'MEMBER' || value === 'TEAM_ROLE_MEMBER') return 'TEAM_ROLE_MEMBER'
  return 'TEAM_ROLE_UNSPECIFIED'
}

export function canManageTeamRole(role?: string): boolean {
  const normalized = normalizeTeamRole(role)
  return normalized === 'TEAM_ROLE_OWNER' || normalized === 'TEAM_ROLE_ADMIN'
}

export type ClassifiedRuntimeStatus = 'active' | 'provisioning' | 'failed' | 'unavailable' | 'unknown'

export function classifyRuntimeFailure(error: unknown): 'unauthorized' | 'unavailable' | 'unknown' {
  const status = apiErrorStatus(error)
  if (status === 401) return 'unauthorized'
  // The portal answers PENDING before provisioning starts. A 404 can also
  // mean membership was revoked while the team list was still cached.
  if (status === 403 || status === 404) return 'unavailable'
  return 'unknown'
}

export function classifyRuntimeStatus(status: string | undefined): ClassifiedRuntimeStatus {
  const upper = (status ?? '').trim().toUpperCase()
  switch (upper) {
    case 'READY':
    case 'ACTIVE':
      return 'active'
    case 'PENDING':
    case 'PROVISIONING':
    case 'CREATING':
    case 'INITIALIZING':
    case 'STARTING':
      return 'provisioning'
    case 'FAILED':
      return 'failed'
    case 'DELETING':
    case 'DELETED':
      return 'unavailable'
    default:
      return 'unknown'
  }
}

export function deriveTeamSlug(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s-]+/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
}

function randomSlugSuffix(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(4)
    crypto.getRandomValues(bytes)
    return Array.from(bytes, (b) => b.toString(36).padStart(2, '0')).join('').slice(0, 6)
  }
  return Math.random().toString(36).slice(2, 8).padEnd(6, '0')
}

export function buildAutoTeamSlug(name: string, attempt = 0): string {
  const derived = deriveTeamSlug(name)
  if (attempt === 0 && derived.length > 0) {
    return derived
  }
  const base = (derived || 'team').slice(0, 40).replace(/-+$/g, '') || 'team'
  return `${base}-${randomSlugSuffix()}`
}

export interface TeamSummary {
  team_id: string
  name?: string
  slug?: string
  avatar_url?: string
  description?: string
  role?: string
}

export interface CreateTeamInput {
  name: string
  slug?: string
  description?: string
  avatar_url?: string
}

export interface UpdateTeamInput {
  teamId: string
  name?: string
  slug?: string
  description?: string
  avatar_url?: string
}

export interface TeamRuntimeInfo {
  team_id?: string
  status?: string
  ready_at?: string
  request_id?: string
  trace_id?: string
}

export interface TeamMember {
  team_id: string
  user_id: string
  role: TeamRole | string
  joined_at?: string
  display_name?: string
  avatar_url?: string
  username?: string
  email?: string
}

export interface InvitationInfo {
  invitation_id: string
  team_id: string
  email: string
  status: string
  expires_at?: string
  created_at?: string
}

export interface InviteTeamMemberResponse {
  invitation_id?: string
  invitationId?: string
}

export interface TeamInviteLinkInfo {
  invite_link_id: string
  team_id: string
  status: string
  expires_at?: string
  created_at?: string
  invite_token?: string
  usage_count?: number
  last_used_at?: string
}

export interface ResolveInvitationTokenResponse {
  token_type?: string
  tokenType?: string
  team?: unknown
  email?: string
  expires_at?: string
  expiresAt?: string
}

export interface AcceptInvitationTokenResponse {
  team?: unknown
  role?: TeamRole | string
}

export interface MemohEntitlements {
  effective_claims?: {
    claims?: Record<string, unknown>
  }
  maxSeats?: number
}

interface TeamWithRolePayload {
  team?: {
    team_id?: string
    name?: string
    slug?: string
    avatar_url?: string
    description?: string
  }
  role?: string
}

const TEAM_PATCH_TIMEOUT_MS = 10_000

export const teamKeys = {
  all: [QUERY_KEY_HEADS.teams] as const,
  list: () => [...teamKeys.all, 'list'] as const,
  runtime: (teamId: string) => [...teamKeys.all, 'runtime', teamId] as const,
  members: (teamId: string) => [...teamKeys.all, 'members', teamId] as const,
  invitations: (teamId: string) => [...teamKeys.all, 'invitations', teamId] as const,
  inviteLink: (teamId: string) => [...teamKeys.all, 'invite-link', teamId] as const,
  invitationResolve: (token: string) => [...teamKeys.all, 'invitation-resolve', token] as const,
  entitlements: (teamId: string) => [...teamKeys.all, 'entitlements', teamId] as const,
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function str(...values: unknown[]): string {
  for (const value of values) {
    if (typeof value === 'string' && value.trim()) return value.trim()
  }
  return ''
}

function toTeamSummary(item: TeamWithRolePayload): TeamSummary {
  return {
    team_id: item.team?.team_id ?? '',
    name: item.team?.name,
    slug: item.team?.slug,
    avatar_url: item.team?.avatar_url,
    description: item.team?.description,
    role: item.role,
  }
}

export function normalizeTeamMember(value: unknown): TeamMember {
  const member = isRecord(value) ? value : {}
  const user = isRecord(member.user) ? member.user : {}
  const profile = isRecord(member.user_profile)
    ? member.user_profile
    : (isRecord(member.profile) ? member.profile : {})
  return {
    team_id: str(member.team_id, member.teamId),
    user_id: str(member.user_id, member.userId),
    role: str(member.role) || 'TEAM_ROLE_UNSPECIFIED',
    joined_at: str(member.joined_at, member.joinedAt),
    display_name: str(
      member.display_name,
      member.displayName,
      profile.display_name,
      profile.displayName,
      user.display_name,
      user.displayName,
    ),
    avatar_url: str(
      member.avatar_url,
      member.avatarUrl,
      profile.avatar_url,
      profile.avatarUrl,
      user.avatar_url,
      user.avatarUrl,
    ),
    username: str(member.username, member.userName, user.username, user.userName),
    email: str(member.email, user.email),
  }
}

function readTeamInviteLink(teamId: string, raw: unknown): TeamInviteLinkInfo | null {
  if (!isRecord(raw) || Object.keys(raw).length === 0 || raw.invite_link === null || raw.inviteLink === null) {
    return null
  }
  const link = isRecord(raw.invite_link) ? raw.invite_link : (isRecord(raw.inviteLink) ? raw.inviteLink : raw)
  const id = str(link.invite_link_id, link.inviteLinkId)
  const token = str(link.invite_token, link.inviteToken)
  const status = str(link.status).toUpperCase()
  const expires = str(link.expires_at, link.expiresAt)
  const deadline = Date.parse(expires)
  if (!id || !token || status === 'DISABLED' || status === 'EXPIRED' || (Number.isFinite(deadline) && deadline <= Date.now())) {
    return null
  }
  // The portal encodes protobuf int64 counters as decimal strings.
  const count = Number(link.usage_count ?? link.usageCount)
  return {
    invite_link_id: id,
    team_id: str(link.team_id, link.teamId) || teamId,
    status,
    expires_at: expires,
    created_at: str(link.created_at, link.createdAt),
    invite_token: token,
    usage_count: Number.isSafeInteger(count) && count >= 0 ? count : undefined,
    last_used_at: str(link.last_used_at, link.lastUsedAt),
  }
}

export async function fetchTeams(signal?: AbortSignal): Promise<TeamSummary[]> {
  const payload = await platformJson<{ teams?: TeamWithRolePayload[] }>(
    '/teams',
    { signal },
    { unscoped: true },
  )
  return (payload?.teams ?? []).map(toTeamSummary).filter((team) => Boolean(team.team_id))
}

export async function createTeam(input: CreateTeamInput): Promise<TeamSummary> {
  const slug = input.slug?.trim() || buildAutoTeamSlug(input.name)
  const payload = await platformJson<{ team?: TeamSummary } | TeamSummary>(
    '/teams',
    {
      method: 'POST',
      signal: AbortSignal.timeout(15_000),
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...input,
        name: input.name.trim(),
        slug,
      }),
    },
    { unscoped: true },
  )
  const team = (payload as { team?: TeamSummary } | null)?.team ?? (payload as TeamSummary)
  return { ...team, team_id: (team?.team_id ?? '').trim() }
}

export async function updateTeam(input: UpdateTeamInput): Promise<TeamSummary> {
  const { teamId, name, slug, description, avatar_url } = input
  const body: Record<string, string> = {}
  if (name !== undefined) body.name = name
  if (slug !== undefined) body.slug = slug
  if (description !== undefined) body.description = description
  // Preserve explicit empty string `avatar_url: ''` so callers can clear the team avatar.
  if (avatar_url !== undefined) body.avatar_url = avatar_url

  const signal = typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
    ? AbortSignal.timeout(TEAM_PATCH_TIMEOUT_MS)
    : undefined
  const payload = await platformJson<{ team?: TeamSummary } | TeamSummary>(
    `/teams/${encodeURIComponent(teamId)}`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal,
    },
    { unscoped: true },
  )
  return (payload as { team?: TeamSummary }).team ?? (payload as TeamSummary)
}

async function requestTeamDeparture(path: string): Promise<boolean> {
  try {
    await platformJson<{ success?: boolean }>(
      path, { method: 'DELETE' }, { unscoped: true },
    )
    return true
  } catch (error) {
    if (error instanceof PlatformApiError && error.status === 404) return false
    throw error
  }
}

export function deleteTeam(teamId: string) {
  return requestTeamDeparture(`/teams/${encodeURIComponent(teamId)}`)
}

export function leaveTeam(teamId: string, selfUserId: string) {
  return requestTeamDeparture(`/teams/${encodeURIComponent(teamId)}/members/${encodeURIComponent(selfUserId)}`)
}

export interface ForgetTeamFallbackOptions {
  readonly queryClient?: QueryClient
  readonly teams?: readonly TeamSummary[]
  readonly onSwitchTeam?: (nextTeamId: string) => void
  readonly onNoTeams?: () => void
}

export interface ForgetTeamFallbackResult {
  readonly nextTeamId: string | null
  readonly remainingTeams: TeamSummary[]
}

export function forgetTeamAndFallback(
  teamId: string,
  options: ForgetTeamFallbackOptions = {},
): ForgetTeamFallbackResult {
  const targetId = teamId.trim()
  const cached = options.teams
    ?? options.queryClient?.getQueryData<TeamSummary[]>(teamKeys.list())
    ?? []
  const remainingTeams = cached.filter((team) => team.team_id !== targetId)

  if (options.queryClient) {
    // A focus refresh started before leaving can still return the old roster.
    void options.queryClient.cancelQueries({ queryKey: teamKeys.list(), exact: true })
    if (targetId) options.queryClient.removeQueries({ predicate: (query) => query.queryKey.includes(targetId) })
    options.queryClient.setQueryData<TeamSummary[]>(teamKeys.list(), remainingTeams)
  }

  const nextTeamId = remainingTeams[0]?.team_id ?? null
  if (getCurrentTeamId() === targetId || !getCurrentTeamId()) {
    setCurrentTeamId(nextTeamId ?? '')
  }

  if (nextTeamId) {
    options.onSwitchTeam?.(nextTeamId)
  } else {
    options.onNoTeams?.()
  }

  return { nextTeamId, remainingTeams }
}

export function useForgetTeamAndFallback() {
  const queryClient = useQueryClient()
  return (
    teamId: string,
    options: Omit<ForgetTeamFallbackOptions, 'queryClient'> = {},
  ): ForgetTeamFallbackResult =>
    forgetTeamAndFallback(teamId, { ...options, queryClient })
}

export async function fetchTeamRuntime(teamId: string, signal?: AbortSignal): Promise<TeamRuntimeInfo> {
  const requestSignal = signal && typeof AbortSignal.any === 'function'
    ? AbortSignal.any([signal, AbortSignal.timeout(15_000)])
    : signal ?? AbortSignal.timeout(15_000)
  return platformJson<TeamRuntimeInfo>(
    `/teams/${encodeURIComponent(teamId)}/runtime`,
    { signal: requestSignal },
    { teamId },
  )
}

export async function listTeamMembers(teamId: string, signal?: AbortSignal): Promise<TeamMember[]> {
  const payload = await platformJson<{ members?: unknown[] }>(
    `/teams/${encodeURIComponent(teamId)}/members`,
    { signal },
    { teamId },
  )
  return (payload.members ?? []).map(normalizeTeamMember)
}

export async function removeTeamMember(teamId: string, userId: string): Promise<void> {
  await platformJson<{ success?: boolean }>(
    `/teams/${encodeURIComponent(teamId)}/members/${encodeURIComponent(userId)}`,
    { method: 'DELETE' },
    { teamId },
  )
}

export async function updateTeamMemberRole(
  teamId: string,
  userId: string,
  role: TeamRole,
): Promise<TeamMember> {
  const payload = await platformJson<{ member?: unknown }>(
    `/teams/${encodeURIComponent(teamId)}/members/${encodeURIComponent(userId)}`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role }),
    },
    { teamId },
  )
  return normalizeTeamMember(payload?.member)
}

export async function transferTeamOwnership(teamId: string, newOwnerUserId: string): Promise<void> {
  await platformJson<{ team?: { team_id?: string; owner_user_id?: string } }>(
    `/teams/${encodeURIComponent(teamId)}/owner`,
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ new_owner_user_id: newOwnerUserId }),
    },
    { teamId },
  )
}

export async function listTeamInvitations(teamId: string, signal?: AbortSignal): Promise<InvitationInfo[]> {
  const payload = await platformJson<{ invitations?: unknown[] }>(
    `/teams/${encodeURIComponent(teamId)}/invitations`,
    { signal },
    { teamId },
  )
  return (payload.invitations ?? []).map((raw) => {
    const inv = isRecord(raw) ? raw : {}
    return {
      invitation_id: str(inv.invitation_id, inv.invitationId),
      team_id: str(inv.team_id, inv.teamId) || teamId,
      email: str(inv.email, inv.invitee_email, inv.inviteeEmail),
      status: str(inv.status),
      expires_at: str(inv.expires_at, inv.expiresAt),
      created_at: str(inv.created_at, inv.createdAt),
    }
  })
}

export async function inviteTeamMember(
  teamId: string,
  email: string,
  preferredLocale?: string,
): Promise<InviteTeamMemberResponse> {
  return platformJson<InviteTeamMemberResponse>(
    `/teams/${encodeURIComponent(teamId)}/invitations`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, preferred_locale: preferredLocale ?? '' }),
    },
    { teamId },
  )
}

export async function cancelTeamInvitation(teamId: string, invitationId: string): Promise<void> {
  await platformJson<{ success?: boolean }>(
    `/teams/${encodeURIComponent(teamId)}/invitations/${encodeURIComponent(invitationId)}`,
    { method: 'DELETE' },
    { teamId },
  )
}

export async function fetchTeamInviteLink(
  teamId: string,
  signal?: AbortSignal,
): Promise<TeamInviteLinkInfo | null> {
  const payload = await platformJson<unknown>(
    `/teams/${encodeURIComponent(teamId)}/invite-link`,
    { signal },
    { teamId },
  )
  return readTeamInviteLink(teamId, payload)
}

export async function regenerateTeamInviteLink(teamId: string): Promise<TeamInviteLinkInfo> {
  const payload = await platformJson<unknown>(
    `/teams/${encodeURIComponent(teamId)}/invite-link:regenerate`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    },
    { teamId },
  )
  const link = readTeamInviteLink(teamId, payload)
  if (!link) throw new PlatformApiError(502, 'Missing invitation link')
  return link
}

export async function disableTeamInviteLink(teamId: string): Promise<void> {
  await platformJson<{ success?: boolean }>(
    `/teams/${encodeURIComponent(teamId)}/invite-link:disable`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    },
    { teamId },
  )
}

export async function resolveInvitationToken(
  token: string,
  signal?: AbortSignal,
): Promise<ResolveInvitationTokenResponse> {
  return platformJson<ResolveInvitationTokenResponse>(
    '/invitations/resolve',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }),
      signal,
    },
    { unscoped: true, triggerUnauthorized: false },
  )
}

export async function acceptInvitationToken(token: string): Promise<AcceptInvitationTokenResponse> {
  return platformJson<AcceptInvitationTokenResponse>(
    '/invitations/accept',
    {
      method: 'POST',
      signal: AbortSignal.timeout(15_000),
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }),
    },
    { unscoped: true },
  )
}

export async function fetchMemohEntitlements(
  teamId?: string,
  signal?: AbortSignal,
): Promise<MemohEntitlements> {
  const payload = await platformJson<{ effective_claims?: { claims?: Record<string, unknown> } }>(
    '/subscription/entitlements/memoh',
    { signal },
    { teamId },
  )
  const claims = payload.effective_claims?.claims
  // The quota check counts the owner. An absent grant in a successful claims
  // map has limit zero, unlike an unavailable entitlement response.
  const raw = claims?.['team.max_seats']
  const seats = raw === undefined && claims ? 0 : raw
  const limit = typeof seats === 'string' && /^\d+$/.test(seats) ? Number(seats) : seats
  const maxSeats = typeof limit === 'number' && Number.isSafeInteger(limit) && limit >= 0
    ? limit
    : undefined
  return { ...payload, maxSeats }
}

export class WorkspaceAccountChangedError extends PlatformApiError {
  constructor() {
    super(403, 'Workspace account changed')
  }
}

export function useTeamsQuery(options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: teamKeys.list(),
    queryFn: async ({ client, signal }) => {
      const teamId = getCurrentTeamId()
      const teams = await fetchTeams(signal)
      if (teamId && getCurrentTeamId() === teamId && !teams.some((team) => team.team_id === teamId)) {
        client.removeQueries({ predicate: (query) => query.queryKey.includes(teamId) })
        void invalidateAccessSessionCache()
      }
      return teams
    },
    enabled: options.enabled ?? true,
  })
}

export function useTeamRuntimeQuery(
  teamId?: string,
  options: {
    enabled?: boolean
    refetchInterval?:
      | number
      | false
      | ((query: Query<TeamRuntimeInfo, Error, TeamRuntimeInfo, ReturnType<typeof teamKeys.runtime>>) => number | false | undefined)
  } = {},
) {
  const { teamId: activeTeamId } = useCurrentTeamId()
  const resolved = teamId ?? activeTeamId
  return useQuery({
    queryKey: teamKeys.runtime(resolved),
    refetchOnMount: 'always',
    queryFn: ({ signal }) => fetchTeamRuntime(resolved, signal),
    enabled: (options.enabled ?? true) && Boolean(resolved),
    refetchInterval: options.refetchInterval,
  })
}

export function useTeamMembersQuery(teamId?: string, options: { enabled?: boolean } = {}) {
  const { teamId: activeTeamId } = useCurrentTeamId()
  const resolved = teamId ?? activeTeamId
  return useQuery({
    queryKey: teamKeys.members(resolved),
    staleTime: 0,
    refetchOnWindowFocus: true,
    queryFn: ({ signal }) => listTeamMembers(resolved, signal),
    enabled: (options.enabled ?? true) && Boolean(resolved),
  })
}

export function useTeamInvitationsQuery(teamId?: string, options: { enabled?: boolean } = {}) {
  const { teamId: activeTeamId } = useCurrentTeamId()
  const resolved = teamId ?? activeTeamId
  return useQuery({
    queryKey: teamKeys.invitations(resolved),
    staleTime: 0,
    queryFn: ({ signal }) => listTeamInvitations(resolved, signal),
    enabled: (options.enabled ?? true) && Boolean(resolved),
  })
}

export function useTeamInviteLinkQuery(teamId?: string, options: { enabled?: boolean } = {}) {
  const { teamId: activeTeamId } = useCurrentTeamId()
  const resolved = teamId ?? activeTeamId
  return useQuery({
    queryKey: teamKeys.inviteLink(resolved),
    queryFn: ({ signal }) => fetchTeamInviteLink(resolved, signal),
    // Revalidate a bearer link before revealing it again. A second admin can
    // disable or rotate it while this dialog is closed or in the background.
    staleTime: 0,
    refetchOnWindowFocus: true,
    retry: false,
    refetchInterval: (query) => {
      const expires = query.state.data?.expires_at
      if (!expires || query.state.status !== 'success' || query.state.fetchStatus !== 'idle') return false
      // The server's 30-day lifetime exceeds browsers' maximum timer delay.
      return Math.min(2_147_483_647, Math.max(1, Date.parse(expires) - Date.now()))
    },
    enabled: (options.enabled ?? true) && Boolean(resolved),
  })
}

export function useMemohEntitlementsQuery(teamId?: string, options: { enabled?: boolean } = {}) {
  const { teamId: activeTeamId } = useCurrentTeamId()
  const resolved = teamId ?? activeTeamId
  return useQuery({
    queryKey: teamKeys.entitlements(resolved),
    queryFn: ({ signal }) => fetchMemohEntitlements(resolved, signal),
    enabled: (options.enabled ?? true) && Boolean(resolved),
  })
}

export function useCreateTeamMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    networkMode: 'always',
    mutationFn: ({ actorId: _actorId, ...input }: CreateTeamInput & { actorId?: string }) =>
      createTeam(input),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: teamKeys.list() })
    },
  })
}

export function useUpdateTeamMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    networkMode: 'always',
    mutationFn: ({ actorId: _actorId, ...input }: UpdateTeamInput & { actorId?: string }) =>
      updateTeam(input),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: teamKeys.list() })
    },
  })
}

interface TeamDeparture {
  action: 'delete' | 'leave'
  teamId: string
  selfUserId: string
  confirmedName?: string
}

export function useTeamDepartureMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    networkMode: 'always',
    mutationFn: async ({ action, teamId, selfUserId }: TeamDeparture) => {
      const confirmed = action === 'delete' ? await deleteTeam(teamId) : await leaveTeam(teamId, selfUserId)
      return {
        confirmed,
        teams: queryClient.getQueryData<TeamSummary[]>(teamKeys.list()),
      }
    },
    onError: () => {
      void queryClient.invalidateQueries({ queryKey: teamKeys.list() })
    },
  })
}

type MemberInvite = { teamId: string; actorId?: string; email: string; preferredLocale?: string }
const inviteMemberKey = [...teamKeys.all, 'invite-member'] as const

// The dialog can be closed and reopened while the request is still in flight.
export function teamInviteFilter(teamId: string, email: string): MutationFilters {
  const address = email.trim().toLowerCase()
  return {
    mutationKey: inviteMemberKey,
    exact: true,
    predicate: ({ state }) => {
      const input = state.variables as MemberInvite
      return input.teamId === teamId && input.email.trim().toLowerCase() === address
    },
  }
}

export const useInviteTeamMemberMutation = createScopedMutation<InviteTeamMemberResponse, MemberInvite>({
  mutationKey: inviteMemberKey,
  resolveMeta: ({ teamId }) => ({ teamId }),
  networkMode: 'always',
  mutationFn: ({ email, preferredLocale }, ctx) =>
    inviteTeamMember(ctx.capturedTeamId, email, preferredLocale),
  invalidateKeys: (teamId) => [
    teamKeys.invitations(teamId),
    teamKeys.members(teamId),
    teamKeys.entitlements(teamId),
  ],
})

export const useCancelTeamInvitationMutation = createScopedMutation<
  void,
  { teamId: string; actorId?: string; invitationId: string }
>({
  resolveMeta: ({ teamId }) => ({ teamId }),
  networkMode: 'always',
  mutationFn: ({ invitationId }, ctx) =>
    cancelTeamInvitation(ctx.capturedTeamId, invitationId),
  invalidateKeys: (teamId) => [teamKeys.invitations(teamId)],
})

type MemberAccessChange = { teamId: string; userId: string; actorId?: string } & (
  | { action: 'role'; role: 'TEAM_ROLE_ADMIN' | 'TEAM_ROLE_MEMBER' }
  | { action: 'remove' }
)

export function useMemberAccessMutation() {
  const client = useQueryClient()
  return useMutation({
    networkMode: 'always',
    mutationFn: async (input: MemberAccessChange) => {
      const { teamId, actorId, userId } = input
      if (actorId && actorId === userId) throw new PlatformApiError(403, 'Cannot modify own team role')
      if (input.action === 'role') await updateTeamMemberRole(teamId, userId, input.role)
      else await removeTeamMember(teamId, userId)
    },
    onSettled: async (_data, error, { teamId }) => {
      if (apiErrorStatus(error) === 403) void client.invalidateQueries({ queryKey: teamKeys.list() })
      await client.invalidateQueries({ queryKey: teamKeys.members(teamId) })
    },
  })
}

export function useTransferTeamOwnershipMutation() {
  const client = useQueryClient()
  return useMutation({
    networkMode: 'always',
    mutationFn: (input: { teamId: string; ownerId?: string; newOwnerUserId: string }) =>
      transferTeamOwnership(input.teamId, input.newOwnerUserId),
    onSuccess: (_, { teamId, ownerId }) => {
      if (ownerId && client.getQueryData<PlatformUserProfile>(authKeys.me())?.id !== ownerId) return
      // IAM makes the former owner an admin in the transfer transaction.
      // Drop owner-only controls immediately even before the list refresh completes.
      client.setQueryData<TeamSummary[]>(teamKeys.list(), (teams) => teams?.map((team) =>
        team.team_id === teamId && normalizeTeamRole(team.role) === 'TEAM_ROLE_OWNER'
          ? { ...team, role: 'TEAM_ROLE_ADMIN' }
          : team,
      ))
    },
    onSettled: (_data, _error, { teamId }) => {
      void client.invalidateQueries({ queryKey: teamKeys.members(teamId) })
      void client.invalidateQueries({ queryKey: teamKeys.list() })
    },
  })
}

function writeInviteLink(client: QueryClient, teamId: string, link: TeamInviteLinkInfo | null) {
  const queryKey = teamKeys.inviteLink(teamId)
  void client.cancelQueries({ queryKey })
  client.setQueryData(queryKey, link)
}

type InviteLinkAction = { teamId: string; actorId?: string }

export const useRegenerateTeamInviteLinkMutation = createScopedMutation<TeamInviteLinkInfo, InviteLinkAction>({
  resolveMeta: ({ teamId }) => ({ teamId }),
  networkMode: 'always',
  mutationFn: (_vars, ctx) => regenerateTeamInviteLink(ctx.capturedTeamId),
  onCacheWrite: (client, link, _vars, ctx) => writeInviteLink(client, ctx.capturedTeamId, link),
})

export const useDisableTeamInviteLinkMutation = createScopedMutation<void, InviteLinkAction>({
  resolveMeta: ({ teamId }) => ({ teamId }),
  networkMode: 'always',
  mutationFn: (_vars, ctx) => disableTeamInviteLink(ctx.capturedTeamId),
  onCacheWrite: (client, _data, _vars, ctx) => writeInviteLink(client, ctx.capturedTeamId, null),
})

// The public invite page can legitimately have no login. Recheck its viewer
// separately so a guest 401 does not clear a pending sign-in, and a new cookie
// does not silently replace the authenticated workspace's profile.
export function useInvitationViewerQuery(session: number, enabled = true) {
  return useQuery({
    queryKey: [...authKeys.all, 'invitation-viewer', session],
    enabled,
    networkMode: 'always',
    gcTime: 0,
    staleTime: 0,
    retry: false,
    refetchOnWindowFocus: 'always',
    queryFn: async ({ client, signal }) => {
      const request = typeof AbortSignal.any === 'function'
        ? AbortSignal.any([signal, AbortSignal.timeout(12_000)])
        : signal
      const user = await fetchBrowserSessionUser(request)
      const actor = client.getQueryData<PlatformUserProfile>(authKeys.me())?.id
      if (!user || (actor && actor !== user.id)) void invalidateAccessSessionCache()
      return user && { id: user.id, email: user.email }
    },
  })
}

export function useResolveInvitationQuery(
  token: string,
  options: { enabled?: boolean } = {},
) {
  const normalizedToken = token.trim()
  return useQuery({
    queryKey: teamKeys.invitationResolve(normalizedToken),
    networkMode: 'always',
    queryFn: ({ signal }) => resolveInvitationToken(normalizedToken, typeof AbortSignal.any === 'function'
      ? AbortSignal.any([signal, AbortSignal.timeout(12_000)])
      : signal),
    enabled: (options.enabled ?? true) && Boolean(normalizedToken),
    gcTime: 0,
    staleTime: 0,
    refetchOnWindowFocus: true,
    retry: false,
  })
}

export function useAcceptInvitationMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    networkMode: 'always',
    gcTime: 0,
    mutationFn: ({ token }: { token: string; actorId?: string }) =>
      acceptInvitationToken(token),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: teamKeys.list(), refetchType: 'none' })
    },
  })
}
