import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  getUsersMe,
  getUsersMeChannelIdentities,
  putUsersMe,
  putUsersMePassword,
  type GetUsersMeChannelIdentitiesResponse,
  type GetUsersMeResponse,
  type PutUsersMeData,
  type PutUsersMePasswordData,
  type PutUsersMeResponse,
} from '@memohai/sdk'
import {
  clearPersistedQueryCache,
  notifyAuthSessionCleared,
  resetUnauthorizedNotice,
} from '../sync/auth-session'
import {
  dataPlaneTeamHeaders,
  getPublicOrigin,
  hasWorkspaceScope,
  useCurrentTeamId,
} from '../transport/client'
import { apiErrorStatus, platformApiErrorFromResponse } from '../transport/errors'
import { platformApiUrl, platformFetchUnscoped, platformJson } from '../transport/platform'
import { CURRENT_USER_QUERY_KEY, QUERY_KEY_HEADS } from '../sync/query-keys'
import { createScopedMutation } from '../sync/scoped-mutation'
import { publishBrowserSessionChange } from './browser-session'

export type LoginMethod = 'email' | 'password'

export interface AuthConfig {
  loginMethod: LoginMethod
  raw: Record<string, unknown>
}

export interface PlatformUserProfile {
  id: string
  username: string
  email: string
  role: string
  display_name: string
  avatar_url: string
  timezone: string
  locale: string
  team_creation_allowed: boolean
}

export interface UpdateCurrentUserInput {
  display_name?: string
  avatar_url?: string
  timezone?: string
  locale?: string
}

export interface SendEmailCodeInput {
  email: string
  purpose?: string
  locale?: string
}

export interface VerifyEmailCodeInput {
  email: string
  code: string
  signal?: AbortSignal
}

export interface VerifyMfaInput {
  signal?: AbortSignal
  code?: string
  totp_code?: string
  recovery_code?: string
  mfa_token?: string
  challenge_token?: string
  method?: string
}

export interface GoogleOneTapConfig {
  enabled: boolean
  client_id?: string
  nonce?: string
}

export interface GoogleOneTapLoginInput {
  credential: string
  nonce?: string
  signal?: AbortSignal
}

