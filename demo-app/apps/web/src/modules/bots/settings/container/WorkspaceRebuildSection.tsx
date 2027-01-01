import { useEffect, useRef, useState } from 'react'
import {
  Button,
  ConfirmPopover,
  NumberField,
  RowLabel,
  Select,
  SettingsRow,
  SettingsSection,
  TargetScope,
  useTargetAvailability,
} from '@memohai/ui'
import {
  WORKSPACE_REBUILD_POLL_INTERVAL_MS,
  createWorkspaceRebuildController,
  resolveApiErrorMessage,
  useContainerRebuildActionMutation,
  useContainerRebuildOptionsQuery,
  useContainerRebuildQuery,
  useStartContainerRebuildMutation,
} from '@/data'
import { useMessages, type Messages } from '@/infra/i18n'
import { ErrorCorrelation } from '@/shared/errors'

export interface WorkspaceRebuildSectionProps {
  readonly botId: string
  readonly teamId?: string
  readonly onActivated?: () => void
}

const TERMINAL_REBUILD_STATES = new Set(['SUCCEEDED', 'CANCELLED', 'FAILED'])

function rebuildStateLabel(state: string | null | undefined, m: Messages): string {
  switch (state) {
    case 'PREPARING':
      return m.workspaceRebuild_states_PREPARING()
    case 'READY':
      return m.workspaceRebuild_states_READY()
    case 'ACTIVATING':
      return m.workspaceRebuild_states_ACTIVATING()
    case 'CANCELLING':
      return m.workspaceRebuild_states_CANCELLING()
    case 'RECOVERY_REQUIRED':
      return m.workspaceRebuild_states_RECOVERY_REQUIRED()
    case 'SUCCEEDED':
      return m.workspaceRebuild_states_SUCCEEDED()
    case 'CANCELLED':
      return m.workspaceRebuild_states_CANCELLED()
    case 'FAILED':
      return m.workspaceRebuild_states_FAILED()
    default:
      return m.workspaceRebuild_states_NONE()
  }
}

function rebuildErrorLabel(code: string | null | undefined, m: Messages): string {
  if (!code) return ''
  switch (code) {
    case 'activation_interrupted':
      return m.workspaceRebuild_errors_activation_interrupted()
    case 'activation_timeout':
      return m.workspaceRebuild_errors_activation_timeout()
    case 'source_pause_failed':
      return m.workspaceRebuild_errors_source_pause_failed()
    case 'source_recovery_failed':
      return m.workspaceRebuild_errors_source_recovery_failed()
    case 'target_cleanup_pending':
      return m.workspaceRebuild_errors_target_cleanup_pending()
    case 'target_prepare_failed':
      return m.workspaceRebuild_errors_target_prepare_failed()
    default:
      return m.workspaceRebuild_failed()
  }
}

