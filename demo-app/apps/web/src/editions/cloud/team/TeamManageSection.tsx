import { useRouter } from '@tanstack/react-router'
import {
  Avatar,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  FieldStack,
  InlineCopyText,
  Input,
  RadioGroup,
  RadioGroupItem,
  ScrollArea,
  SettingsRow,
  SettingsSection,
  TargetScope,
} from '@memohai/ui'
import { useState } from 'react'
import { toast } from 'sonner'
import {
  currentWorkspaceSessionKey,
  fetchCurrentUser,
  invalidateAccessSessionCache,
  listTeamMembers,
  normalizeTeamRole,
  useBotsQuery,
  useCurrentUserQuery,
  useTeamDepartureMutation,
  useForgetTeamAndFallback,
  useTransferTeamOwnershipMutation,
  type TeamMember,
  type TeamSummary,
} from '@/data'
import { useMessages } from '@/infra/i18n'
import { toastApiError } from '@/shared/feedback/toast-error'
import { buildSetupRedirectPath, clearPendingReturnTo } from '@/shared/routing'
import { NativePanel, settings, type NativePanelProps } from '@/shared/settings/native-panel'
import { TargetLink, useTargetOrchestrator } from '@/shared/targets'
import { memberDisplayName, memberInitials, memberSubtitle } from './team-helpers'

// Team ownership and Bot grants are independent. Let the user inspect each
// Bot before leaving without changing its owner or granting access implicitly.
function BotAccessReview({ teamId, userId, disabled, onReview, nativePage }: {
  nativePage?: NativePanelProps
  teamId: string
  userId: string
  disabled: boolean
  onReview: () => void
}) {
  const m = useMessages()
  const bots = useBotsQuery({ teamId, verifyOnOpen: true })
  const targets = useTargetOrchestrator()
  const failed = !bots.isSuccess || bots.isPaused || !userId
  const owned = bots.data?.items?.flatMap((bot) => {
    const handle = bot.name?.trim()
    if (!handle || bot.owner_user_id !== userId || bot.status === 'deleting') return []
    const name = bot.display_name?.trim()
    const label = name && name !== handle ? `${name} @${handle}` : `@${handle}`
    return [{ id: bot.id, handle, label }]
  })
  if (nativePage) {
    return (
      <NativePanel
        {...nativePage}
        loading={bots.isFetching}
        groups={[
          ...nativePage.groups,
          !bots.isFetching && failed && settings.group(undefined, settings.info(m.teamSettings_botReviewFailed())),
          !bots.isFetching && !failed && owned && settings.group(m.teamSettings_botReview(),
            ...owned.map(bot => settings.action(`owned:${bot.handle}`, bot.label, () => {
              onReview()
              targets?.invokeTarget({ target: 'bot.access.workspace-members', params: { handle: bot.handle } })
            }, { disabled: disabled || !targets, tone: 'link' }))),
        ]}
      />
    )
  }
  if (bots.isFetching) return <p role="status" className="text-sm text-ink-3">{m.common_loading()}</p>
  if (failed) return <p role="status" className="text-sm text-ink-3">{m.teamSettings_botReviewFailed()}</p>
  if (!owned?.length) return null

  return (
    <div className="min-w-0 space-y-2 text-sm">
      <p className="text-ink-2">{m.teamSettings_botReview()}</p>
      <ScrollArea className="max-h-40">
        <ul>
          {owned.map((bot) => (
            <li key={bot.id}>
              <TargetLink
                targetKey="bot.access.workspace-members"
                params={{ handle: bot.handle }}
                title={bot.label}
                className="max-w-full truncate py-1 text-left"
                onBeforeNavigate={onReview}
                disabled={disabled}
              >
                {bot.label}
              </TargetLink>
            </li>
          ))}
        </ul>
      </ScrollArea>
    </div>
  )
}

export interface TeamManageSectionProps {
  readonly nativePage?: NativePanelProps
  readonly team: TeamSummary
  readonly isOwner: boolean
  readonly currentUserId: string
  readonly onRequestInvite: () => void
}