export const authKeys = {
  all: [QUERY_KEY_HEADS.auth] as const,
  config: () => [...authKeys.all, 'config'] as const,
  oauthProviders: () => [...authKeys.all, 'oauth-providers'] as const,
  googleOneTap: () => [...authKeys.all, 'google-one-tap'] as const,
  me: () => CURRENT_USER_QUERY_KEY,
  dataPlaneMe: (teamId = '') => [...authKeys.all, 'data-plane-me', teamId] as const,
  channelIdentities: (teamId = '') => [...authKeys.all, 'channel-identities', teamId] as const,
  deviceSessions: () => [...authKeys.all, 'device-sessions'] as const,
  mfaStatus: () => [...authKeys.all, 'mfa-status'] as const,
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function firstNonEmptyString(...values: unknown[]): string {
  for (const value of values) {
    if (typeof value === 'string' && value.trim()) return value.trim()
  }
  return ''
}

export function normalizePlatformUser(payload: unknown): PlatformUserProfile {
  const root = isRecord(payload) ? payload : {}
  const user = isRecord(root.user) ? root.user : {}
  const profile = isRecord(root.user_profile) ? root.user_profile : {}
  const settings = isRecord(root.user_settings) ? root.user_settings : {}
  const membership = isRecord(root.membership) ? root.membership : {}

  return {
    id: firstNonEmptyString(root.id, root.user_id, user.id, user.user_id),
    username: firstNonEmptyString(root.username, user.username),
    email: firstNonEmptyString(root.email, user.email),
    role: firstNonEmptyString(root.role, membership.role, user.role, user.platform_role),
    display_name: firstNonEmptyString(root.display_name, profile.display_name, user.display_name),
    avatar_url: firstNonEmptyString(root.avatar_url, profile.avatar_url, user.avatar_url),
    // An empty IAM field can be initialized on sign-in. Explicit UTC is a preference.
    timezone: firstNonEmptyString(root.timezone, settings.timezone, profile.timezone, user.timezone),
    locale: firstNonEmptyString(root.locale, settings.locale, profile.locale, user.locale),
    team_creation_allowed: root.team_creation_allowed !== false,
  }
}

function loginSignal(signal?: AbortSignal, timeoutMs = 15_000): AbortSignal {
  if (!signal) return AbortSignal.timeout(timeoutMs)
  return typeof AbortSignal.any === 'function'
    ? AbortSignal.any([signal, AbortSignal.timeout(timeoutMs)])
    : signal
}

export async function fetchAuthConfig(signal?: AbortSignal): Promise<AuthConfig> {
  const raw = await platformJson<Record<string, unknown>>(
    '/auth/config',
    { signal: loginSignal(signal) },
    { unscoped: true, triggerUnauthorized: false },
  )
  return {
    loginMethod: raw.login_method === 'password' ? 'password' : 'email',
    raw,
  }
}

export async function fetchEnabledOAuthProviders(signal?: AbortSignal): Promise<string[]> {
  const query = new URLSearchParams({ origin: getPublicOrigin() })
  const payload = await platformJson<{ providers?: unknown[] }>(
    `/auth/oauth-providers?${query.toString()}`,
    { signal: loginSignal(signal, 8_000) },
    { unscoped: true, triggerUnauthorized: false },
  )
  return (payload.providers ?? [])
    .map((item) => {
      if (typeof item === 'string') return item.toUpperCase()
      if (isRecord(item) && typeof item.provider === 'string') return item.provider.toUpperCase()
      return ''
    })
    .filter(Boolean)
}

export async function fetchCurrentUser(signal?: AbortSignal): Promise<PlatformUserProfile> {
  const payload = await platformJson<unknown>('/users/me', { signal }, { unscoped: true })
  return normalizePlatformUser(payload)
}

// A guest on an invitation page or a session that already ended in another
// tab is expected. Reading the cookie must not run the global 401 redirect.
export async function fetchBrowserSessionUser(signal: AbortSignal): Promise<PlatformUserProfile | null> {
  try {
    const payload = await platformJson<unknown>('/users/me', { signal, cache: 'no-store' }, {
      unscoped: true,
      triggerUnauthorized: false,
    })
    const user = normalizePlatformUser(payload)
    return user.id ? user : null
  } catch (error) {
    if (apiErrorStatus(error) === 401) return null
    throw error
  }
}

// Compatibility no-op until remaining callers are cleaned up.
export async function verifyPlatformActor(_userId?: string): Promise<void> {}

export const OAUTH_SIGNIN_PENDING_KEY = 'memoh:oauth-signin-pending'
export const ONBOARDING_DRAFT_STORAGE_KEY = 'memoh:v15:onboarding-draft'

export function readBrowserTimezone(): string | null {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || null
  } catch {
    return null
  }
}

export function isLoginPendingChallenge(payload: Record<string, unknown> | undefined): boolean {
  if (!payload) return false
  if (
    payload.mfa_required === true
    || payload.requires_mfa === true
    || payload.next === 'mfa'
    || (typeof payload.mfa_token === 'string' && payload.mfa_token.trim().length > 0)
    || (typeof payload.challenge_token === 'string' && payload.challenge_token.trim().length > 0)
    || (typeof payload.mfa_challenge_token === 'string' && payload.mfa_challenge_token.trim().length > 0)
  ) {
    return true
  }
  const user = payload.user
  if (isRecord(user)) {
    const status = user.status
    if (status === 'USER_STATUS_PENDING_APPROVAL' || status === 'pending_approval') {
      return true
    }
  }
  return false
}

