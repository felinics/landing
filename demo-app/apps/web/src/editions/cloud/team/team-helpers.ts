import { getPublicOrigin, normalizeTeamRole, type TeamMember } from '@/data'
import { getMessages, type Messages } from '@/infra/i18n'

export const TEAM_NAME_MAX_LENGTH = 100
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function teamRoleLabel(role?: string, m: Messages = getMessages()): string {
  switch (normalizeTeamRole(role)) {
    case 'TEAM_ROLE_OWNER':
      return m.people_roles_owner()
    case 'TEAM_ROLE_ADMIN':
      return m.people_roles_admin()
    case 'TEAM_ROLE_MEMBER':
      return m.people_roles_member()
    default:
      return m.people_roles_unknown()
  }
}

export function memberDisplayName(member: TeamMember): string {
  return member.display_name || member.username || member.email || member.user_id
}

export function memberSubtitle(member: TeamMember): string {
  const username = member.username ? `@${member.username}` : ''
  return [username, member.email].filter(Boolean).join(', ') || member.user_id
}

export function memberInitials(member: TeamMember): string {
  return memberDisplayName(member).slice(0, 2).toUpperCase() || 'U'
}

export function isPendingInvitation(status: string): boolean {
  const value = (status || '').trim().toUpperCase()
  return value === 'PENDING' || value === 'INVITATION_STATUS_PENDING'
}

export function inviteUrlFromToken(token?: string): string {
  const value = token?.trim()
  if (!value) return ''
  const origin = getPublicOrigin()
  if (!origin) return ''
  return `${origin}/invite/accept?token=${encodeURIComponent(value)}`
}