export function TeamManageSection({
  team,
  isOwner,
  currentUserId,
  onRequestInvite,
  nativePage,
}: TeamManageSectionProps) {
  const m = useMessages()
  const router = useRouter()
  const currentUserQuery = useCurrentUserQuery()
  const forgetTeamAndFallback = useForgetTeamAndFallback()
  const departure = useTeamDepartureMutation()
  const transferOwnershipMutation = useTransferTeamOwnershipMutation()

  const [leaveChecking, setLeaveChecking] = useState(false)
  const [leaveDialogOpen, setLeaveDialogOpen] = useState(false)
  const [transferOwnerOpen, setTransferOwnerOpen] = useState(false)
  const [transferCandidates, setTransferCandidates] = useState<TeamMember[]>([])
  const [transferTargetId, setTransferTargetId] = useState('')
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [deleteConfirmName, setDeleteConfirmName] = useState('')

  // A transfer started here still has its own separate leave confirmation.
  // Losing ownership elsewhere must discard the previous destructive choices.
  if (!isOwner && transferOwnerOpen) setTransferOwnerOpen(false)
  if (!isOwner && deleteDialogOpen) setDeleteDialogOpen(false)

  const teamName = team.name ?? ''
  const canCreateTeam = currentUserQuery.data?.team_creation_allowed !== false
  const typedDeleteName = deleteConfirmName.trim()
  const deleteMismatch = typedDeleteName.length > 0 && typedDeleteName !== teamName.trim()
  const canConfirmDelete = teamName.trim().length > 0 && typedDeleteName === teamName.trim()

  async function resolveSelfUserId(): Promise<string> {
    if (currentUserId) return currentUserId
    const profile = await fetchCurrentUser()
    return profile.id || ''
  }

  async function handleLeaveClick() {
    if (leaveChecking || departure.isPending) return
    if (!isOwner) {
      setLeaveDialogOpen(true)
      return
    }

    setLeaveChecking(true)
    try {
      const userId = await resolveSelfUserId()
      if (!userId) {
        toast.error(m.teamSettings_leaveFailed())
        return
      }
      const members = await listTeamMembers(team.team_id)
      const others = members.filter((member) => {
        const role = normalizeTeamRole(member.role)
        return member.team_id === team.team_id && member.user_id && member.user_id !== userId
          && (role === 'TEAM_ROLE_ADMIN' || role === 'TEAM_ROLE_MEMBER')
      })
      setTransferCandidates(others)
      setTransferTargetId('')
      setTransferOwnerOpen(true)
    } catch (error) {
      toastApiError(error, m.teamSettings_loadFailed(), { prefixFallback: true })
    } finally {
      setLeaveChecking(false)
    }
  }

  async function handleTransfer() {
    if (!isOwner || !transferTargetId || transferOwnershipMutation.isPending) return
    const workspace = currentWorkspaceSessionKey()
    const entry = router.history.location
    const isCurrent = () => entry === router.history.location && workspace === currentWorkspaceSessionKey()
    try {
      await transferOwnershipMutation.mutateAsync({
        teamId: team.team_id,
        ownerId: currentUserId,
        newOwnerUserId: transferTargetId,
      })
      await invalidateAccessSessionCache()
      if (!isCurrent()) return
      toast.success(m.teamSettings_transferOwnerSuccess())
      setTransferOwnerOpen(false)
      setLeaveDialogOpen(true)
    } catch (error) {
      await invalidateAccessSessionCache()
      if (isCurrent()) toastApiError(error, m.teamSettings_transferOwnerFailed(), { prefixFallback: true })
    }
  }

  async function handleDeparture(action: 'delete' | 'leave') {
    if (departure.isPending || (action === 'delete' ? !isOwner || !canConfirmDelete : isOwner)) return
    const workspace = currentWorkspaceSessionKey()
    const isCurrent = () => workspace && workspace === currentWorkspaceSessionKey()
    try {
      const result = await departure.mutateAsync({
        action,
        teamId: team.team_id,
        selfUserId: currentUserId,
        confirmedName: typedDeleteName,
      })
      await invalidateAccessSessionCache()
      if (!isCurrent()) return
      if (result.confirmed) {
        toast.success(action === 'delete' ? m.teamSettings_deleteSuccess() : m.teamSettings_leaveSuccess())
      } else {
        toast.info(m.auth_teamUnavailableTitle())
      }
      setLeaveDialogOpen(false)
      setDeleteDialogOpen(false)
      clearPendingReturnTo()
      const { nextTeamId } = forgetTeamAndFallback(team.team_id, { teams: result.teams })
      router.history.replace(nextTeamId
        ? `/?team_id=${encodeURIComponent(nextTeamId)}`
        : buildSetupRedirectPath('no-team'))
    } catch (error) {
      await invalidateAccessSessionCache()
      if (!isCurrent()) return
      toastApiError(error, action === 'delete' ? m.teamSettings_deleteFailed() : m.teamSettings_leaveFailed(), {
        prefixFallback: true,
      })
    }
  }

  function handleInviteInstead() {
    setTransferOwnerOpen(false)
    onRequestInvite()
  }

  function handleDeleteDialogOpenChange(nextOpen: boolean) {
    if (departure.isPending) return
    if (nextOpen) {
      setDeleteConfirmName('')
    }
    setDeleteDialogOpen(nextOpen)
  }

  const createTeam = () => router.history.push('/plans?flow=new-team')
  if (nativePage) {
    if (transferOwnerOpen && isOwner) {
      const busy = transferOwnershipMutation.isPending
      const hasCandidates = transferCandidates.length > 0
      return (
        <NativePanel
          name="team/transfer"
          title={m.teamSettings_transferOwnerTitle()}
          onBack={() => { if (!busy) setTransferOwnerOpen(false) }}
          groups={[
            settings.group(undefined, settings.info(hasCandidates
              ? m.teamSettings_transferOwnerDescription({ name: teamName })
              : m.teamSettings_transferOwnerEmpty({ name: teamName }))),
            hasCandidates && settings.group(undefined,
              settings.choice('owner', m.teamSettings_transferOwnerTitle(), transferTargetId, transferCandidates.map(member => ({
                label: memberDisplayName(member), value: member.user_id, description: memberSubtitle(member),
              })), setTransferTargetId, { disabled: busy })),
          ]}
          footer={[hasCandidates
            ? { id: 'transfer', label: m.teamSettings_transferOwnerConfirm(), run: handleTransfer,
                disabled: busy || !transferTargetId, tone: 'primary' }
            : { id: 'invite', label: m.people_inviteMember(), run: handleInviteInstead, tone: 'primary' }]}
        />
      )
    }
    if (leaveDialogOpen) {
      const close = () => { if (!departure.isPending) setLeaveDialogOpen(false) }
      return (
        <BotAccessReview
          teamId={team.team_id}
          userId={currentUserId}
          disabled={departure.isPending}
          onReview={close}
          nativePage={{
            name: 'team/leave', title: m.teamSettings_leaveTeamTitle({ name: teamName }), onBack: close,
            groups: [settings.group(undefined, settings.info(m.teamSettings_leaveTeamDescription()))],
            footer: [{ id: 'leave', label: m.teamSettings_leaveTeam(), run: () => handleDeparture('leave'),
              disabled: isOwner || departure.isPending, tone: 'danger' }],
          }}
        />
      )
    }
    if (deleteDialogOpen && isOwner) {
      return (
        <NativePanel
          name="team/delete"
          title={m.teamSettings_deleteTeamTitle()}
          onBack={() => handleDeleteDialogOpenChange(false)}
          groups={[
            settings.group(undefined,
              settings.info(m.teamSettings_deleteTeamDescription()),
              settings.field('confirmName', m.teamSettings_deleteTeamConfirmLabel({ name: teamName }),
                deleteConfirmName, setDeleteConfirmName, {
                  hint: m.teamSettings_deleteTeamConfirmPlaceholder(), disabled: departure.isPending,
                  description: deleteMismatch ? m.teamSettings_deleteTeamConfirmMismatch() : undefined,
                })),
          ]}
          footer={[{ id: 'delete', label: m.common_delete(), tone: 'danger', run: () => handleDeparture('delete'),
            disabled: !canConfirmDelete || departure.isPending }]}
        />
      )
    }
    return (
      <NativePanel
        {...nativePage}
        groups={[
          ...nativePage.groups,
          { ...settings.group(m.teamSettings_manageSection(),
            settings.copy(m.teamSettings_teamIdSection(), team.team_id),
            canCreateTeam && settings.action('workspace', m.sidebar_userMenu_createWorkspaceTitle(), createTeam, {
              description: m.sidebar_userMenu_createWorkspaceDescription(), tone: 'link',
            }),
            settings.action('leave', m.teamSettings_leaveTeam(), handleLeaveClick, {
              description: m.teamSettings_leaveTeamHint(), disabled: leaveChecking || departure.isPending, tone: 'danger',
            }),
            isOwner && settings.action('delete', m.teamSettings_deleteTeam(), () => handleDeleteDialogOpenChange(true),
              { description: m.teamSettings_deleteTeamHint(), tone: 'danger' })), target: 'settings.people.manage' },
        ]}
      />
    )
  }

  return (
    <>
      <TargetScope prefix="settings.people">
        <SettingsSection title={m.teamSettings_manageSection()} target="manage">
        <SettingsRow label={m.teamSettings_teamIdSection()} className="max-md:gap-3">
          <InlineCopyText
            value={team.team_id}
            copyLabel={m.teamSettings_copyTeamId()}
            copiedLabel={m.common_copied()}
            onCopyResult={(ok) => {
              if (ok) toast.success(m.teamSettings_teamIdCopied())
            }}
            className="max-w-[16rem] text-[12.5px] max-md:max-w-[12rem]"
          >
            {team.team_id}
          </InlineCopyText>
        </SettingsRow>

        {canCreateTeam && (
          <SettingsRow
            label={m.sidebar_userMenu_createWorkspaceTitle()}
            description={m.sidebar_userMenu_createWorkspaceDescription()}
            className="max-md:flex-col max-md:items-stretch max-md:gap-2.5"
          >
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="max-md:h-10 max-md:w-full"
              onClick={createTeam}
            >
              {m.sidebar_userMenu_newWorkspace()}
            </Button>
          </SettingsRow>
        )}

        <SettingsRow
          label={<span className="text-danger">{m.teamSettings_leaveTeam()}</span>}
          description={m.teamSettings_leaveTeamHint()}
          className="max-md:flex-col max-md:items-stretch max-md:gap-2.5"
        >
          <Button
            type="button"
            variant="secondary"
            size="sm"
            loading={leaveChecking}
            disabled={leaveChecking || departure.isPending}
            className="max-md:h-10 max-md:w-full"
            onClick={() => void handleLeaveClick()}
          >
            {m.teamSettings_leaveTeam()}
          </Button>
        </SettingsRow>

        {isOwner && (
          <SettingsRow
            label={<span className="text-danger">{m.teamSettings_deleteTeam()}</span>}
            description={m.teamSettings_deleteTeamHint()}
            className="max-md:flex-col max-md:items-stretch max-md:gap-2.5"
          >
            <Button
              type="button"
              variant="danger"
              size="sm"
              className="max-md:h-10 max-md:w-full"
              onClick={() => handleDeleteDialogOpenChange(true)}
            >
              {m.teamSettings_deleteTeam()}
            </Button>
          </SettingsRow>
        )}
      </SettingsSection>
      </TargetScope>

      {/* Step 1 for sole Owner: transfer ownership before leaving */}
      <Dialog
        open={transferOwnerOpen}
        onOpenChange={(nextOpen) => {
          if (transferOwnershipMutation.isPending) return
          setTransferOwnerOpen(nextOpen)
        }}
      >
        <DialogContent size="md">
          <DialogHeader>
            <DialogTitle>{m.teamSettings_transferOwnerTitle()}</DialogTitle>
            <DialogDescription>
              {transferCandidates.length > 0 ? (
                m.teamSettings_transferOwnerDescription({ name: teamName })
              ) : (
                <>
                  {m.teamSettings_transferOwnerEmpty({ name: teamName })}{' '}
                  <TargetLink
                    targetKey="settings.people.invite"
                    onBeforeNavigate={() => setTransferOwnerOpen(false)}
                    onFallbackClick={handleInviteInstead}
                  >
                    {m.people_inviteMember()}
                  </TargetLink>
                </>
              )}
            </DialogDescription>
          </DialogHeader>

          {transferCandidates.length > 0 && (
            <ScrollArea className="mt-4 max-h-72">
              <RadioGroup
                value={transferTargetId}
                disabled={transferOwnershipMutation.isPending}
                onValueChange={setTransferTargetId}
                className="gap-2"
              >
                {transferCandidates.map((member) => (
                  <RadioGroupItem
                    key={member.user_id}
                    value={member.user_id}
                    card
                    leading={
                      <Avatar
                        src={member.avatar_url || null}
                        name={memberDisplayName(member)}
                        fallback={memberInitials(member)}
                        size="sm"
                      />
                    }
                    label={memberDisplayName(member)}
                    description={memberSubtitle(member)}
                  />
                ))}
              </RadioGroup>
            </ScrollArea>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={transferOwnershipMutation.isPending}
              onClick={() => setTransferOwnerOpen(false)}
            >
              {m.common_cancel()}
            </Button>

            {transferCandidates.length > 0 ? (
              <Button
                type="button"
                variant="primary"
                size="sm"
                loading={transferOwnershipMutation.isPending}
                disabled={!isOwner || !transferTargetId || transferOwnershipMutation.isPending}
                onClick={() => void handleTransfer()}
              >
                {m.teamSettings_transferOwnerConfirm()}
              </Button>
            ) : (
              <Button type="button" variant="primary" size="sm" onClick={handleInviteInstead}>
                {m.people_inviteMember()}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Step 2 (or direct for non-Owner): confirm leaving team */}
      <Dialog
        open={leaveDialogOpen}
        onOpenChange={(nextOpen) => {
          if (departure.isPending) return
          setLeaveDialogOpen(nextOpen)
        }}
      >
        <DialogContent size="md">
          <DialogHeader>
            <DialogTitle>{m.teamSettings_leaveTeamTitle({ name: teamName })}</DialogTitle>
            <DialogDescription>{m.teamSettings_leaveTeamDescription()}</DialogDescription>
          </DialogHeader>

          {leaveDialogOpen && (
            <BotAccessReview
              teamId={team.team_id}
              userId={currentUserId}
              disabled={departure.isPending}
              onReview={() => setLeaveDialogOpen(false)}
            />
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={departure.isPending}
              onClick={() => setLeaveDialogOpen(false)}
            >
              {m.common_cancel()}
            </Button>
            <Button
              type="button"
              variant="danger"
              size="sm"
              loading={departure.isPending}
              disabled={departure.isPending}
              onClick={() => void handleDeparture('leave')}
            >
              {m.teamSettings_leaveTeam()}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete team confirmation (Owner only, exact team name required) */}
      {isOwner && (
        <Dialog open={deleteDialogOpen} onOpenChange={handleDeleteDialogOpenChange}>
          <DialogContent size="md">
            <DialogHeader>
              <DialogTitle>{m.teamSettings_deleteTeamTitle()}</DialogTitle>
              <DialogDescription>{m.teamSettings_deleteTeamDescription()}</DialogDescription>
            </DialogHeader>

            <div className="mt-4">
              <FieldStack
                htmlFor="team-delete-confirm"
                label={m.teamSettings_deleteTeamConfirmLabel({ name: teamName })}
                error={deleteMismatch ? m.teamSettings_deleteTeamConfirmMismatch() : undefined}
              >
                <Input
                  id="team-delete-confirm"
                  value={deleteConfirmName}
                  placeholder={m.teamSettings_deleteTeamConfirmPlaceholder()}
                  autoComplete="off"
                  invalid={deleteMismatch}
                  disabled={departure.isPending}
                  onChange={(event) => setDeleteConfirmName(event.target.value)}
                />
              </FieldStack>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={departure.isPending}
                onClick={() => handleDeleteDialogOpenChange(false)}
              >
                {m.common_cancel()}
              </Button>
              <Button
                type="button"
                variant="danger"
                size="sm"
                loading={departure.isPending}
                disabled={!canConfirmDelete || departure.isPending}
                onClick={() => void handleDeparture('delete')}
              >
                {m.common_delete()}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </>
  )
}
