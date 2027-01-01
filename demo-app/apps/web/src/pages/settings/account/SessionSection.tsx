import { useRouter } from '@tanstack/react-router'
import {
  ConfirmDialog,
  Badge,
  Button,
  ConfirmPopover,
  InlineCopyText,
  InlineLoadingRow,
  SectionAction,
  SettingsRow,
  SettingsSection,
  TargetScope,
} from '@memohai/ui'
import { Trash2 } from 'lucide-react'
import { useContext, useState } from 'react'
import { toast } from 'sonner'
import {
  useRevokeAllUserDeviceSessionsMutation,
  useRevokeUserDeviceSessionMutation,
  useUserDeviceSessionsQuery,
} from '@/data'
import { activeEdition } from '@/editions'
import { FileEditGuard } from '@/embeds/file-preview/file-edit'
import { useLocale, useMessages } from '@/infra/i18n'
import { useConfirmedLogout, useExitDescription } from '@/shared/routing/use-confirmed-logout'
import { ErrorCorrelation } from '@/shared/errors'
import { toastApiError } from '@/shared/feedback/toast-error'
import { formatRelativeTime, formatUserAgent } from '@/shared/format'

export interface SessionSectionProps {
  readonly userId: string
  readonly supportsDeviceSessions: boolean
}

export function useAccountLogout() {
  const router = useRouter()

  const { hasChanges } = useContext(FileEditGuard)
  const logoutMutation = useConfirmedLogout()

  async function handleLogout() {
    if (!await logoutMutation.confirm()) return
    router.history.replace(activeEdition.authProvider.loginPath || '/login')
  }

  const description = useExitDescription({ unsavedFiles: hasChanges(), isLogout: true })
  return { handleLogout, description, isPending: logoutMutation.isPending }
}

export function SessionSection({ userId, supportsDeviceSessions }: SessionSectionProps) {
  const m = useMessages()
  const { locale } = useLocale()
  const { handleLogout, description, isPending } = useAccountLogout()
  const sessionsQuery = useUserDeviceSessionsQuery({ enabled: supportsDeviceSessions })
  const revokeSessionMutation = useRevokeUserDeviceSessionMutation()
  const revokeAllSessionsMutation = useRevokeAllUserDeviceSessionsMutation()

  const [revokeAllOpen, setRevokeAllOpen] = useState(false)

  const sessions = sessionsQuery.data?.sessions ?? []
  const currentSessionId = sessionsQuery.data?.current_session_id ?? ''
  const hasOtherSessions = sessions.some((session) => session.id !== currentSessionId)

  async function handleRevokeSession(sessionId: string) {
    try {
      await revokeSessionMutation.mutateAsync(sessionId)
      toast.success(m.common_toast_success())
    } catch (error) {
      toastApiError(error, m.common_requestFailed())
    }
  }

  async function handleRevokeAllOtherSessions() {
    try {
      await revokeAllSessionsMutation.mutateAsync({ excludeCurrentSession: true })
      setRevokeAllOpen(false)
      toast.success(m.common_toast_success())
    } catch (error) {
      toastApiError(error, m.common_requestFailed())
    }
  }

  return (
    <TargetScope prefix="settings.account">
      <div className="space-y-6">
        <SettingsSection title={m.settings_sessionSection()} target="session">
        {userId && (
          <SettingsRow label={m.settings_userID()} className="max-md:gap-3">
            <InlineCopyText
              value={userId}
              copyLabel={m.common_copy()}
              copiedLabel={m.common_copied()}
              onCopyResult={(ok) => {
                if (ok) toast.success(m.common_copied())
              }}
              className="max-w-[16rem] text-[12.5px] max-md:max-w-[12rem]"
            >
              {userId}
            </InlineCopyText>
          </SettingsRow>
        )}

        <SettingsRow target="logout" label={m.auth_logout()}>
          <ConfirmPopover
            title={m.auth_logout()}
            description={description}
            cancelLabel={m.common_cancel()}
            confirmLabel={m.auth_logout()}
            destructive
            onConfirm={handleLogout}
            trigger={
              <Button type="button" variant="secondary" size="sm" disabled={isPending}>
                {m.auth_logout()}
              </Button>
            }
          />
        </SettingsRow>
      </SettingsSection>

      {supportsDeviceSessions && (
        <SettingsSection
          title={m.settings_activeDevices()}
          target="active-devices"
          action={
            hasOtherSessions ? (
              <SectionAction onClick={() => setRevokeAllOpen(true)}>
                <Trash2 size={12} strokeWidth={1.65} aria-hidden="true" />
                <span>{m.provider_oauth_revoke()}</span>
              </SectionAction>
            ) : undefined
          }
        >
          {sessionsQuery.isPending ? (
            <InlineLoadingRow surface="card-row">{m.common_loading()}</InlineLoadingRow>
          ) : sessionsQuery.isError ? (
            <SettingsRow label={m.common_loadFailed()} align="start">
              <div className="flex flex-col items-end gap-1.5">
                <Button
                  type="button"
                  variant="secondary"
                  size="xs"
                  onClick={() => void sessionsQuery.refetch()}
                >
                  {m.common_retry()}
                </Button>
                <ErrorCorrelation error={sessionsQuery.error} compact />
              </div>
            </SettingsRow>
          ) : sessions.length === 0 ? (
            <SettingsRow label={m.common_noData()} />
          ) : (
            sessions.map((session) => {
              const isCurrent = session.id === currentSessionId
              const title =
                session.device_name?.trim()
                || formatUserAgent(session.user_agent, session.id, m)
              const subtitleParts: string[] = []
              if (session.ip_address) subtitleParts.push(session.ip_address)
              if (session.last_active_at) {
                subtitleParts.push(formatRelativeTime(session.last_active_at, { locale }))
              }

              return (
                <SettingsRow
                  key={session.id}
                  label={title}
                  description={subtitleParts.join(', ') || undefined}
                  className="max-md:flex-wrap max-md:gap-2.5"
                >
                  {isCurrent ? (
                    <Badge variant="accent" size="xs">
                      {m.billing_plans_current()}
                    </Badge>
                  ) : (
                    <ConfirmPopover
                      title={m.provider_oauth_revoke()}
                      description={title}
                      cancelLabel={m.common_cancel()}
                      confirmLabel={m.provider_oauth_revoke()}
                      destructive
                      onConfirm={() => handleRevokeSession(session.id)}
                      trigger={
                        <Button
                          type="button"
                          variant="ghost"
                          size="xs"
                          disabled={revokeSessionMutation.isPending}
                        >
                          {m.provider_oauth_revoke()}
                        </Button>
                      }
                    />
                  )}
                </SettingsRow>
              )
            })
          )}
        </SettingsSection>
      )}

      {supportsDeviceSessions && (
        <ConfirmDialog
          open={revokeAllOpen}
          onOpenChange={setRevokeAllOpen}
          title={m.settings_revokeOtherDevicesTitle()}
          description={m.settings_revokeOtherDevicesDescription()}
          cancelLabel={m.common_cancel()}
          confirmLabel={m.provider_oauth_revoke()}
          size="sm"
          disabled={revokeAllSessionsMutation.isPending}
          onConfirm={() => void handleRevokeAllOtherSessions()}
        />
      )}
      </div>
    </TargetScope>
  )
}
