import { useRouter, useRouterState } from '@tanstack/react-router'
import { FeedbackIcon, UpgradeIcon, UsageIcon } from '@memohai/icon/ui'
import {
  Avatar,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  MenuGroup,
  MenuItem,
  MenuSeparator,
  MenuSubmenu,
  MenuSubmenuContent,
  MenuSubmenuTrigger,
  Spinner,
  useTargetPendingBarrier,
  useUiTarget,
} from '@memohai/ui'
import { CreditCard, Plus } from 'lucide-react'
import { Suspense, useContext, useEffect, useState } from 'react'
import { toast } from 'sonner'
import {
  currentStorefrontCard,
  currentWorkspaceSessionKey,
  formatCreditMicros,
  includedBudgetRemaining,
  includedBudgetRemainingPercent,
  pickPrimarySubscription,
  planNameOf,
  invalidateAccessSessionCache,
  useBillingUsageQuery,
  useCurrentTeamId,
  useCurrentUserQuery,
  useFeedbackPrefillStore,
  useWorkspaceSessionKey,
  useStorefrontQuery,
  useSubscriptionsQuery,
  useTeamsQuery,
  type TeamSummary,
} from '@/data'
import { FileEditGuard } from '@/embeds/file-preview/file-edit'
import { lazyPanel, PanelLoadFailure, type PanelRetryProps } from '@/embeds/lazy-panel'
import { getMessages, useLocale, useMessages } from '@/infra/i18n'
import { formatDate } from '@/shared/format'
import { backOrSettingsOverlay, clearPendingReturnTo, openSettingsOverlay, parseSettingsHash } from '@/shared/routing'
import type { EditionSlotMap, UserMenuSlotProps } from '../types'
import { UpgradeWelcome } from './UpgradeWelcome'
import { menuUpgradeTarget } from './billing/utils'
import { NativePanel, NativePanelError, useNativePanel } from '@/shared/settings/native-panel'
import type { SupportDialogProps } from './feedback/SupportDialog'

function AnnouncementLoadFailure() {
  useEffect(() => {
    const m = getMessages()
    const id = toast.error(m.v15_settingsNav_announcements(), { description: m.common_loadFailed() })
    return () => { toast.dismiss(id) }
  }, [])
  return null
}

const AnnouncementDialog = lazyPanel<object>(() =>
  import('./announcements/AnnouncementDialog').then((mod) => ({ default: mod.AnnouncementDialog })),
  AnnouncementLoadFailure,
)

const LazySupportDialog = lazyPanel<SupportDialogProps>(() =>
  import('./feedback/SupportDialog').then((mod) => ({ default: mod.SupportDialog })),
  SupportDialogLoadFailure,
)

function SupportDialogLoadFailure({
  open, onClose, targetRef, targetProps, onRetry, retrying,
}: SupportDialogProps & PanelRetryProps) {
  const m = useMessages()
  if (useNativePanel()) return <NativePanelError retry={onRetry} disabled={retrying} onBack={onClose} />
  return (
    <Dialog open={open} onOpenChange={(nextOpen) => { if (!nextOpen) onClose() }}>
      <DialogContent ref={targetRef} {...targetProps} size="sm" showClose>
        <DialogTitle>{m.feedback_title()}</DialogTitle>
        <PanelLoadFailure onRetry={onRetry} retrying={retrying} />
      </DialogContent>
    </Dialog>
  )
}

export function preloadSupportDialog(): void {
  LazySupportDialog.preload()
}

function SupportDialogPendingBarrier() {
  useTargetPendingBarrier(true, 'settings.feedback')
  return null
}

