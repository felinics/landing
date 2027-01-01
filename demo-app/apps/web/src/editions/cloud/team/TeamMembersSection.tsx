import {
  Avatar,
  Badge,
  Button,
  CalloutBanner,
  ConfirmPopover,
  IconButton,
  MobileTopBarButton,
  ModalShellTitleAction,
  Select,
  SettingsRow,
  SettingsSection,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableEmpty,
  TableHead,
  TableHeader,
  TableRow,
  TargetScope,
  useTargetGate,
  useTargetPendingBarrier,
  useUiTarget,
  useIsMobileViewport,
} from '@memohai/ui'
import { Trash2, UserPlus, X } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import {
  canManageTeamRole,
  hasApiErrorCorrelation,
  normalizeTeamRole,
  useCancelTeamInvitationMutation,
  useCurrentTeamId,
  useCurrentUserQuery,
  useMemohEntitlementsQuery,
  currentWorkspaceSessionKey,
  useMemberAccessMutation,
  useTeamInvitationsQuery,
  useTeamMembersQuery,
  useTeamsQuery,
  useUpdateTeamMutation,
  type InvitationInfo,
  type TeamMember,
  type TeamRole,
} from '@/data'
import { useLocale, useMessages } from '@/infra/i18n'
import { ErrorCorrelation } from '@/shared/errors'
import { formatLocalizedApiError, toastApiError } from '@/shared/feedback/toast-error'
import { formatDateOrNever, formatDateTime } from '@/shared/format'
import { NativePanel, settings, useNativePanel, type NativePanelProps } from '@/shared/settings/native-panel'
import { TargetLink, useTargetOrchestrator } from '@/shared/targets'
import { InviteMemberDialog } from './InviteMemberDialog'
import { TeamIdentityCard } from './TeamIdentityCard'
import { TeamManageSection } from './TeamManageSection'
import {
  TEAM_NAME_MAX_LENGTH,
  isPendingInvitation,
  memberDisplayName,
  memberInitials,
  memberSubtitle,
  teamRoleLabel,
} from './team-helpers'

export function TeamMembersSection() {
  const { teamId } = useCurrentTeamId()
  return <TeamMembersContent key={teamId || '__no-team__'} teamId={teamId} />
}