export async function updateCurrentUser(
  input: UpdateCurrentUserInput,
  signal?: AbortSignal,
): Promise<PlatformUserProfile> {
  const payload = await platformJson<unknown>(
    '/users/me',
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
      signal,
    },
    { unscoped: true },
  )
  return normalizePlatformUser(payload)
}

export interface PasswordLoginInput {
  identifier: string
  password: string
  signal?: AbortSignal
}

export interface RegisterAdminInput {
  username: string
  password: string
  display_name?: string
}

async function finalizeLoginSession(): Promise<void> {
  resetUnauthorizedNotice()
  await notifyAuthSessionCleared('login')
  publishBrowserSessionChange('login')
}

export async function registerAdmin(input: RegisterAdminInput): Promise<Record<string, unknown>> {
  const displayName = input.display_name?.trim()
  const payload = await platformJson<Record<string, unknown> | undefined>(
    '/auth/register',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: input.username.trim(),
        password: input.password,
        ...(displayName ? { display_name: displayName } : {}),
      }),
    },
    { unscoped: true, triggerUnauthorized: false },
  )
  resetUnauthorizedNotice()
  return payload ?? {}
}

export async function loginWithPassword(input: PasswordLoginInput): Promise<Record<string, unknown>> {
  const id = input.identifier.trim()
  const loginIdentifier = id.includes('@') ? { email: id } : { username: id }
  const payload = await platformJson<Record<string, unknown> | undefined>(
    '/auth/login',
    {
      method: 'POST',
      signal: loginSignal(input.signal),
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...loginIdentifier, password: input.password }),
    },
    { unscoped: true, triggerUnauthorized: false, fallback: 'Login failed' },
  )
  return payload ?? {}
}

export async function sendEmailLoginCode(input: SendEmailCodeInput): Promise<Record<string, unknown>> {
  const payload = await platformJson<Record<string, unknown> | undefined>(
    '/auth/email-code/send',
    {
      method: 'POST',
      signal: AbortSignal.timeout(15_000),
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    },
    { unscoped: true, triggerUnauthorized: false },
  )
  return payload ?? {}
}

export async function verifyEmailLoginCode(input: VerifyEmailCodeInput): Promise<Record<string, unknown>> {
  const payload = await platformJson<Record<string, unknown> | undefined>(
    '/auth/email-code/verify',
    {
      method: 'POST',
      signal: loginSignal(input.signal),
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: input.email, code: input.code }),
    },
    { unscoped: true, triggerUnauthorized: false },
  )
  return payload ?? {}
}

export async function verifyMfaChallenge(input: VerifyMfaInput): Promise<Record<string, unknown>> {
  const verification = input.recovery_code
    ? { recovery_code: input.recovery_code }
    : { totp_code: input.totp_code ?? input.code ?? '' }
  const mfaToken = input.mfa_token ?? input.challenge_token
  const payload = await platformJson<Record<string, unknown> | undefined>(
    '/auth/verify-mfa',
    {
      method: 'POST',
      signal: loginSignal(input.signal),
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...verification,
        ...(mfaToken ? { mfa_token: mfaToken } : {}),
      }),
    },
    { unscoped: true, triggerUnauthorized: false },
  )
  return payload ?? {}
}

export async function fetchGoogleOneTapConfig(signal?: AbortSignal): Promise<GoogleOneTapConfig> {
  try {
    const query = new URLSearchParams({ origin: getPublicOrigin() })
    const response = await platformFetchUnscoped(`/auth/oauth/google/one-tap?${query.toString()}`, {
      signal: loginSignal(signal, 8_000),
    })
    if (!response.ok) return { enabled: false }
    const payload = (await response.json()) as Partial<GoogleOneTapConfig>
    const clientId = typeof payload?.client_id === 'string' ? payload.client_id.trim() : ''
    const nonce = typeof payload?.nonce === 'string' ? payload.nonce.trim() : ''
    if (payload?.enabled !== true || !clientId || !nonce) {
      return { enabled: false }
    }
    return {
      enabled: true,
      client_id: clientId,
      nonce,
    }
  } catch {
    return { enabled: false }
  }
}