export function CloudSupportDialogSlot({ deferAnnouncements }: { readonly deferAnnouncements: boolean }) {
  const m = useMessages()
  const router = useRouter()
  const scope = useWorkspaceSessionKey()
  const { ref: targetRef, targetProps } = useUiTarget<HTMLDivElement>('settings.feedback', {
    absolute: true,
  })
  const native = useNativePanel()
  const storeOpen = useFeedbackPrefillStore((state) => state.open)
  const hash = useRouterState({ select: (state) => state.location.hash })
  const searchStr = useRouterState({ select: (state) => state.location.searchStr })
  const isFeedbackHash = parseSettingsHash(hash, searchStr)?.section === 'feedback'
  const isOpen = storeOpen || isFeedbackHash
  const [everOpened, setEverOpened] = useState(isOpen)

  useEffect(() => {
    if (!scope) return
    return () => {
      useFeedbackPrefillStore.getState().setOpen(false)
    }
  }, [scope])

  if (isOpen && !everOpened) {
    setEverOpened(true)
  }

  function handleClose() {
    useFeedbackPrefillStore.getState().setOpen(false)
    if (isFeedbackHash) {
      backOrSettingsOverlay(router, null)
    }
  }

  return (
    <>
      {!deferAnnouncements && (
        <Suspense fallback={null}>
          <AnnouncementDialog />
        </Suspense>
      )}
      {everOpened && scope && (
        <Suspense fallback={native
          ? <NativePanel name="feedback" title={m.feedback_title()} loading onBack={handleClose} groups={[]} />
          : isFeedbackHash ? <SupportDialogPendingBarrier /> : null}>
          <LazySupportDialog
            routeBacked={isFeedbackHash}
            key={scope}
            open={isOpen}
            onClose={handleClose}
            targetRef={targetRef}
            targetProps={targetProps}
          />
        </Suspense>
      )}
    </>
  )
}

function useSwitchTeam() {
  const router = useRouter()
  const { confirmDiscard } = useContext(FileEditGuard)
  const scope = useWorkspaceSessionKey()
  return (teamId: string) => {
    confirmDiscard(() => {
      if (!scope || scope !== currentWorkspaceSessionKey()) return
      // Let the access gate verify the selected membership before changing
      // active queries. The previous Bot or checkout belongs to the old team.
      clearPendingReturnTo()
      void invalidateAccessSessionCache()
      router.history.replace('/?' + new URLSearchParams({ team_id: teamId }).toString())
    })
  }
}

function teamLabel(team: TeamSummary): string {
  return team.name?.trim() || team.slug?.trim() || team.team_id
}

function teamInitial(team: TeamSummary): string {
  const first = Array.from(teamLabel(team))[0] ?? 'T'
  return /[a-z]/.test(first) ? first.toUpperCase() : first
}

function useSidebarUsage() {
  const usageQuery = useBillingUsageQuery()
  const included = usageQuery.isError ? null : usageQuery.data?.included
  return {
    usageQuery,
    remainingPercent: includedBudgetRemainingPercent(included),
    budgetCore: includedBudgetRemaining(included),
  }
}

function CloudSidebarUsage({ onOpenSettings }: { onOpenSettings: (section: string) => void }) {
  const m = useMessages()
  const { remainingPercent, budgetCore } = useSidebarUsage()
  const label = remainingPercent !== null && budgetCore
    ? `${m.sidebar_usage()}: ${m.sidebar_quotaRemaining({ percent: remainingPercent })}, ${m.billing_units_creditAmount({
        amount: formatCreditMicros(budgetCore.remaining.toString(), 'floor'),
      })}`
    : m.sidebar_usage()

  return (
    <IconButton
      label={label}
      tipSide="top"
      tipAlign="end"
      tipDelay={0}
      className="size-[34px] hover:bg-rail-hover focus-visible:ring-2 focus-visible:ring-accent"
      onClick={() => onOpenSettings('usage')}
    >
      {remainingPercent === null ? (
        <UsageIcon size={18} strokeWidth={1.75} aria-hidden="true" />
      ) : (
        <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.25" aria-hidden="true">
          <circle cx="10" cy="10" r="8" opacity="0.16" />
          {remainingPercent > 0 && (
            <circle
              cx="10"
              cy="10"
              r="8"
              pathLength="100"
              strokeDasharray={`${remainingPercent} 100`}
              strokeLinecap="round"
              transform="rotate(-90 10 10)"
            />
          )}
        </svg>
      )}
    </IconButton>
  )
}

