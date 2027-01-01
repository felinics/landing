import type { TeamMember } from '@/data'
import { getMessages, type Messages } from '@/infra/i18n'
import { BOT_PERMISSION_ORDER, type BotPermission } from '../types'

export interface UserGrantIdentityInput {
  readonly user_id?: string
  readonly user_username?: string
  readonly user_display_name?: string
  readonly user_avatar_url?: string
  readonly is_owner?: boolean
}

export interface UserGrantIdentity {
  readonly label: string
  readonly username: string
  readonly email: string
  readonly avatarUrl: string
  readonly initials: string
}

function firstNonBlank(...values: ReadonlyArray<string | undefined>): string {
  for (const value of values) {
    const normalized = value?.trim()
    if (normalized) return normalized
  }
  return ''
}

export function indexTeamMembers(
  members: readonly TeamMember[],
): ReadonlyMap<string, TeamMember> {
  return new Map(
    members.filter((member) => Boolean(member.user_id)).map((member) => [member.user_id, member]),
  )
}

export function resolveUserGrantIdentity(
  grant: UserGrantIdentityInput,
  membersById: ReadonlyMap<string, TeamMember>,
  ownerFallback: string,
): UserGrantIdentity {
  const member = grant.user_id ? membersById.get(grant.user_id) : undefined
  const label = firstNonBlank(
    member?.display_name,
    member?.username,
    member?.email,
    grant.user_display_name,
    grant.user_username,
    grant.is_owner ? ownerFallback : '',
    grant.user_id,
  )

  return {
    label,
    username: firstNonBlank(member?.username, grant.user_username),
    email: firstNonBlank(member?.email),
    avatarUrl: firstNonBlank(member?.avatar_url, grant.user_avatar_url),
    initials: label.charAt(0).toUpperCase() || '?',
  }
}

export function normalizePermissionSelection(
  selected: ReadonlySet<BotPermission>,
): BotPermission[] {
  const next = new Set<BotPermission>(selected)
  if (next.has('manage')) {
    for (const permission of BOT_PERMISSION_ORDER) {
      next.add(permission)
    }
  }
  if (next.has('workspace_write')) {
    next.add('workspace_read')
  }
  return BOT_PERMISSION_ORDER.filter((permission) => next.has(permission))
}

export function applyPermissionToggle(
  current: ReadonlySet<BotPermission>,
  permission: BotPermission,
  checked: boolean,
): BotPermission[] {
  const next = new Set<BotPermission>(current)
  if (permission !== 'manage' && !checked && next.has('manage')) {
    next.delete('manage')
  }
  if (checked) {
    next.add(permission)
  } else {
    next.delete(permission)
  }
  if (permission === 'manage' && checked) {
    for (const item of BOT_PERMISSION_ORDER) {
      next.add(item)
    }
  }
  if (permission === 'workspace_write' && checked) {
    next.add('workspace_read')
  }
  if (permission === 'workspace_read' && !checked) {
    next.delete('workspace_write')
  }
  return normalizePermissionSelection(next)
}

export function getBotPermissionLabel(
  permission: BotPermission,
  m: Messages = getMessages(),
): string {
  switch (permission) {
    case 'chat':
      return m.bots_access_userAccess_permissionChat()
    case 'workspace_read':
      return m.bots_access_userAccess_permissionWorkspaceRead()
    case 'workspace_write':
      return m.bots_access_userAccess_permissionWorkspaceWrite()
    case 'workspace_exec':
      return m.bots_access_userAccess_permissionWorkspaceExec()
    case 'manage':
      return m.bots_access_userAccess_permissionManage()
  }
}