export async function loginWithGoogleOneTap(input: GoogleOneTapLoginInput): Promise<Record<string, unknown>> {
  const payload = await platformJson<Record<string, unknown> | undefined>(
    '/auth/oauth/google/one-tap',
    {
      method: 'POST',
      signal: loginSignal(input.signal),
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ credential: input.credential, nonce: input.nonce }),
    },
    { unscoped: true, triggerUnauthorized: false },
  )
  return payload ?? {}
}

export function buildOAuthLoginUrl(provider: string, options: { returnTo?: string; origin?: string } = {}): string {
  const params = new URLSearchParams()
  const origin = options.origin ?? getPublicOrigin()
  if (origin) params.set('origin', origin)
  if (options.returnTo) params.set('return_to', options.returnTo)
  const query = params.toString()
  const path = `/auth/oauth/${encodeURIComponent(provider.toLowerCase())}/login`
  return platformApiUrl(query ? `${path}?${query}` : path)
}

export function prepareOAuthRedirect(
  provider: string,
  options: { returnTo?: string; origin?: string; navigate?: (url: string) => void } = {},
): string {
  clearPersistedQueryCache()
  const url = buildOAuthLoginUrl(provider, options)
  options.navigate?.(url)
  return url
}

async function signOutCookieSession(): Promise<void> {
  const response = await platformFetchUnscoped('/auth/logout', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{}',
    redirect: 'error',
    signal: AbortSignal.timeout(15_000),
  })
  if (response.status === 401) return
  if (!response.ok) throw await platformApiErrorFromResponse(response, 'Logout failed')
}

async function logoutSession(): Promise<void> {
  await signOutCookieSession()
  await notifyAuthSessionCleared('logout')
  publishBrowserSessionChange('logout')
}

export function useAuthConfigQuery() {
  return useQuery({
    queryKey: authKeys.config(),
    queryFn: ({ signal }) => fetchAuthConfig(signal),
    networkMode: 'always',
    retry: false,
    staleTime: 5 * 60_000,
  })
}

export function useOAuthProvidersQuery() {
  return useQuery({
    queryKey: authKeys.oauthProviders(),
    queryFn: ({ signal }) => fetchEnabledOAuthProviders(signal),
    networkMode: 'always',
    retry: false,
    staleTime: 5 * 60_000,
  })
}

export function useGoogleOneTapConfigQuery(options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: authKeys.googleOneTap(),
    queryFn: ({ signal }) => fetchGoogleOneTapConfig(signal),
    enabled: options.enabled ?? true,
    retry: false,
    staleTime: 5 * 60_000,
  })
}

export function useCurrentUserQuery(options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: authKeys.me(),
    queryFn: ({ signal }) => fetchCurrentUser(signal),
    enabled: options.enabled ?? true,
    retry: false,
  })
}

const interactiveAuth = { networkMode: 'always', gcTime: 0 } as const

export function useUpdateCurrentUserMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    ...interactiveAuth,
    mutationFn: (input: UpdateCurrentUserInput) => updateCurrentUser(input),
    onSuccess: (profile) => {
      if (profile.id) queryClient.setQueryData(authKeys.me(), profile)
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: authKeys.me() })
    },
  })
}

export type CredentialLoginResult =
  | { payload: Record<string, unknown>; profile?: PlatformUserProfile }
  | { pendingUserId: string }

// Compatibility stub: login 200 finalizes immediately without a redundant /users/me check.
export async function confirmCredentialLogin(_expected?: string, _signal?: AbortSignal): Promise<CredentialLoginResult> {
  await finalizeLoginSession()
  return { payload: {} }
}