// The menu content unmounts when closed. Observing its plan queries from the
// trigger keeps them cached, so items such as the upgrade entry render on the
// first frame instead of appearing after a refetch.
function useCloudUserMenuPlan(enabled = true) {
  const { teamId } = useCurrentTeamId()
  const { locale } = useLocale()
  const subscriptionsQuery = useSubscriptionsQuery({
    namespace: 'memoh',
    includeHistory: false,
    teamId,
    enabled: enabled && Boolean(teamId),
  })
  const storefrontQuery = useStorefrontQuery('memoh', {
    surface: 'STOREFRONT_SURFACE_DEFAULT',
    locale,
    teamId,
    enabled: enabled && Boolean(teamId),
  })
  return { subscriptionsQuery, storefrontQuery }
}

function useCloudUserMenuData(enabled: boolean) {
  useCloudUserMenuPlan(enabled)
}

export function CloudUserMenuPrimarySection({ onAction, onWarmSettings }: UserMenuSlotProps) {
  const m = useMessages()
  const { locale } = useLocale()
  const router = useRouter()

  const { usageQuery, remainingPercent, budgetCore } = useSidebarUsage()
  const { subscriptionsQuery, storefrontQuery } = useCloudUserMenuPlan()

  const includedCreditsLabel = budgetCore
    ? `${formatCreditMicros(budgetCore.remaining.toString(), 'floor')} / ${formatCreditMicros(budgetCore.limit.toString())}`
    : null

  const summaryTitle =
    (storefrontQuery.isError ? undefined : currentStorefrontCard(storefrontQuery.data)?.name)
    || planNameOf(pickPrimarySubscription(subscriptionsQuery.data ?? []))
    || m.billing_usage_includedTitle()

  const resetDate =
    !usageQuery.isError && remainingPercent !== null
      ? formatDate(usageQuery.data?.period_end, { locale })
      : ''

  let quotaDescription = ''
  if (usageQuery.isError) {
    quotaDescription = m.billing_loadFailed()
  } else if (!usageQuery.data && usageQuery.isFetching) {
    quotaDescription = m.common_loading()
  } else if (remainingPercent === null) {
    quotaDescription = m.sidebar_quotaUnavailable()
  } else if (resetDate) {
    quotaDescription = m.billing_usage_resetsOn({ date: resetDate })
  }

  const upgradeTarget = storefrontQuery.isError
    ? undefined
    : menuUpgradeTarget(storefrontQuery.data)

  return (
    <>
      <MenuSubmenu>
        <MenuSubmenuTrigger
          icon={<UsageIcon size={16} strokeWidth={1.75} aria-hidden="true" />}
          value={
            remainingPercent !== null ? (
              <span className="tabular-nums">
                {m.sidebar_quotaRemaining({ percent: remainingPercent })}
              </span>
            ) : undefined
          }
          onPointerEnter={onWarmSettings}
        >
          {m.sidebar_usage()}
        </MenuSubmenuTrigger>
        <MenuSubmenuContent width="w-64" align="start">
          <div className="px-2.5 py-2 select-none" data-usage-menu-summary="">
            <div className="flex items-baseline justify-between gap-3 text-[13.5px] leading-snug">
              <span className="min-w-0 truncate font-medium text-ink">{summaryTitle}</span>
              <span className="shrink-0 text-ink tabular-nums">
                {includedCreditsLabel ?? '—'}
              </span>
            </div>
            {quotaDescription && (
              <p className="mt-0.5 text-[12px] leading-snug text-ink-3">{quotaDescription}</p>
            )}
          </div>
          <MenuSeparator />
          <MenuItem
            icon={<UsageIcon size={16} strokeWidth={1.75} aria-hidden="true" />}
            onPointerEnter={onWarmSettings}
            onClick={() => onAction(() => openSettingsOverlay(router, 'usage'))}
          >
            {m.sidebar_usage()}
          </MenuItem>
          <MenuItem
            icon={<CreditCard size={16} strokeWidth={1.75} aria-hidden="true" />}
            onPointerEnter={onWarmSettings}
            onClick={() => onAction(() => openSettingsOverlay(router, 'billing'))}
          >
            {m.sidebar_billing()}
          </MenuItem>
        </MenuSubmenuContent>
      </MenuSubmenu>

      {upgradeTarget?.name && (
        <MenuItem
          icon={<UpgradeIcon size={16} strokeWidth={1.75} aria-hidden="true" />}
          onClick={() => onAction(() => router.history.push('/plans'))}
        >
          {m.sidebar_userMenu_upgradeTo({ plan: upgradeTarget.name })}
        </MenuItem>
      )}
    </>
  )
}

