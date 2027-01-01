import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { SettingsRow, SettingsSection, TargetScope, useTargetAvailability } from '@memohai/ui'
import {
  botKeys,
  currentWorkspaceSessionKey,
  useBotQuery,
  useBotSettingsQuery,
  useCurrentTeamId,
  useDeleteBotMutation,
  useUpdateBotMutation,
  useWorkspaceSessionKey,
} from '@/data'
import { useMessages } from '@/infra/i18n'
import { toastApiError } from '@/shared/feedback/toast-error'
import { useTargetOrchestrator } from '@/shared/targets'
import { TimezoneSelect } from '@/shared/timezone-select'
import { BotAddressField } from './advanced/BotAddressField'
import { CompactionLogsSection } from './advanced/CompactionLogsSection'
import { DesktopDisplaySection } from './advanced/DesktopDisplaySection'
import { ToolApprovalSection } from './advanced/ToolApprovalSection'
import { BotDangerZone } from './general/BotDangerZone'
import { BotInstructionsSection } from './general/BotInstructionsSection'
import type { BotWorkspaceBackend } from './types'

export interface AdvancedSettingsPanelProps {
  readonly botId: string
  readonly teamId?: string
  readonly workspaceBackend?: BotWorkspaceBackend
  readonly onBotDeleted?: (botId: string) => void
}

export function AdvancedSettingsPanel({
  botId,
  teamId,
  workspaceBackend = 'container',
  onBotDeleted,
}: AdvancedSettingsPanelProps) {
  const m = useMessages()
  const queryClient = useQueryClient()
  const { teamId: activeTeamId } = useCurrentTeamId()
  const resolvedTeamId = teamId ?? activeTeamId

  const botQuery = useBotQuery(botId, { teamId })
  const settingsQuery = useBotSettingsQuery(botId, undefined, { teamId })
  const updateBot = useUpdateBotMutation()
  const deleteBot = useDeleteBotMutation()
  const scope = useWorkspaceSessionKey()

  const bot = botQuery.data
  const settings = settingsQuery.data
  const serverName = bot?.name ?? ''
  const serverTimezone = bot?.timezone ?? ''

  const scopeKey = `${resolvedTeamId}:${botId}`

  // The target clears once navigation settles. Keep the file editor mounted for this visit.
  const promptTargeted = useTargetOrchestrator()?.activeTarget === 'bot.advanced.prompt'
  const [promptScope, setPromptScope] = useState<string | null>(null)
  if (promptTargeted && promptScope !== scopeKey) setPromptScope(scopeKey)
  useTargetAvailability('bot.advanced.desktop', workspaceBackend !== 'remote')

  const inheritedTimezoneLabel = (() => {
    const tz = settings?.inherited_timezone?.trim()
    if (!tz) return m.bots_timezoneInherited()
    return settings?.inherited_timezone_source === 'owner'
      ? m.bots_timezoneFollowOwner({ timezone: tz })
      : m.bots_timezoneFollowSystem({ timezone: tz })
  })()

  async function handleTimezoneChange(nextTimezone: string) {
    if (nextTimezone === serverTimezone) return
    try {
      await updateBot.mutateAsync({
        botId,
        teamId,
        body: {
          timezone: nextTimezone,
        },
      })
      void queryClient.invalidateQueries({
        queryKey: botKeys.settings(resolvedTeamId, botId),
      })
    } catch (error) {
      toastApiError(error, m.common_saveFailed())
    }
  }

  async function handleDeleteBot() {
    try {
      await deleteBot.mutateAsync({ botId, teamId: resolvedTeamId, expectedName: serverName, scope })
      if (scope !== currentWorkspaceSessionKey()) return false
      toast.success(m.bots_deleteRequested())
      onBotDeleted?.(botId)
      return true
    } catch (error) {
      if (scope === currentWorkspaceSessionKey()) toastApiError(error, m.bots_lifecycle_deleteFailed())
      return false
    }
  }

  return (
    <div className="space-y-3.5 md:space-y-7">
      <TargetScope prefix="bot.advanced">
        <SettingsSection
          title={m.bots_steps_basicInfo()}
          target="profile"
          copyLinkLabel={m.v15_workspace_copyLink()}
          copiedLabel={m.v15_workspace_copied()}
        >
          <SettingsRow first>
            <span className="shrink-0">{m.bots_timezone()}</span>
            <TimezoneSelect
              value={serverTimezone}
              allowEmpty
              aria-label={m.bots_timezone()}
              emptyLabel={inheritedTimezoneLabel}
              placeholder={m.bots_timezonePlaceholder()}
              variant="quiet"
              disabled={botQuery.isLoading || updateBot.isPending}
              onValueChange={(nextTimezone) => {
                void handleTimezoneChange(nextTimezone)
              }}
            />
          </SettingsRow>
          <SettingsRow target="address">
            <BotAddressField key={scopeKey} botId={botId} teamId={teamId} serverName={serverName} />
          </SettingsRow>
        </SettingsSection>

        {promptScope === scopeKey && (
          <BotInstructionsSection target="prompt" botId={botId} teamId={teamId} />
        )}
      </TargetScope>

      <ToolApprovalSection botId={botId} teamId={teamId} />
      <CompactionLogsSection botId={botId} teamId={teamId} />
      {workspaceBackend !== 'remote' && <DesktopDisplaySection botId={botId} teamId={teamId} />}

      <BotDangerZone
        key={JSON.stringify([scope, botId, serverName])}
        botName={serverName}
        botId={botId}
        teamId={resolvedTeamId}
        deleteLoading={deleteBot.isPending}
        onDelete={handleDeleteBot}
      />
    </div>
  )
}