function useCredentialLoginMutation<T extends { signal?: AbortSignal }>(
  request: (input: T) => Promise<Record<string, unknown>>,
  method: 'account' | 'one-tap',
) {
  const queryClient = useQueryClient()
  return useMutation({
    ...interactiveAuth,
    mutationFn: async (input: T): Promise<CredentialLoginResult> => {
      const payload = await request(input)
      input.signal?.throwIfAborted()
      if (isLoginPendingChallenge(payload)) return { payload }
      await finalizeLoginSession()
      const profile = normalizePlatformUser(payload)
      return { payload, ...(profile.id ? { profile } : {}) }
    },
    onSettled: () => {
      // Backend consumes and clears the One Tap nonce cookie on every POST attempt.
      if (method === 'one-tap') void queryClient.invalidateQueries({ queryKey: authKeys.googleOneTap() })
    },
  })
}

export function usePasswordLoginMutation() {
  return useCredentialLoginMutation(loginWithPassword, 'account')
}

export function useRegisterAdminMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    ...interactiveAuth,
    mutationFn: registerAdmin,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: authKeys.me() })
    },
  })
}

export function useSendEmailCodeMutation() {
  return useMutation({
    ...interactiveAuth,
    mutationFn: async (input: SendEmailCodeInput) => {
      const payload = await sendEmailLoginCode(input)
      const seconds = Number(payload.resend_after)
      return {
        ...payload,
        resend_after: Number.isSafeInteger(seconds) && seconds > 0 ? seconds : undefined,
      }
    },
  })
}

export function useVerifyEmailCodeMutation() {
  return useCredentialLoginMutation(verifyEmailLoginCode, 'account')
}

export function useVerifyMfaMutation() {
  return useCredentialLoginMutation(verifyMfaChallenge, 'account')
}

export function useGoogleOneTapLoginMutation() {
  return useCredentialLoginMutation(loginWithGoogleOneTap, 'one-tap')
}

export function useLogoutMutation(_expectedUserId?: string) {
  const queryClient = useQueryClient()
  return useMutation({
    ...interactiveAuth,
    mutationFn: logoutSession,
    retry: false,
    onSuccess: () => {
      queryClient.clear()
    },
  })
}

// ---------------------------------------------------------------------------
// Cloud Account Security: Device Sessions, Change Password, TOTP MFA
// ---------------------------------------------------------------------------

export interface PlatformDeviceSession {
  id: string
  user_id?: string
  ip_address?: string
  user_agent?: string
  device_name?: string
  created_at?: string
  last_active_at?: string
  expires_at?: string
  revoked_at?: string
  [key: string]: unknown
}

export interface PlatformDeviceSessionsResult {
  sessions: PlatformDeviceSession[]
  current_session_id: string
}

export interface ChangePasswordInput {
  current_password: string
  new_password: string
}

export interface MfaStatusResult {
  totp_enabled: boolean
  recovery_codes_remaining: number
}

export interface SetupTotpResult {
  totp_secret: string
  totp_url: string
  recovery_codes: string[]
}

export async function fetchUserDeviceSessions(
  signal?: AbortSignal,
): Promise<PlatformDeviceSessionsResult> {
  const payload = await platformJson<Partial<PlatformDeviceSessionsResult>>(
    '/users/me/sessions',
    { signal },
    { unscoped: true },
  )
  const rawSessions = Array.isArray(payload?.sessions) ? payload.sessions : []
  const sessions: PlatformDeviceSession[] = rawSessions.map((raw) => {
    const record = raw as PlatformDeviceSession & { session_id?: string; last_seen_at?: string }
    const id =
      (typeof record.id === 'string' && record.id)
      || (typeof record.session_id === 'string' && record.session_id)
      || ''
    const lastActiveAt =
      (typeof record.last_active_at === 'string' && record.last_active_at)
      || (typeof record.last_seen_at === 'string' && record.last_seen_at)
      || undefined
    return {
      ...record,
      id,
      ...(lastActiveAt ? { last_active_at: lastActiveAt } : {}),
    }
  })
  return {
    sessions,
    current_session_id: typeof payload?.current_session_id === 'string' ? payload.current_session_id : '',
  }
}

