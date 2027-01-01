import type { ComponentType, ReactNode } from 'react'
import type { EditionId } from '@memohai/core/host'
import type { TargetManifest } from '@memohai/core/targets'
import type { BotSummary } from '@/data'
import type { Messages } from '@/infra/i18n'

export interface UserAccountMenuItem {
  readonly id: string
  readonly label: string
  readonly icon?: ReactNode
  readonly trailing?: ReactNode
  readonly danger?: boolean
  readonly disabled?: boolean
  readonly onSelect: () => void
}

export interface UserMenuSlotProps {
  readonly onAction: (action: () => void) => void
  readonly onWarmSettings?: () => void
}

export type RouteAccessLevel = 'public' | 'auth' | 'team' | 'runtime'
export type RouteLayoutKind = 'workbench' | 'fullscreen'

export interface RouteAccessMeta {
  accessLevel: RouteAccessLevel
  layout: RouteLayoutKind
  exemptUnauthorizedRedirect?: boolean
  allowTeamIdQuerySwitch?: boolean
}

export interface EditionRouteDefinition {
  id: string
  path: string
  label: string
  access?: RouteAccessMeta
  component: () => ReactNode
}

export interface EditionSettingsNavItem {
  id: string
  getLabel: (m: Messages) => string
  group: 'workspace' | 'team' | 'system'
  order: number
  component?: ComponentType
}

export interface UpgradeWelcomeProps {
  readonly bot: BotSummary
  readonly resumeTitle?: string
  readonly onEnter: (mode: 'guide' | 'resume') => void
  readonly onDismiss: () => void
}

export interface EditionSlotMap {
  upgradeWelcome?: ComponentType<UpgradeWelcomeProps>
  sidebarUsage?: ComponentType<{ onOpenSettings: (section: string) => void }>
  headerBadge?: ComponentType
  useUserMenuWorkspaceItems?: () => readonly UserAccountMenuItem[]
  /** Keeps the account menu's data observed while its trigger is mounted, so the menu opens complete. */
  useUserMenuData?: (enabled: boolean) => void
  userMenuPrimarySection?: ComponentType<UserMenuSlotProps>
  userMenuSupportItems?: ComponentType<UserMenuSlotProps>
  userMenuTeamSection?: ComponentType<UserMenuSlotProps>
  supportDialog?: ComponentType<{ readonly deferAnnouncements: boolean }>
}

export interface EditionAuthProvider {
  id: string
  supportsEmailCode: boolean
  supportsOAuth: boolean
  supportsPasswordLogin: boolean
  supportsMultiTeam: boolean
  supportsPlatformAccount: boolean
  supportsTotpMfa: boolean
  supportsDeviceSessions: boolean
  loginPath: string
}

export interface LegacyRedirectLocation {
  pathname: string
  search: string
  hash: string
}

export interface LegacyRedirectRule {
  id: string
  match: (location: LegacyRedirectLocation) => string | null
}

export type TeamRuntimeRouteState =
  | 'active'
  | 'provisioning'
  | 'missing'
  | 'failed'
  | 'unavailable'
  | 'unknown'
  | 'unauthorized'
  | 'no-team'

export type RuntimeStateReader = (
  teamId: string,
) => Promise<Exclude<TeamRuntimeRouteState, 'no-team'>>

export interface AccessTeamSummary {
  team_id: string
  role?: string
  name?: string
}

export type AccessGateDecision =
  | { kind: 'allow' }
  | { kind: 'redirect'; to: string; replace: true }

export interface AccessPolicyReturnToBridge {
  captureCurrent: () => string | undefined
  resolve: (queryReturnTo?: string, fallback?: string) => string
  consume: (queryReturnTo?: string, fallback?: string) => string
  buildLoginRedirect: (target?: unknown) => string
  buildOnboardingRedirect: (target?: unknown) => string
  buildSetupRedirect: (mode: 'create' | 'no-team' | 'provisioning', target?: unknown) => string
}

export interface AccessPolicyContext {
  pathname: string
  search: string
  hash: string
  query: Record<string, string | undefined>
  meta: RouteAccessMeta
  teams: readonly AccessTeamSummary[]
  currentTeamId: string
  setCurrentTeamId: (teamId: string) => void | Promise<void>
  teamCreationAllowed: boolean
  readRuntimeState: RuntimeStateReader
  hasOnboardingInProgress: () => boolean
  ensureOnboarding: () => Promise<boolean>
  resetOnboarding?: () => Promise<boolean>
  returnTo: AccessPolicyReturnToBridge
}

export interface AccessPolicy {
  evaluate: (context: AccessPolicyContext) => Promise<AccessGateDecision>
}

export interface Edition {
  readonly id: EditionId
  readonly displayName: string
  readonly routes: readonly EditionRouteDefinition[]
  readonly legacyRedirects: readonly LegacyRedirectRule[]
  readonly accessPolicy: AccessPolicy
  readonly settingsNavItems: readonly EditionSettingsNavItem[]
  readonly preloadSettingsChunks?: () => void
  readonly slots: EditionSlotMap
  readonly authProvider: EditionAuthProvider
  readonly targetManifest: TargetManifest
}