function TeamMembersContent({ teamId }: { readonly teamId: string }) {
  const m = useMessages()
  const { locale } = useLocale()
  const isMobile = useIsMobileViewport()
  const native = useNativePanel()
  const targets = useTargetOrchestrator()
  const [nameDraft, setNameDraft] = useState<string | null>(null)
  const { ref: memberListRef, targetProps: memberListProps } = useUiTarget('settings.people.members', { absolute: true })

  const userQuery = useCurrentUserQuery()
  const teamsQuery = useTeamsQuery()

  const teams = teamsQuery.isSuccess && teamsQuery.dataUpdatedAt > 0 ? teamsQuery.data : []
  const activeTeam = teams.find((team) => team.team_id === teamId)
  const effectiveRole = activeTeam?.role
  const isOwner = normalizeTeamRole(effectiveRole) === 'TEAM_ROLE_OWNER'
  const canManage = canManageTeamRole(effectiveRole)
  const rolePending = Boolean(teamId) && teamsQuery.isPending
  const inviteForbidden = Boolean(activeTeam) && !rolePending && !canManage
  useTargetPendingBarrier(rolePending, 'settings.people.invite')
  useTargetGate(inviteForbidden ? 'settings.people.invite' : undefined, 'forbidden', { absolute: true })

  const membersQuery = useTeamMembersQuery(teamId, { enabled: Boolean(activeTeam) })
  // Re-enable the invitation list after the role check, so a demoted
  // admin does not send a privileged request on every focus change.
  const invitationsQuery = useTeamInvitationsQuery(teamId, {
    enabled: canManage && !teamsQuery.isFetching,
  })
  const entitlementsQuery = useMemohEntitlementsQuery(teamId, {
    enabled: Boolean(activeTeam),
  })

  const updateTeam = useUpdateTeamMutation()
  const memberAccess = useMemberAccessMutation()
  const removingId = memberAccess.isPending && memberAccess.variables.action === 'remove'
    ? memberAccess.variables.userId
    : null
  const cancelInvitation = useCancelTeamInvitationMutation()

  const [savingName, setSavingName] = useState(false)
  const [inviteDialogOpen, setInviteDialogOpen] = useState(false)
  const busyInvitationId = cancelInvitation.isPending ? cancelInvitation.variables.invitationId : ''

  // Refetch errors retain the last successful payload in the query cache.
  const members = activeTeam && membersQuery.isSuccess ? membersQuery.data : []
  const invitations = canManage && invitationsQuery.isSuccess ? invitationsQuery.data : []
  if (!canManage && inviteDialogOpen) setInviteDialogOpen(false)
  const pendingInvitations = invitations.filter((inv) => isPendingInvitation(inv.status))
  const seatLimit = entitlementsQuery.isSuccess ? entitlementsQuery.data.maxSeats : undefined
  const seatNotice = seatLimit === 0
    ? m.people_noSeats()
    : seatLimit !== undefined && members.length >= seatLimit
      ? m.people_seatsFull({ count: String(members.length), limit: String(seatLimit) })
      : undefined
  const currentUserId = userQuery.data?.id ?? ''
  const memberTableColumns = canManage ? 4 : 3

  const membersTitle = !membersQuery.isSuccess
    ? m.people_members()
    : seatLimit === undefined || seatLimit === 0
      ? `${m.people_members()} (${members.length})`
      : `${m.people_members()} (${members.length}/${seatLimit})`
  const pendingInvitationsTitle = `${m.people_pendingInvitations()} (${pendingInvitations.length})`

  const loadError = teamsQuery.error || (activeTeam && membersQuery.error)
    || (canManage ? invitationsQuery.error : null)
  const unavailable = Boolean(teamId) && teamsQuery.isSuccess && !activeTeam

  function retryLoad() {
    if (!activeTeam) {
      void teamsQuery.refetch()
      return
    }
    if (membersQuery.isError) void membersQuery.refetch()
    if (canManage && invitationsQuery.isError) void invitationsQuery.refetch()
  }

  async function handleSaveName(rawName: string) {
    if (!activeTeam || !isOwner || savingName) return false
    const nextName = rawName.trim()
    if (nextName === (activeTeam.name ?? '').trim()) return true
    if (!nextName) {
      toast.error(m.teamSettings_nameRequired())
      return false
    }
    if (nextName.length > TEAM_NAME_MAX_LENGTH) {
      toast.error(m.teamSettings_nameMaxLength({ max: String(TEAM_NAME_MAX_LENGTH) }))
      return false
    }

    const workspace = currentWorkspaceSessionKey()
    setSavingName(true)
    try {
      await updateTeam.mutateAsync({
        teamId: activeTeam.team_id,
        actorId: currentUserId,
        name: nextName,
      })
      if (workspace === currentWorkspaceSessionKey()) toast.success(m.teamSettings_profileUpdated())
      return true
    } catch (error) {
      if (workspace === currentWorkspaceSessionKey()) {
        toastApiError(error, m.teamSettings_profileUpdateFailed(), { prefixFallback: true })
      }
      return false
    } finally {
      setSavingName(false)
    }
  }

  function canEditMember(member: TeamMember) {
    const role = normalizeTeamRole(member.role)
    return canManage && Boolean(currentUserId) && member.team_id === teamId
      && member.user_id !== currentUserId && (role === 'TEAM_ROLE_MEMBER' || role === 'TEAM_ROLE_ADMIN')
  }

  async function changeAccess(member: TeamMember, action: TeamRole | 'remove') {
    if (memberAccess.isPending || !canEditMember(member)) return
    if (action !== 'remove' && action !== 'TEAM_ROLE_MEMBER' && action !== 'TEAM_ROLE_ADMIN') return
    if (action === normalizeTeamRole(member.role)) return
    const workspace = currentWorkspaceSessionKey()
    const target = { teamId, actorId: currentUserId, userId: member.user_id }
    try {
      await memberAccess.mutateAsync(action === 'remove'
        ? { ...target, action }
        : { ...target, action: 'role', role: action })
      if (workspace !== currentWorkspaceSessionKey()) return
      toast.success(action === 'remove' ? m.people_removeSuccess() : m.people_roleUpdateSuccess())
    } catch (error) {
      if (workspace !== currentWorkspaceSessionKey()) return
      const message = action === 'remove' ? m.people_removeFailed() : m.people_roleUpdateFailed()
      toastApiError(error, message, { prefixFallback: true })
    }
  }

  const roles = [
    { value: 'TEAM_ROLE_MEMBER', label: m.people_roles_member() },
    { value: 'TEAM_ROLE_ADMIN', label: m.people_roles_admin() },
  ] as const

  function renderRoleSelect(member: TeamMember, className: string) {
    return (
      <Select<TeamRole>
        variant="field"
        size="sm"
        label={m.people_role()}
        value={normalizeTeamRole(member.role)}
        options={roles}
        className={className}
        disabled={memberAccess.isPending}
        onValueChange={(nextRole) => void changeAccess(member, nextRole)}
      />
    )
  }

  async function handleCancelInvitation(invitation: InvitationInfo) {
    if (!canManage || !teamId || !currentUserId || invitation.team_id !== teamId || busyInvitationId) return
    const workspace = currentWorkspaceSessionKey()
    try {
      await cancelInvitation.mutateAsync({
        teamId,
        actorId: currentUserId,
        invitationId: invitation.invitation_id,
      })
      if (workspace === currentWorkspaceSessionKey()) toast.success(m.people_cancelInvitationSuccess())
    } catch (error) {
      if (workspace !== currentWorkspaceSessionKey()) return
      toastApiError(error, m.people_cancelInvitationFailed(), { prefixFallback: true })
    }
  }

  if (native) {
    if (inviteDialogOpen && canManage && teamId && currentUserId) {
      return (
        <InviteMemberDialog
          key={currentUserId}
          open
          onOpenChange={setInviteDialogOpen}
          actorId={currentUserId}
          teamId={teamId}
          seatNotice={seatNotice}
        />
      )
    }
    if (isOwner && nameDraft !== null) {
      const close = () => { if (!savingName) setNameDraft(null) }
      const save = async () => { if (await handleSaveName(nameDraft)) setNameDraft(null) }
      return (
        <NativePanel
          name="team/identity"
          title={m.teamSettings_name()}
          onBack={close}
          action={settings.action('save', m.common_confirm(), save, { disabled: savingName })}
          groups={[settings.group(undefined, settings.field('name', m.teamSettings_name(), nameDraft, setNameDraft, {
            maxLength: TEAM_NAME_MAX_LENGTH, disabled: savingName,
          }))]}
        />
      )
    }
    const page: NativePanelProps = {
      name: 'team',
      loading: teamsQuery.isLoading || membersQuery.isLoading || invitationsQuery.isLoading,
      action: teamId && currentUserId && canManage
        ? settings.action('invite', m.people_inviteMember(), () => setInviteDialogOpen(true)) : undefined,
      groups: [
        activeTeam && settings.group(undefined,
          isOwner
            ? settings.action('edit', activeTeam.name || m.teamSettings_name(), () => setNameDraft(activeTeam.name ?? ''), {
                description: teamRoleLabel(activeTeam.role, m), value: m.common_edit(), target: 'settings.people.identity',
              })
            : settings.info(activeTeam.name || m.teamSettings_name(), teamRoleLabel(activeTeam.role, m),
                { target: 'settings.people.identity' })),
        !teamId && settings.group(undefined, settings.info(m.people_noWorkspace())),
        activeTeam && !canManage && settings.group(undefined, settings.info(m.people_readonlyHint())),
        (Boolean(loadError) || unavailable) && settings.group(undefined,
          settings.info(unavailable ? m.auth_teamUnavailableTitle() : m.people_loadFailed(),
            unavailable ? m.auth_teamUnavailableSubtitle()
              : formatLocalizedApiError(loadError, m.people_loadFailed(), { prefixFallback: true, m }).message),
          settings.action('retry', m.common_retry(), retryLoad)),
        membersQuery.isSuccess && !members.length && settings.group(membersTitle, settings.info(m.people_empty())),
        ...members.map((member, index) => {
          const name = memberDisplayName(member)
          const self = member.user_id === currentUserId
          const editable = canEditMember(member)
          const joined = formatDateOrNever(member.joined_at, { locale, fallback: m.people_never() })
          return settings.group(index ? undefined : membersTitle,
            settings.info(self ? `${name} (${m.people_you()})` : name, [memberSubtitle(member), joined].filter(Boolean).join(', '), {
              target: index ? undefined : 'settings.people.members',
              value: editable ? undefined : teamRoleLabel(member.role, m),
            }),
            editable && settings.choice(`role:${member.user_id}`, m.people_role(), normalizeTeamRole(member.role) ?? '',
              roles, role => void changeAccess(member, role), { disabled: memberAccess.isPending }),
            editable && settings.action(`remove:${member.user_id}`, m.people_removeMember(), () => changeAccess(member, 'remove'), {
              tone: 'danger', disabled: memberAccess.isPending,
              confirm: { title: m.people_removeMemberFor({ name }), description: m.people_removeConfirm() },
            }))
        }),
        canManage && settings.group(undefined,
          settings.action('inviteMember', m.people_inviteRowTitle(), () => setInviteDialogOpen(true), {
            description: seatNotice || m.people_inviteRowHint(), disabled: !currentUserId, tone: 'link', target: 'settings.people.invite',
          }),
          Boolean(seatNotice) && targets && settings.action('plans', m.billing_plans_upgradePlan(),
            () => targets.invokeTarget({ target: 'plans' }), { tone: 'link' })),
        ...pendingInvitations.map((invitation, index) => settings.group(index ? undefined : pendingInvitationsTitle,
          settings.info(invitation.email,
            `${m.people_expiresAt()}: ${formatDateTime(invitation.expires_at, { locale, fallback: m.people_never() })}`),
          settings.action(`cancel:${invitation.invitation_id}`, m.people_cancelInvitation(),
            () => handleCancelInvitation(invitation), {
              tone: 'danger', disabled: Boolean(busyInvitationId),
              confirm: { title: m.people_cancelInvitation(), description: m.people_cancelInvitationConfirm({ email: invitation.email }) },
            }))),
      ],
    }
    return activeTeam ? (
      <TeamManageSection
        nativePage={page}
        team={activeTeam}
        isOwner={isOwner}
        currentUserId={currentUserId}
        onRequestInvite={() => setInviteDialogOpen(true)}
      />
    ) : <NativePanel {...page} />
  }

  return (
    <>
      {isMobile && teamId && canManage && (
        <ModalShellTitleAction>
          <MobileTopBarButton
            label={m.people_inviteMember()}
            onClick={() => setInviteDialogOpen(true)}
          >
            <UserPlus size={20} strokeWidth={1.85} aria-hidden="true" />
          </MobileTopBarButton>
        </ModalShellTitleAction>
      )}

      <div className="flex flex-col gap-6">
        {(activeTeam || teamsQuery.isLoading) && (
          <TeamIdentityCard
            key={JSON.stringify([currentUserId, effectiveRole])}
            team={activeTeam}
            loading={teamsQuery.isLoading}
            isOwner={isOwner}
            roleLabel={teamRoleLabel(activeTeam?.role, m)}
            savingName={savingName}
            onSaveName={handleSaveName}
          />
        )}

        {(loadError || unavailable) && (
          <CalloutBanner
            tone="danger"
            title={unavailable ? m.auth_teamUnavailableTitle() : m.people_loadFailed()}
            description={unavailable
              ? m.auth_teamUnavailableSubtitle()
              : formatLocalizedApiError(loadError, m.people_loadFailed(), { prefixFallback: true, m }).message}
            action={
              <Button type="button" variant="secondary" size="sm" onClick={retryLoad}>
                {m.common_retry()}
              </Button>
            }
            details={
              hasApiErrorCorrelation(loadError) ? (
                <ErrorCorrelation error={loadError} compact />
              ) : undefined
            }
          />
        )}

        {!teamId ? (
          <CalloutBanner tone="neutral" title={m.people_noWorkspace()} />
        ) : (
          activeTeam && !canManage && <CalloutBanner tone="neutral" description={m.people_readonlyHint()} />
        )}

        {activeTeam && (
          <>
            {!membersQuery.isError && (isMobile ? (
              <div ref={memberListRef} {...memberListProps}>
                <SettingsSection title={membersTitle}>
                  {membersQuery.isPending ? (
                    <div className="space-y-2 p-4">
                      {[0, 1, 2, 3].map((index) => (
                        <Skeleton key={index} className="h-12 w-full" />
                      ))}
                    </div>
                  ) : members.length === 0 ? (
                    <SettingsRow>
                      <span className="text-[13.5px] text-ink-3">{m.people_empty()}</span>
                    </SettingsRow>
                  ) : (
                    members.map((member) => {
                      const isSelf = Boolean(currentUserId && member.user_id === currentUserId)
                      const canEdit = canEditMember(member)
                      const displayName = memberDisplayName(member)
                      const joinedText = formatDateOrNever(member.joined_at, {
                        locale,
                        fallback: m.people_never(),
                      })
                      const subtitle = [memberSubtitle(member), joinedText].filter(Boolean).join(', ')

                      return (
                        <SettingsRow
                          key={member.user_id}
                          inset="left-[64px]"
                          className="flex-col items-stretch gap-2.5"
                        >
                          <div className="flex min-w-0 items-center justify-between gap-3">
                            <div className="flex min-w-0 flex-1 items-center gap-3">
                              <Avatar
                                src={member.avatar_url || null}
                                name={displayName}
                                fallback={memberInitials(member)}
                                size="md"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="flex min-w-0 items-center gap-1.5">
                                  <p className="truncate text-[14.5px] font-medium text-ink">
                                    {displayName}
                                  </p>
                                  {isSelf && (
                                    <Badge variant="surface" size="xs" className="shrink-0">
                                      {m.people_you()}
                                    </Badge>
                                  )}
                                </div>
                                {subtitle && (
                                  <p className="mt-0.5 truncate text-[12px] text-ink-3">{subtitle}</p>
                                )}
                              </div>
                            </div>

                            {!canEdit && (
                              <Badge variant="surface" size="sm" className="shrink-0">
                                {teamRoleLabel(member.role, m)}
                              </Badge>
                            )}
                          </div>

                          {canEdit && (
                            <div className="flex items-center gap-2 pl-12">
                              {renderRoleSelect(member, 'flex-1')}
                              <ConfirmPopover
                                title={m.people_removeMemberFor({ name: displayName })}
                                description={m.people_removeConfirm()}
                                cancelLabel={m.common_cancel()}
                                confirmLabel={m.people_removeMember()}
                                destructive
                                loading={removingId === member.user_id}
                                disabled={!canEdit || memberAccess.isPending}
                                onConfirm={() => changeAccess(member, 'remove')}
                                trigger={
                                  <IconButton
                                    label={m.people_removeMemberFor({ name: displayName })}
                                    size="md"
                                    quiet
                                    disabled={!canEdit || memberAccess.isPending}
                                    className="size-9 shrink-0"
                                  >
                                    <Trash2 size={15} strokeWidth={1.65} aria-hidden="true" />
                                  </IconButton>
                                }
                              />
                            </div>
                          )}
                        </SettingsRow>
                      )
                    })
                  )}
                </SettingsSection>
              </div>
            ) : (
              <section ref={memberListRef} {...memberListProps}>
                <div className="mb-1.5 flex min-h-5 items-center justify-between gap-2 px-3.5">
                  <h3 className="cursor-default truncate text-[12.5px] font-medium text-ink-3">
                    {membersTitle}
                  </h3>
                </div>

                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{m.people_member()}</TableHead>
                      <TableHead>{m.people_role()}</TableHead>
                      <TableHead>{m.people_joinedAt()}</TableHead>
                      {canManage && (
                        <TableHead align="right" className="w-20">
                          {m.common_actions()}
                        </TableHead>
                      )}
                    </TableRow>
                  </TableHeader>

                  <TableBody>
                    {membersQuery.isPending ? (
                      <TableRow className="border-0">
                        <TableCell colSpan={memberTableColumns} className="p-0">
                          <div className="space-y-2 p-3">
                            {[0, 1, 2, 3, 4].map((index) => (
                              <Skeleton key={index} className="h-10 w-full" />
                            ))}
                          </div>
                        </TableCell>
                      </TableRow>
                    ) : members.length === 0 ? (
                      <TableEmpty colSpan={memberTableColumns} title={m.people_empty()} />
                    ) : (
                      members.map((member) => {
                        const isSelf = Boolean(currentUserId && member.user_id === currentUserId)
                        const canEdit = canEditMember(member)
                        const displayName = memberDisplayName(member)

                        return (
                          <TableRow key={member.user_id}>
                            <TableCell>
                              <div className="flex min-w-0 max-w-64 items-center gap-3">
                                <Avatar
                                  src={member.avatar_url || null}
                                  name={displayName}
                                  fallback={memberInitials(member)}
                                  size="md"
                                />
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5">
                                    <p className="truncate text-[13px] font-medium text-ink">
                                      {displayName}
                                    </p>
                                    {isSelf && (
                                      <Badge variant="surface" size="xs">
                                        {m.people_you()}
                                      </Badge>
                                    )}
                                  </div>
                                  <p className="mt-0.5 truncate text-[11.5px] text-ink-3">
                                    {memberSubtitle(member)}
                                  </p>
                                </div>
                              </div>
                            </TableCell>

                            <TableCell>
                              {canEdit ? (
                                renderRoleSelect(member, 'w-[136px]')
                              ) : (
                                <Badge variant="surface" size="sm">
                                  {teamRoleLabel(member.role, m)}
                                </Badge>
                              )}
                            </TableCell>

                            <TableCell className="whitespace-nowrap text-ink-3">
                              {formatDateOrNever(member.joined_at, {
                                locale,
                                fallback: m.people_never(),
                              })}
                            </TableCell>

                            {canManage && (
                              <TableCell align="right">
                                <div className="flex justify-end">
                                  <ConfirmPopover
                                    title={m.people_removeMemberFor({ name: displayName })}
                                    description={m.people_removeConfirm()}
                                    cancelLabel={m.common_cancel()}
                                    confirmLabel={m.people_removeMember()}
                                    destructive
                                    loading={removingId === member.user_id}
                                    disabled={!canEdit || memberAccess.isPending}
                                    onConfirm={() => changeAccess(member, 'remove')}
                                    trigger={
                                      <IconButton
                                        label={m.people_removeMemberFor({ name: displayName })}
                                        size="sm"
                                        quiet
                                        disabled={!canEdit || memberAccess.isPending}
                                      >
                                        <Trash2 size={14} strokeWidth={1.65} aria-hidden="true" />
                                      </IconButton>
                                    }
                                  />
                                </div>
                              </TableCell>
                            )}
                          </TableRow>
                        )
                      })
                    )}
                  </TableBody>
                </Table>
              </section>
            ))}

            {canManage && (
              <TargetScope prefix="settings.people">
                <SettingsSection target="invite">
                  <SettingsRow
                    label={m.people_inviteRowTitle()}
                    description={
                      seatNotice ? (
                        <span className="inline-flex flex-wrap items-center gap-x-1.5">
                          <span>{seatNotice}</span>
                          <TargetLink targetKey="plans">
                            {m.billing_plans_upgradePlan()}
                          </TargetLink>
                        </span>
                      ) : (
                        m.people_inviteRowHint()
                      )
                    }
                    className="max-md:flex-col max-md:items-stretch max-md:gap-2.5"
                  >
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      className="max-md:h-10 max-md:w-full"
                      leadingIcon={<UserPlus size={14} strokeWidth={1.65} aria-hidden="true" />}
                      onClick={() => setInviteDialogOpen(true)}
                    >
                      {m.people_inviteMember()}
                    </Button>
                  </SettingsRow>
                </SettingsSection>
              </TargetScope>
            )}
          </>
        )}

        {teamId && canManage && pendingInvitations.length > 0 && (
          isMobile ? (
            <SettingsSection title={pendingInvitationsTitle}>
              {pendingInvitations.map((invitation) => {
                const busy = busyInvitationId === invitation.invitation_id
                const expiresText = formatDateTime(invitation.expires_at, {
                  locale,
                  fallback: m.people_never(),
                })
                return (
                  <SettingsRow
                    key={invitation.invitation_id}
                    inset="left-4"
                    label={invitation.email}
                    description={`${m.people_expiresAt()}: ${expiresText}`}
                  >
                    <ConfirmPopover
                      title={m.people_cancelInvitation()}
                      description={m.people_cancelInvitationConfirm({
                        email: invitation.email,
                      })}
                      cancelLabel={m.common_cancel()}
                      confirmLabel={m.people_cancelInvitation()}
                      destructive
                      loading={busy}
                      disabled={cancelInvitation.isPending}
                      onConfirm={() => handleCancelInvitation(invitation)}
                      trigger={
                        <IconButton
                          label={m.people_cancelInvitation()}
                          size="md"
                          quiet
                          disabled={cancelInvitation.isPending}
                          className="size-10"
                        >
                          <X size={16} strokeWidth={1.75} aria-hidden="true" />
                        </IconButton>
                      }
                    />
                  </SettingsRow>
                )
              })}
            </SettingsSection>
          ) : (
            <section>
              <div className="mb-1.5 flex min-h-5 items-center justify-between gap-2 px-3.5">
                <h3 className="cursor-default truncate text-[12.5px] font-medium text-ink-3">
                  {pendingInvitationsTitle}
                </h3>
              </div>

              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{m.people_email()}</TableHead>
                    <TableHead>{m.people_expiresAt()}</TableHead>
                    <TableHead align="right" className="w-20">
                      {m.common_actions()}
                    </TableHead>
                  </TableRow>
                </TableHeader>

                <TableBody>
                  {pendingInvitations.map((invitation) => {
                    const busy = busyInvitationId === invitation.invitation_id
                    return (
                      <TableRow key={invitation.invitation_id}>
                        <TableCell className="font-medium">{invitation.email}</TableCell>
                        <TableCell className="whitespace-nowrap text-ink-3">
                          {formatDateTime(invitation.expires_at, {
                            locale,
                            fallback: m.people_never(),
                          })}
                        </TableCell>
                        <TableCell align="right">
                          <div className="flex justify-end">
                            <ConfirmPopover
                              title={m.people_cancelInvitation()}
                              description={m.people_cancelInvitationConfirm({
                                email: invitation.email,
                              })}
                              cancelLabel={m.common_cancel()}
                              confirmLabel={m.people_cancelInvitation()}
                              destructive
                              loading={busy}
                              disabled={cancelInvitation.isPending}
                              onConfirm={() => handleCancelInvitation(invitation)}
                              trigger={
                                <IconButton
                                  label={m.people_cancelInvitation()}
                                  size="sm"
                                  quiet
                                  disabled={cancelInvitation.isPending}
                                >
                                  <X size={14} strokeWidth={1.75} aria-hidden="true" />
                                </IconButton>
                              }
                            />
                          </div>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </section>
          )
        )}

        {!teamsQuery.isLoading && activeTeam && (
          <TeamManageSection
            team={activeTeam}
            isOwner={isOwner}
            currentUserId={currentUserId}
            onRequestInvite={() => setInviteDialogOpen(true)}
          />
        )}
      </div>

      {teamId && currentUserId && canManage && (
        <InviteMemberDialog
          key={JSON.stringify([teamId, currentUserId])}
          open={inviteDialogOpen}
          onOpenChange={setInviteDialogOpen}
          actorId={currentUserId}
          teamId={teamId}
          seatNotice={seatNotice}
        />
      )}
    </>
  )
}