export async function revokeUserDeviceSession(sessionId: string): Promise<{ revoked_count?: number }> {
  return platformJson<{ revoked_count?: number }>(
    `/users/me/sessions/${encodeURIComponent(sessionId.trim())}`,
    { method: 'DELETE' },
    { unscoped: true },
  )
}

export async function revokeAllUserDeviceSessions(
  options: { excludeCurrentSession?: boolean } = {},
): Promise<{ revoked_count?: number }> {
  return platformJson<{ revoked_count?: number }>(
    '/users/me/sessions/revoke-all',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        exclude_current_session: options.excludeCurrentSession ?? true,
      }),
    },
    { unscoped: true },
  )
}

export async function changePassword(input: ChangePasswordInput): Promise<{ success?: boolean }> {
  const result = await platformJson<{ success?: boolean }>(
    '/auth/change-password',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    },
    { unscoped: true },
  )
  // IAM revokes the old sessions and issues a new cookie for this browser.
  resetUnauthorizedNotice()
  publishBrowserSessionChange('login')
  return result
}

export async function fetchMfaStatus(signal?: AbortSignal): Promise<MfaStatusResult> {
  const payload = await platformJson<Partial<MfaStatusResult>>(
    '/users/me/mfa',
    { signal },
    { unscoped: true },
  )
  return {
    totp_enabled: Boolean(payload?.totp_enabled),
    recovery_codes_remaining:
      typeof payload?.recovery_codes_remaining === 'number' ? payload.recovery_codes_remaining : 0,
  }
}

export async function setupTotp(): Promise<SetupTotpResult> {
  const payload = await platformJson<Partial<SetupTotpResult>>(
    '/users/me/mfa/totp/setup',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    },
    { unscoped: true },
  )
  return {
    totp_secret: typeof payload?.totp_secret === 'string' ? payload.totp_secret : '',
    totp_url: typeof payload?.totp_url === 'string' ? payload.totp_url : '',
    recovery_codes: Array.isArray(payload?.recovery_codes) ? payload.recovery_codes : [],
  }
}

export async function verifyTotp(code: string): Promise<{ success?: boolean }> {
  return platformJson<{ success?: boolean }>(
    '/users/me/mfa/totp/verify',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: code.trim() }),
    },
    { unscoped: true },
  )
}

export async function disableTotp(password: string): Promise<{ success?: boolean }> {
  return platformJson<{ success?: boolean }>(
    '/users/me/mfa/totp/disable',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password }),
    },
    { unscoped: true },
  )
}

export function useUserDeviceSessionsQuery(options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: authKeys.deviceSessions(),
    queryFn: ({ signal }) => fetchUserDeviceSessions(signal),
    enabled: options.enabled ?? true,
  })
}

export function useRevokeUserDeviceSessionMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    ...interactiveAuth,
    mutationFn: (sessionId: string) => revokeUserDeviceSession(sessionId),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: authKeys.deviceSessions() })
    },
  })
}

export function useRevokeAllUserDeviceSessionsMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    ...interactiveAuth,
    mutationFn: (options?: { excludeCurrentSession?: boolean }) =>
      revokeAllUserDeviceSessions(options),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: authKeys.deviceSessions() })
    },
  })
}

export function useChangePasswordMutation() {
  return useMutation({
    ...interactiveAuth,
    mutationFn: changePassword,
  })
}

export function useMfaStatusQuery(options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: authKeys.mfaStatus(),
    queryFn: ({ signal }) => fetchMfaStatus(signal),
    enabled: options.enabled ?? true,
  })
}

export function useSetupTotpMutation() {
  return useMutation({
    ...interactiveAuth,
    mutationFn: setupTotp,
  })
}