export function WorkspaceRebuildSection({
  botId,
  teamId,
  onActivated,
}: WorkspaceRebuildSectionProps) {
  const m = useMessages()
  const controllerRef = useRef(createWorkspaceRebuildController(botId))
  const [selectedClass, setSelectedClass] = useState('')
  const [diskGiB, setDiskGiB] = useState(20)
  const [actionError, setActionError] = useState<unknown>(undefined)
  const [retryAction, setRetryAction] = useState<'start' | 'activate' | 'cancel' | 'cleanup' | undefined>(
    undefined,
  )

  useEffect(() => {
    controllerRef.current.switchBot(botId)
  }, [botId])

  const rebuildQuery = useContainerRebuildQuery(botId, { teamId })
  const state = rebuildQuery.data
  const pending = Boolean(state?.rebuild_id && !TERMINAL_REBUILD_STATES.has(state.state ?? ''))
  const shouldPoll = Boolean(pending || state?.source_retained || rebuildQuery.isError)
  const refetchRebuild = rebuildQuery.refetch

  useEffect(() => {
    if (!shouldPoll) return
    const id = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return
      void refetchRebuild()
    }, WORKSPACE_REBUILD_POLL_INTERVAL_MS)
    return () => clearInterval(id)
  }, [shouldPoll, refetchRebuild])

  const optionsQuery = useContainerRebuildOptionsQuery(botId, {
    enabled: !pending,
    teamId,
  })
  const startMutation = useStartContainerRebuildMutation()
  const actionMutation = useContainerRebuildActionMutation()

  const options = optionsQuery.data
  const target = options?.targets?.[0]
  const classes = (target?.classes ?? []).flatMap((item) =>
    item.code ? [{ code: item.code, name: item.name || item.code }] : [],
  )
  const effectiveClass =
    selectedClass && classes.some((item) => item.code === selectedClass)
      ? selectedClass
      : (classes[0]?.code ?? '')

  const busy = startMutation.isPending || actionMutation.isPending
  const canStart = Boolean(
    options?.available
    && !pending
    && target?.provider_id
    && effectiveClass
    && Number.isSafeInteger(diskGiB)
    && diskGiB >= 1
    && diskGiB <= 100
    && !busy,
  )

  const hasSectionContent = Boolean(
    options?.available || state?.rebuild_id || rebuildQuery.isError,
  )
  useTargetAvailability('bot.container.rebuild',
    rebuildQuery.isLoading || optionsQuery.isLoading ? undefined : hasSectionContent)
  if (!hasSectionContent) return null

  const problem = rebuildErrorLabel(state?.error_code, m)
  const displayError = actionError ?? (rebuildQuery.isError ? rebuildQuery.error : undefined)
  const failureDetail = displayError
    ? resolveApiErrorMessage(displayError, m.workspaceRebuild_retryHelp())
    : ''

  async function handleStart() {
    if (!canStart || !target?.provider_id) return
    setActionError(undefined)
    const requestId = controllerRef.current.getRequestId()
    try {
      await startMutation.mutateAsync({
        botId,
        teamId,
        body: {
          request_id: requestId,
          target_provider_id: target.provider_id,
          class_code: effectiveClass,
          volume_capacity_bytes: diskGiB * 1024 ** 3,
        },
      })
      controllerRef.current.clearRequestId()
      setRetryAction(undefined)
      await rebuildQuery.refetch()
    } catch (error) {
      setActionError(error)
      setRetryAction('start')
    }
  }

  async function handleAction(action: 'activate' | 'cancel' | 'cleanup') {
    if (busy || !state?.rebuild_id) return
    setActionError(undefined)
    try {
      await actionMutation.mutateAsync({
        botId,
        teamId,
        body: {
          rebuild_id: state.rebuild_id,
          action,
        },
      })
      setRetryAction(undefined)
      await rebuildQuery.refetch()
      if (action === 'activate') {
        onActivated?.()
      }
    } catch (error) {
      setActionError(error)
      setRetryAction(action)
    }
  }

  async function handleRetry() {
    if (retryAction && retryAction !== 'start') {
      await handleAction(retryAction)
      return
    }
    if (retryAction === 'start' && !pending) {
      await handleStart()
      return
    }
    await Promise.all([rebuildQuery.refetch(), optionsQuery.refetch()])
  }

  const showConfigRows = Boolean(
    options?.available && !pending && state?.state !== 'SUCCEEDED',
  )

  const footer = (
    <>
      {state?.source_retained && (
        <ConfirmPopover
          key={`cleanup:${botId}:${state?.rebuild_id}`}
          title={m.workspaceRebuild_cleanupTitle()}
          description={m.workspaceRebuild_cleanupMessage()}
          confirmLabel={m.workspaceRebuild_cleanup()}
          cancelLabel={m.common_cancel()}
          destructive
          loading={busy}
          onConfirm={() => handleAction('cleanup')}
          trigger={
            <Button type="button" variant="secondary" size="sm" disabled={busy}>
              {m.workspaceRebuild_cleanup()}
            </Button>
          }
        />
      )}

      {pending && (
        <ConfirmPopover
          key={`cancel:${botId}:${state?.rebuild_id}`}
          title={m.workspaceRebuild_cancelTitle()}
          description={m.workspaceRebuild_cancelMessage()}
          confirmLabel={m.workspaceRebuild_cancel()}
          cancelLabel={m.common_close()}
          loading={busy}
          onConfirm={() => handleAction('cancel')}
          trigger={
            <Button type="button" variant="secondary" size="sm" disabled={busy}>
              {m.workspaceRebuild_cancel()}
            </Button>
          }
        />
      )}

      {state?.state === 'READY' ? (
        <ConfirmPopover
          key={`activate:${botId}:${state.rebuild_id}`}
          title={m.workspaceRebuild_activateTitle()}
          description={m.workspaceRebuild_activateMessage()}
          confirmLabel={m.workspaceRebuild_activate()}
          cancelLabel={m.common_cancel()}
          loading={busy}
          onConfirm={() => handleAction('activate')}
          trigger={
            <Button type="button" variant="primary" size="sm" disabled={busy}>
              {m.workspaceRebuild_activate()}
            </Button>
          }
        />
      ) : showConfigRows ? (
        <ConfirmPopover
          key={`start:${botId}:${target?.provider_id}:${effectiveClass}:${diskGiB}`}
          title={m.workspaceRebuild_startTitle()}
          description={m.workspaceRebuild_startMessage()}
          confirmLabel={m.workspaceRebuild_start()}
          cancelLabel={m.common_cancel()}
          loading={busy}
          onConfirm={handleStart}
          trigger={
            <Button type="button" variant="primary" size="sm" disabled={!canStart}>
              {m.workspaceRebuild_start()}
            </Button>
          }
        />
      ) : null}
    </>
  )

  return (
    <TargetScope prefix="bot.container">
      <SettingsSection
        title={m.workspaceRebuild_title()}
        target="rebuild"
        copyLinkLabel={m.v15_workspace_copyLink()}
        copiedLabel={m.v15_workspace_copied()}
        footer={footer}
      >
      <SettingsRow
        first
        label={m.workspaceRebuild_preserve()}
        description={m.workspaceRebuild_scope()}
        stack="sm"
      />

      {showConfigRows && (
        <>
          <SettingsRow label={m.workspaceRebuild_configuration()} stack="sm">
            <Select
              label={m.workspaceRebuild_configuration()}
              variant="field"
              size="sm"
              className="w-full @[420px]/settings-card:w-48"
              value={effectiveClass}
              disabled={busy || classes.length === 0}
              options={classes.map((item) => ({ value: item.code, label: item.name }))}
              onValueChange={setSelectedClass}
            />
          </SettingsRow>

          <SettingsRow
            label={m.workspaceRebuild_disk()}
            description={m.workspaceRebuild_quota()}
            stack="sm"
          >
            <div className="w-full @[420px]/settings-card:w-32">
              <NumberField
                value={diskGiB}
                min={1}
                max={100}
                step={1}
                suffix="GiB"
                size="sm"
                disabled={busy}
                aria-label={m.workspaceRebuild_disk()}
                onValueChange={(next) => {
                  if (typeof next === 'number' && Number.isFinite(next)) {
                    setDiskGiB(Math.round(next))
                  }
                }}
              />
            </div>
          </SettingsRow>
        </>
      )}

      {state?.rebuild_id && (
        <SettingsRow
          label={rebuildStateLabel(state.state, m)}
          description={problem || undefined}
          stack="sm"
        />
      )}

      {state?.source_retained && (
        <SettingsRow
          label={m.workspaceRebuild_retained()}
          description={m.workspaceRebuild_retainedDetails()}
        />
      )}

      {displayError !== undefined && (
        <SettingsRow stack="sm">
          <div className="min-w-0 flex-1">
            <RowLabel text={m.workspaceRebuild_failed()} sub={failureDetail} />
            <ErrorCorrelation error={displayError} compact />
          </div>
          <Button
            type="button"
            variant="secondary"
            size="xs"
            className="w-full @[420px]/settings-card:w-auto"
            disabled={busy}
            onClick={() => {
              void handleRetry()
            }}
          >
            {m.common_retry()}
          </Button>
        </SettingsRow>
      )}
    </SettingsSection>
    </TargetScope>
  )
}