export function CloudUserMenuSupportItems({ onAction }: UserMenuSlotProps) {
  const m = useMessages()
  return (
    <MenuItem
      icon={<FeedbackIcon size={16} strokeWidth={1.75} aria-hidden="true" />}
      onClick={() =>
        onAction(() => {
          useFeedbackPrefillStore.getState().openSupport()
        })
      }
    >
      {m.sidebar_feedback()}
    </MenuItem>
  )
}

export function CloudUserMenuTeamSection({ onAction }: UserMenuSlotProps) {
  const m = useMessages()
  const switchTeam = useSwitchTeam()
  const router = useRouter()
  const { teamId } = useCurrentTeamId()
  const currentUserQuery = useCurrentUserQuery()
  const teamsQuery = useTeamsQuery()

  const teams = teamsQuery.data ?? []
  if (teams.length <= 1) return null

  const currentTeam = teams.find((team) => team.team_id === teamId)
  const currentTeamLabel = currentTeam ? teamLabel(currentTeam) : m.sidebar_workspace()
  const canCreateTeam = currentUserQuery.data?.team_creation_allowed !== false

  function handleSelectTeam(nextTeamId: string) {
    if (nextTeamId === teamId) return
    onAction(() => switchTeam(nextTeamId))
  }

  return (
    <>
      <MenuSeparator />
      <MenuGroup>
        <MenuSubmenu>
          <MenuSubmenuTrigger
            icon={
              <Avatar
                src={currentTeam?.avatar_url || null}
                name={currentTeamLabel}
                fallback={currentTeam ? teamInitial(currentTeam) : 'T'}
                size="xs"
                className="size-4 text-[10px]"
              />
            }
          >
            {currentTeamLabel}
          </MenuSubmenuTrigger>
          <MenuSubmenuContent width="w-64" align="start">
            {teams.map((team) => {
              const label = teamLabel(team)
              const isCurrent = team.team_id === teamId
              return (
                <MenuItem
                  key={team.team_id}
                  checked={isCurrent}
                  aria-current={isCurrent ? 'true' : undefined}
                  icon={
                    <Avatar
                      src={team.avatar_url || null}
                      name={label}
                      fallback={teamInitial(team)}
                      size="xs"
                      className="size-4 text-[10px]"
                    />
                  }
                  onClick={() => handleSelectTeam(team.team_id)}
                >
                  {label}
                </MenuItem>
              )
            })}

            {teamsQuery.isError && (
              <MenuItem
                closeOnClick={false}
                onClick={() => {
                  void teamsQuery.refetch()
                }}
              >
                {m.teamSettings_loadFailed()}
              </MenuItem>
            )}

            {teamsQuery.isFetching && teams.length === 0 && (
              <MenuItem disabled icon={<Spinner size="xs" />}>
                {m.common_loading()}
              </MenuItem>
            )}

            {canCreateTeam && (
              <>
                <MenuSeparator />
                <MenuItem
                  icon={<Plus size={16} strokeWidth={1.75} aria-hidden="true" />}
                  onClick={() => onAction(() => router.history.push('/plans?flow=new-team'))}
                >
                  {m.sidebar_userMenu_newWorkspace()}
                </MenuItem>
              </>
            )}
          </MenuSubmenuContent>
        </MenuSubmenu>
      </MenuGroup>
    </>
  )
}

export const cloudSlots: EditionSlotMap = {
  sidebarUsage: CloudSidebarUsage,
  useUserMenuData: useCloudUserMenuData,
  userMenuPrimarySection: CloudUserMenuPrimarySection,
  userMenuSupportItems: CloudUserMenuSupportItems,
  userMenuTeamSection: CloudUserMenuTeamSection,
  upgradeWelcome: UpgradeWelcome,
  supportDialog: CloudSupportDialogSlot,
}