export function useVerifyTotpMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    ...interactiveAuth,
    mutationFn: (code: string) => verifyTotp(code),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: authKeys.mfaStatus() })
    },
  })
}

export function useDisableTotpMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    ...interactiveAuth,
    mutationFn: (password: string) => disableTotp(password),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: authKeys.mfaStatus() })
    },
  })
}

// ---------------------------------------------------------------------------
// Data Plane User Profile (`GET/PUT /users/me`, `PUT /users/me/password`)
// ---------------------------------------------------------------------------

export type DataPlaneUserResult = GetUsersMeResponse
export type UpdateDataPlaneUserBody = PutUsersMeData['body']
export type UpdateDataPlaneUserResult = PutUsersMeResponse
export type UpdateDataPlanePasswordBody = PutUsersMePasswordData['body']

export async function fetchDataPlaneUser(
  signal?: AbortSignal,
  teamId?: string,
): Promise<DataPlaneUserResult> {
  const { data } = await getUsersMe({
    headers: dataPlaneTeamHeaders(teamId),
    signal,
    throwOnError: true,
  })
  return data
}

export function useDataPlaneUserQuery(options: { enabled?: boolean; teamId?: string } = {}) {
  const { teamId: activeTeamId } = useCurrentTeamId()
  const teamId = options.teamId ?? activeTeamId
  return useQuery({
    queryKey: authKeys.dataPlaneMe(teamId),
    queryFn: ({ signal }) => fetchDataPlaneUser(signal, teamId),
    enabled: (options.enabled ?? true) && hasWorkspaceScope(teamId),
  })
}

export const useUpdateDataPlaneUserMutation = createScopedMutation<
  UpdateDataPlaneUserResult,
  { body: UpdateDataPlaneUserBody; teamId?: string }
>({
  resolveMeta: ({ teamId }) => ({ teamId }),
  mutationFn: async ({ body }, ctx) =>
    (await putUsersMe({
      body,
      headers: ctx.dataPlaneHeaders,
      throwOnError: true,
    })).data,
  onCacheWrite: (queryClient, data, _vars, ctx) => {
    queryClient.setQueryData(authKeys.dataPlaneMe(ctx.capturedTeamId), data)
  },
  invalidateKeys: (teamId) => [authKeys.dataPlaneMe(teamId)],
})

export const useUpdateDataPlanePasswordMutation = createScopedMutation<
  unknown,
  { body: UpdateDataPlanePasswordBody; teamId?: string }
>({
  ...interactiveAuth,
  resolveMeta: ({ teamId }) => ({ teamId }),
  mutationFn: async ({ body }, ctx) =>
    (await putUsersMePassword({
      body,
      headers: ctx.dataPlaneHeaders,
      throwOnError: true,
    })).data,
})

// ---------------------------------------------------------------------------
// Connected IM Channel Identities (`/users/me/channel-identities`, `/channel-links`)
// ---------------------------------------------------------------------------

export function useMyChannelIdentitiesQuery(
  options: {
    enabled?: boolean
    teamId?: string
    refetchInterval?: number | false
    refetchIntervalInBackground?: boolean
  } = {},
) {
  const { teamId: activeTeamId } = useCurrentTeamId()
  const teamId = options.teamId ?? activeTeamId
  const { data: user } = useCurrentUserQuery({ enabled: false })
  return useQuery<GetUsersMeChannelIdentitiesResponse>({
    queryKey: [...authKeys.channelIdentities(teamId), user?.id],
    queryFn: async ({ signal }) =>
      (await getUsersMeChannelIdentities({
        headers: dataPlaneTeamHeaders(teamId),
        signal,
        throwOnError: true,
      })).data,
    staleTime: 0,
    enabled: (options.enabled ?? true) && Boolean(user?.id) && hasWorkspaceScope(teamId),
    refetchInterval: options.refetchInterval,
    refetchIntervalInBackground: options.refetchIntervalInBackground,
  })
}
