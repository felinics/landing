import {
  Avatar,
  Button,
  CalloutBanner,
  Checkbox,
  ConfirmPopover,
  ExpandableSettingsRow,
  IconButton,
  InlineLoadingRow,
  SearchableSelect,
  SegmentedControl,
  SegmentedItem,
  SettingsRow,
  SettingsSection,
  TargetScope,
  type SearchableSelectOption,
} from '@memohai/ui'
import { useQueryClient } from '@tanstack/react-query'
import { Globe, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import {
  hasWorkspaceScope,
  integrationKeys,
  useBotUserAccessCandidatesQuery,
  useBotUserAccessQuery,
  useCurrentTeamId,
  useGrantBotUserAccessMutation,
  useRevokeBotUserAccessMutation,
  useTeamMembersQuery,
  useUpdateBotUserAccessMutation,
} from '@/data'
import { useMessages } from '@/infra/i18n'
import { ErrorCorrelation } from '@/shared/errors'
import { formatLocalizedApiError, toastApiError } from '@/shared/feedback/toast-error'
import { TargetLink } from '@/shared/targets'
import {
  BOT_PERMISSION_ORDER,
  expandBotPermissions,
  type BotPermission,
} from '../types'
import {
  applyPermissionToggle,
  getBotPermissionLabel,
  indexTeamMembers,
  resolveUserGrantIdentity,
} from './user-access-identity'

interface UserGrantLike {
  readonly id?: string
  readonly is_owner?: boolean
  readonly permissions?: readonly string[]
  readonly subject_type?: string
  readonly user_id?: string
  readonly user_username?: string
  readonly user_display_name?: string
  readonly user_avatar_url?: string
}

function PermissionFields({
  value, disabled, onChange,
}: {
  readonly value: readonly BotPermission[]
  readonly disabled: boolean
  readonly onChange: (permission: BotPermission, checked: boolean) => void
}) {
  const m = useMessages()

  return (
    <fieldset className="min-w-0 flex-1">
      <legend className="sr-only">{m.bots_access_userAccess_permissionsQuestion()}</legend>
      <div className="grid gap-3 @[344px]/settings-card:grid-cols-2 @[560px]/settings-card:grid-cols-3">
        {BOT_PERMISSION_ORDER.map((permission) => (
          <Checkbox
            key={permission}
            label={getBotPermissionLabel(permission, m)}
            checked={value.includes(permission)}
            disabled={disabled}
            onCheckedChange={(checked) => onChange(permission, checked)}
          />
        ))}
      </div>
      <p className="mt-3 text-[13px] leading-5 text-ink-2">{m.bots_access_userAccess_subtitle()}</p>
    </fieldset>
  )
}

export interface WorkspaceMembersTabProps {
  readonly botId: string
  readonly teamId?: string
}

export function WorkspaceMembersTab({ botId, teamId }: WorkspaceMembersTabProps) {
  const m = useMessages()
  const queryClient = useQueryClient()
  const { teamId: activeTeamId } = useCurrentTeamId()
  const resolvedTeamId = teamId ?? activeTeamId

  const grantsQuery = useBotUserAccessQuery(botId, { teamId })
  const teamMembersQuery = useTeamMembersQuery(resolvedTeamId)

  const grantMutation = useGrantBotUserAccessMutation()
  const updateMutation = useUpdateBotUserAccessMutation()
  const revokeMutation = useRevokeBotUserAccessMutation()

  const [formVisible, setFormVisible] = useState(false)
  const [expandedGrantId, setExpandedGrantId] = useState<string | null>(null)
  const [formSubjectType, setFormSubjectType] = useState<'user' | 'everyone'>('user')
  const [formUserId, setFormUserId] = useState('')
  const [formPermissions, setFormPermissions] = useState<readonly BotPermission[]>(['chat'])
  const [busyGrantIds, setBusyGrantIds] = useState<ReadonlySet<string>>(() => new Set())
  const [localPermissionOverrides, setLocalPermissionOverrides] = useState<
    ReadonlyMap<string, readonly BotPermission[]>
  >(() => new Map())

  const candidatesQuery = useBotUserAccessCandidatesQuery(
    botId,
    { limit: 200 },
    { teamId, enabled: formVisible },
  )

  const grants: readonly UserGrantLike[] = grantsQuery.data?.items ?? []
  const teamMembersById = indexTeamMembers(teamMembersQuery.data ?? [])
  const everyoneExists = grants.some((grant) => grant.subject_type === 'everyone')

  const takenUserIds = new Set(
    grants
      .filter((grant) => grant.subject_type === 'user' && Boolean(grant.user_id))
      .map((grant) => grant.user_id!),
  )

  const candidateOptions: SearchableSelectOption<string>[] = (candidatesQuery.data?.items ?? [])
    .filter((candidate) => Boolean(candidate.id) && !takenUserIds.has(candidate.id!))
    .map((candidate) => {
      const member = teamMembersById.get(candidate.id ?? '')
      const username = member?.username || candidate.username || ''
      const label =
        member?.display_name ||
        member?.username ||
        member?.email ||
        candidate.display_name ||
        candidate.username ||
        candidate.id ||
        ''
      const avatarUrl = member?.avatar_url || candidate.avatar_url || ''
      const description = username ? `@${username}` : member?.email || undefined
      return {
        value: candidate.id!,
        label,
        description,
        icon: <Avatar size="xs" src={avatarUrl} name={label} />,
        keywords: [
          username,
          member?.display_name ?? '',
          member?.email ?? '',
          candidate.display_name ?? '',
        ],
      }
    })

  const canSubmit =
    formPermissions.length > 0 &&
    (formSubjectType === 'everyone' ? !everyoneExists : Boolean(formUserId))

  function invalidateCrossTabChannelManagers() {
    if (!hasWorkspaceScope(resolvedTeamId)) return
    void queryClient.invalidateQueries({
      queryKey: integrationKeys.channelManagers(resolvedTeamId, botId),
    })
  }

  function openAddForm() {
    setExpandedGrantId(null)
    setFormSubjectType('user')
    setFormUserId('')
    setFormPermissions(['chat'])
    setFormVisible(true)
  }

  function closeForm() {
    setFormVisible(false)
    setFormUserId('')
  }

  function handleFormPermissionChange(permission: BotPermission, checked: boolean) {
    setFormPermissions((prev) => applyPermissionToggle(new Set(prev), permission, checked))
  }

  function addBusy(grantId: string) {
    setBusyGrantIds((prev) => new Set(prev).add(grantId))
  }

  function removeBusy(grantId: string) {
    setBusyGrantIds((prev) => {
      const next = new Set(prev)
      next.delete(grantId)
      return next
    })
  }

  async function handleCreateGrant() {
    if (!canSubmit || grantMutation.isPending) return
    try {
      await grantMutation.mutateAsync({
        botId,
        teamId,
        body: {
          subject_type: formSubjectType,
          user_id: formSubjectType === 'user' ? formUserId : undefined,
          permissions: [...formPermissions],
        },
      })
      invalidateCrossTabChannelManagers()
      toast.success(m.bots_access_userAccess_saved())
      closeForm()
    } catch (error) {
      toastApiError(error, m.bots_access_userAccess_saveFailed())
    }
  }

  async function handleTogglePermission(
    grant: UserGrantLike,
    permission: BotPermission,
    checked: boolean,
  ) {
    if (grant.is_owner || !grant.id) return
    const grantId = grant.id
    const currentList =
      localPermissionOverrides.get(grantId) ?? expandBotPermissions(grant.permissions)
    const nextPermissions = applyPermissionToggle(new Set(currentList), permission, checked)
    if (nextPermissions.length === 0) {
      toast.error(m.bots_access_userAccess_atLeastOnePermission())
      return
    }

    setLocalPermissionOverrides((prev) => new Map(prev).set(grantId, nextPermissions))
    addBusy(grantId)
    try {
      await updateMutation.mutateAsync({
        botId,
        teamId,
        grantId,
        body: { permissions: nextPermissions },
      })
      invalidateCrossTabChannelManagers()
    } catch (error) {
      toastApiError(error, m.bots_access_userAccess_saveFailed())
    } finally {
      setLocalPermissionOverrides((prev) => {
        const next = new Map(prev)
        next.delete(grantId)
        return next
      })
      removeBusy(grantId)
    }
  }

  async function handleDeleteGrant(grant: UserGrantLike) {
    if (grant.is_owner || !grant.id) return
    const grantId = grant.id
    addBusy(grantId)
    try {
      await revokeMutation.mutateAsync({ botId, teamId, grantId })
      invalidateCrossTabChannelManagers()
      toast.success(m.bots_access_userAccess_removed())
    } catch (error) {
      toastApiError(error, m.bots_access_userAccess_removeFailed())
    } finally {
      removeBusy(grantId)
    }
  }

  if (grantsQuery.isError && grantsQuery.data === undefined) {
    const errorView = formatLocalizedApiError(grantsQuery.error, m.common_loadFailed(), { m })
    return (
      <CalloutBanner
        tone="danger"
        title={m.common_loadFailed()}
        description={errorView.message}
        details={<ErrorCorrelation error={grantsQuery.error} compact />}
        action={
          <Button
            variant="secondary"
            size="xs"
            onClick={() => {
              void grantsQuery.refetch()
            }}
          >
            {m.common_retry()}
          </Button>
        }
      />
    )
  }

  return (
    <TargetScope prefix="bot.access">
      <SettingsSection
        title={formVisible ? m.bots_access_members_add() : undefined}
        target="workspace-members"
        copyLinkLabel={m.v15_workspace_copyLink()}
        copiedLabel={m.v15_workspace_copied()}
      >
        {!formVisible && (
          <SettingsRow
            label={m.bots_access_members_add()}
            leading={<Plus size={16} strokeWidth={1.65} className="mx-1.5" aria-hidden="true" />}
            onClick={openAddForm}
          />
        )}
        {formVisible && (
          <>
            <SettingsRow first stack="sm" label={m.bots_access_userAccess_subjectQuestion()}>
              <SegmentedControl label={m.bots_access_userAccess_subjectQuestion()}>
                <SegmentedItem
                  active={formSubjectType === 'user'}
                  onClick={() => setFormSubjectType('user')}
                >
                  {m.bots_access_userAccess_specificMember()}
                </SegmentedItem>
                <SegmentedItem
                  active={formSubjectType === 'everyone'}
                  disabled={everyoneExists}
                  onClick={() => setFormSubjectType('everyone')}
                >
                  {m.bots_access_userAccess_everyone()}
                </SegmentedItem>
              </SegmentedControl>
            </SettingsRow>

            {formSubjectType === 'user' && (
              <SettingsRow label={m.bots_access_userAccess_memberQuestion()} stack="sm">
                <SearchableSelect
                  variant="quiet"
                  aria-label={m.bots_access_userAccess_memberQuestion()}
                  popoverWidth="w-[min(320px,calc(100vw-32px))]"
                  options={candidateOptions}
                  value={formUserId}
                  onValueChange={setFormUserId}
                  placeholder={
                    candidatesQuery.isLoading
                      ? m.common_loading()
                      : m.bots_access_userAccess_selectMember()
                  }
                  searchPlaceholder={m.bots_access_userAccess_searchMember()}
                  emptyText={
                    <span>
                      {m.bots_access_userAccess_noMemberCandidates()}{' '}
                      <TargetLink targetKey="settings.people.invite">
                        {m.people_inviteMember()}
                      </TargetLink>
                    </span>
                  }
                  showGroupHeaders={false}
                />
              </SettingsRow>
            )}

            <SettingsRow stack="always">
              <PermissionFields
                value={formPermissions}
                disabled={grantMutation.isPending}
                onChange={handleFormPermissionChange}
              />
              <div className="flex items-center justify-end gap-2 pt-0.5">
                <Button variant="ghost" size="xs" onClick={closeForm}>
                  {m.common_cancel()}
                </Button>
                <Button
                  variant="primary"
                  size="xs"
                  disabled={!canSubmit}
                  loading={grantMutation.isPending}
                  onClick={() => {
                    void handleCreateGrant()
                  }}
                >
                  {m.common_save()}
                </Button>
              </div>
            </SettingsRow>
          </>
        )}

        {grantsQuery.isLoading ? (
          <InlineLoadingRow size="md" surface="card-row">
            {m.common_loading()}
          </InlineLoadingRow>
        ) : grants.length === 0 ? (
          <SettingsRow label={m.bots_access_userAccess_empty()} />
        ) : (
          grants.map((grant, index) => {
            const grantKey =
              grant.id || `${grant.subject_type ?? 'user'}-${grant.user_id ?? 'everyone'}-${index}`
            const isEveryone = grant.subject_type === 'everyone'
            const identity = resolveUserGrantIdentity(
              grant,
              teamMembersById,
              m.bots_access_userAccess_ownerFallback(),
            )
            const label = isEveryone ? m.bots_access_userAccess_everyone() : identity.label
            const subline = isEveryone
              ? ''
              : identity.username
                ? `@${identity.username}`
                : identity.email
            const avatar = (
              <Avatar
                size="xs"
                className="size-7"
                src={isEveryone ? undefined : identity.avatarUrl}
                alt=""
                fallback={
                  isEveryone ? (
                    <Globe size={14} strokeWidth={1.7} aria-hidden="true" />
                  ) : (
                    identity.initials
                  )
                }
              />
            )
            const name = (
              <span className="flex items-baseline gap-2">
                <span className="truncate">{label}</span>
                {subline && subline !== label && (
                  <span className="max-w-1/2 truncate text-[13px] text-ink-2">{subline}</span>
                )}
              </span>
            )

            if (grant.is_owner) {
              return (
                <SettingsRow key={grantKey} leading={avatar} label={name}>
                  <span className="text-[13px] text-ink-2">{m.bots_access_userAccess_ownerBadge()}</span>
                </SettingsRow>
              )
            }

            const isBusy = Boolean(grant.id && busyGrantIds.has(grant.id))
            const effectivePermissions =
              (grant.id ? localPermissionOverrides.get(grant.id) : undefined) ??
              expandBotPermissions(grant.permissions)

            return (
              <ExpandableSettingsRow
                key={grantKey}
                leading={avatar}
                label={name}
                open={expandedGrantId === grantKey}
                onOpenChange={(open) => setExpandedGrantId(open ? grantKey : null)}
                trailing={
                  <span className="text-[13px] text-ink-2 @max-[420px]/settings-card:sr-only">
                    {m.bots_access_userAccess_permissionsQuestion()}
                  </span>
                }
                contentClassName="flex items-start gap-3 pb-3.5 max-md:px-4 @[420px]/settings-card:pl-[54px]"
              >
                <PermissionFields
                  value={effectivePermissions}
                  disabled={isBusy || !grant.id}
                  onChange={(permission, checked) => {
                    void handleTogglePermission(grant, permission, checked)
                  }}
                />
                <ConfirmPopover
                  title={m.bots_access_userAccess_removeConfirm()}
                  destructive
                  confirmLabel={m.common_remove()}
                  cancelLabel={m.common_cancel()}
                  disabled={isBusy || !grant.id}
                  onConfirm={() => handleDeleteGrant(grant)}
                  trigger={
                    <IconButton
                      label={m.common_remove()}
                      size="xs"
                      quiet
                      tip={false}
                      disabled={isBusy || !grant.id}
                    >
                      <Trash2 size={13.5} strokeWidth={1.7} aria-hidden="true" />
                    </IconButton>
                  }
                />
              </ExpandableSettingsRow>
            )
          })
        )}
      </SettingsSection>
    </TargetScope>
  )
}
