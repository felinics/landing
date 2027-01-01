import { useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import {
  BorderlessFields,
  Button,
  CalloutBanner,
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  InlineLoadingRow,
  Input,
} from '@memohai/ui'
import {
  UserFacingError,
  containerKeys,
  resolveApiErrorMessage,
  useContainerMetricsQuery,
  useContainerQuery,
  useCurrentTeamId,
  useUpdateContainerMetricsMutation,
} from '@/data'
import { type Messages, useMessages } from '@/infra/i18n'
import { toastApiError } from '@/shared/feedback/toast-error'
import { TargetLink } from '@/shared/targets'
import { resolveContainerLiveState } from '../../shared/container-state'
import { CloudSandboxPicker, useCloudSandboxConfig } from './CloudSandboxPicker'
import { BYTES_PER_GIB } from './container-helpers'

export interface ContainerResourceLimitsLike {
  readonly desired?: {
    readonly cpu_millicores?: number
    readonly memory_bytes?: number
    readonly storage_bytes?: number
  }
  readonly capabilities?: {
    readonly storage?: {
      readonly hard_limit_supported?: boolean
    }
  }
  readonly requires_recreate?: boolean
}

export interface WorkspaceResourceDialogProps {
  readonly open: boolean
  readonly onOpenChange: (open: boolean) => void
  readonly botId: string
  readonly teamId?: string
  readonly limits: ContainerResourceLimitsLike | null
  readonly disabled?: boolean
  readonly onSaved?: (result: { requiresRecreate: boolean }) => void
}

function trimTrailingZeros(value: string): string {
  return value.replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '')
}

function limitInputFromMillicores(value?: number): string {
  if (!value || value <= 0) return ''
  return trimTrailingZeros((value / 1000).toFixed(3))
}

function limitInputFromBytes(value?: number): string {
  if (!value || value <= 0) return ''
  return trimTrailingZeros((value / BYTES_PER_GIB).toFixed(2))
}

function parseLimitInput(value: string, fieldLabel: string, m: Messages): number {
  const trimmed = value.trim()
  if (!trimmed) return 0
  const parsed = Number(trimmed)
  if (!Number.isFinite(parsed) || parsed < 0) {
    throw new UserFacingError(m.bots_container_resourceLimits_invalidNumber({ field: fieldLabel }))
  }
  return parsed
}

function parseDraftNumberOrDirty(value: string): number | null {
  const trimmed = value.trim()
  if (!trimmed) return 0
  const parsed = Number(trimmed)
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null
}

interface WorkspaceResourceDialogBodyProps {
  readonly botId: string
  readonly teamId?: string
  readonly limits: ContainerResourceLimitsLike | null
  readonly disabled: boolean
  readonly onBusyChange: (busy: boolean) => void
  readonly onClose: () => void
  readonly onSaved?: (result: { requiresRecreate: boolean }) => void
}

function WorkspaceResourceDialogBody({
  botId,
  teamId,
  limits,
  disabled,
  onBusyChange,
  onClose,
  onSaved,
}: WorkspaceResourceDialogBodyProps) {
  const m = useMessages()
  const queryClient = useQueryClient()
  const { teamId: activeTeamId } = useCurrentTeamId()
  const resolvedTeamId = teamId ?? activeTeamId

  const desired = limits?.desired
  const sandbox = useCloudSandboxConfig({
    mode: 'resize',
    teamId,
    desired,
  })
  const containerQuery = useContainerQuery(botId, {
    teamId,
    enabled: Boolean(botId),
  })
  const metricsQuery = useContainerMetricsQuery(botId, {
    teamId,
    enabled: Boolean(botId),
  })
  const updateMetrics = useUpdateContainerMetricsMutation()

  const [cpuLimitCores, setCpuLimitCores] = useState(() =>
    limitInputFromMillicores(desired?.cpu_millicores),
  )
  const [memoryLimitGiB, setMemoryLimitGiB] = useState(() =>
    limitInputFromBytes(desired?.memory_bytes),
  )
  const [storageLimitGiB, setStorageLimitGiB] = useState(() =>
    limitInputFromBytes(desired?.storage_bytes),
  )

  const storageHardLimitSupported =
    limits?.capabilities?.storage?.hard_limit_supported === true

  const liveState = resolveContainerLiveState(
    containerQuery.data,
    metricsQuery.data?.status?.task_running,
  )
  const willRestart = sandbox.isCloudRuntime && liveState.isRunning

  const rawDirty = (() => {
    const cpuDraft = parseDraftNumberOrDirty(cpuLimitCores)
    const memDraft = parseDraftNumberOrDirty(memoryLimitGiB)
    const storageDraft = parseDraftNumberOrDirty(storageLimitGiB)
    if (cpuDraft === null || memDraft === null || storageDraft === null) return true
    return (
      Math.round(cpuDraft * 1000) !== Math.max(0, desired?.cpu_millicores ?? 0)
      || Math.round(memDraft * BYTES_PER_GIB) !== Math.max(0, desired?.memory_bytes ?? 0)
      || Math.round(storageDraft * BYTES_PER_GIB) !== Math.max(0, desired?.storage_bytes ?? 0)
    )
  })()

  const isDirty = sandbox.isCloudRuntime ? sandbox.isDirty : rawDirty
  const canSave = !disabled && sandbox.canSubmit && isDirty
  const showUpgradePlanLink =
    sandbox.isCloudRuntime
    && !sandbox.loading
    && !sandbox.loadError
    && (
      sandbox.tierItems.length <= 1
      || sandbox.tierItems.some((tier) => !tier.fitsQuota)
      || sandbox.minDiskGiB >= sandbox.maxDiskGiB
      || (sandbox.diskGiB ?? sandbox.minDiskGiB) >= sandbox.maxDiskGiB
    )
  const submitLabel =
    sandbox.isCloudRuntime && willRestart && isDirty
      ? m.bots_sandboxDemo_restartConfirm()
      : m.common_save()

  function buildPayload() {
    if (sandbox.isCloudRuntime) {
      if (!sandbox.selectedClass || sandbox.loadError) {
        throw new UserFacingError(
          resolveApiErrorMessage(sandbox.error, m.bots_sandboxDemo_loadFailed()),
          { cause: sandbox.error },
        )
      }
      if (sandbox.validDiskGiB === null) {
        throw new UserFacingError(
          sandbox.diskNotice || m.bots_container_resourceLimits_saveFailed(),
        )
      }
      return {
        cpu_millicores: sandbox.selectedClass.cpu_millicores,
        memory_bytes: sandbox.selectedClass.memory_bytes,
        storage_bytes: sandbox.validDiskGiB * BYTES_PER_GIB,
      }
    }

    const cpuCores = parseLimitInput(cpuLimitCores, m.bots_container_resourceLimits_cpuLabel(), m)
    const memoryGiB = parseLimitInput(
      memoryLimitGiB,
      m.bots_container_resourceLimits_memoryLabel(),
      m,
    )
    const storageGiB = parseLimitInput(
      storageLimitGiB,
      m.bots_container_resourceLimits_storageLabel(),
      m,
    )
    return {
      cpu_millicores: Math.round(cpuCores * 1000),
      memory_bytes: Math.round(memoryGiB * BYTES_PER_GIB),
      storage_bytes: Math.round(storageGiB * BYTES_PER_GIB),
    }
  }

  async function handleSave() {
    if (!botId || updateMetrics.isPending || !canSave) return
    let payload
    try {
      payload = buildPayload()
    } catch (error) {
      toastApiError(error, m.bots_container_resourceLimits_saveFailed())
      return
    }

    onBusyChange(true)
    try {
      const response = (await updateMetrics.mutateAsync({
        botId,
        teamId,
        body: { resource_limits: payload },
      })) as { resource_limits?: { requires_recreate?: boolean } } | undefined
      void queryClient.invalidateQueries({
        queryKey: containerKeys.detail(resolvedTeamId, botId),
      })
      void queryClient.invalidateQueries({
        queryKey: containerKeys.metrics(resolvedTeamId, botId),
      })
      void queryClient.invalidateQueries({
        queryKey: containerKeys.workspaceResourceUsage(resolvedTeamId),
      })
      onClose()
      const requiresRecreate = Boolean(response?.resource_limits?.requires_recreate)
      onSaved?.({ requiresRecreate })
      toast.success(
        requiresRecreate
          ? m.bots_container_resourceLimits_saveRequiresRecreate()
          : m.bots_container_resourceLimits_saveSuccess(),
      )
    } catch (error) {
      toastApiError(error, m.bots_container_resourceLimits_saveFailed())
    } finally {
      onBusyChange(false)
    }
  }

  function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!sandbox.capabilitiesPending && !sandbox.capabilitiesError) {
      void handleSave()
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>
          {sandbox.isCloudRuntime
            ? m.bots_sandboxDemo_dialogTitle()
            : m.bots_container_resourceLimits_title()}
        </DialogTitle>
      </DialogHeader>

      <form noValidate onSubmit={handleFormSubmit} className="flex min-h-0 flex-1 flex-col">
        <DialogBody viewportClassName="py-0">
          {sandbox.capabilitiesPending ? (
            <InlineLoadingRow>{m.common_loading()}</InlineLoadingRow>
          ) : sandbox.capabilitiesError ? (
            <CalloutBanner
              tone="danger"
              description={resolveApiErrorMessage(
                sandbox.error,
                m.bots_container_resourceLimits_loadFailed(),
              )}
              action={
                <Button type="button" variant="secondary" size="xs" onClick={sandbox.retry}>
                  {m.common_retry()}
                </Button>
              }
            />
          ) : sandbox.isCloudRuntime ? (
            sandbox.loading && sandbox.tierItems.length === 0 ? (
              <InlineLoadingRow>{m.common_loading()}</InlineLoadingRow>
            ) : sandbox.loadError && sandbox.tierItems.length === 0 ? (
              <CalloutBanner
                tone="danger"
                description={m.bots_sandboxDemo_loadFailed()}
                action={
                  <Button type="button" variant="secondary" size="xs" onClick={sandbox.retry}>
                    {m.common_retry()}
                  </Button>
                }
              />
            ) : (
              <CloudSandboxPicker config={sandbox} disabled={updateMetrics.isPending} framed={false} />
            )
          ) : (
            <div className="divide-y divide-line">
              <div className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
                <label htmlFor="ws-cpu" className="text-[14px] text-ink">
                  {m.bots_container_resourceLimits_cpuLabel()}
                </label>
                <Input
                  id="ws-cpu"
                  size="sm"
                  value={cpuLimitCores}
                  onValueChange={setCpuLimitCores}
                  inputMode="decimal"
                  placeholder={m.bots_container_resourceLimits_unlimitedPlaceholder()}
                  disabled={updateMetrics.isPending}
                  className="w-32 text-right tabular-nums"
                />
              </div>

              <div className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
                <label htmlFor="ws-memory" className="text-[14px] text-ink">
                  {m.bots_container_resourceLimits_memoryLabel()}
                </label>
                <Input
                  id="ws-memory"
                  size="sm"
                  value={memoryLimitGiB}
                  onValueChange={setMemoryLimitGiB}
                  inputMode="decimal"
                  placeholder={m.bots_container_resourceLimits_unlimitedPlaceholder()}
                  disabled={updateMetrics.isPending}
                  className="w-32 text-right tabular-nums"
                />
              </div>

              <div className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
                <div className="min-w-0 flex-1">
                  <label htmlFor="ws-storage" className="block text-[14px] text-ink">
                    {m.bots_container_resourceLimits_storageLabel()}
                  </label>
                  {!storageHardLimitSupported && (
                    <p className="mt-0.5 text-[12px] leading-snug text-ink-3">
                      {m.bots_container_resourceLimits_storageHint()}
                    </p>
                  )}
                </div>
                <Input
                  id="ws-storage"
                  size="sm"
                  value={storageLimitGiB}
                  onValueChange={setStorageLimitGiB}
                  inputMode="decimal"
                  placeholder={m.bots_container_resourceLimits_unlimitedPlaceholder()}
                  disabled={updateMetrics.isPending}
                  className="w-32 shrink-0 text-right tabular-nums"
                />
              </div>
            </div>
          )}
        </DialogBody>

        <DialogFooter className="mt-5 max-md:flex-wrap">
          {showUpgradePlanLink && (
            <div className="mr-auto max-md:w-full max-md:pb-1">
              <TargetLink
                targetKey="plans"
                variant="action"
                onBeforeNavigate={onClose}
                className="text-[13px]"
              >
                {m.billing_plans_upgradePlan()}
              </TargetLink>
            </div>
          )}

          <DialogClose
            render={
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={updateMetrics.isPending}
              >
                {m.common_cancel()}
              </Button>
            }
          />

          <Button
            type="submit"
            variant="primary"
            size="sm"
            disabled={!canSave}
            loading={updateMetrics.isPending}
          >
            {submitLabel}
          </Button>
        </DialogFooter>
      </form>
    </>
  )
}

export function WorkspaceResourceDialog({
  open,
  onOpenChange,
  botId,
  teamId,
  limits,
  disabled = false,
  onSaved,
}: WorkspaceResourceDialogProps) {
  const [busy, setBusy] = useState(false)
  const [openCount, setOpenCount] = useState(0)
  const [wasOpen, setWasOpen] = useState(open)

  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) {
      setBusy(false)
      setOpenCount((count) => count + 1)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && busy) return
        onOpenChange(nextOpen)
      }}
    >
      <DialogContent size="md" mobilePresentation="sheet" showClose={!busy}>
        <BorderlessFields value>
          <WorkspaceResourceDialogBody
            key={`${teamId ?? ''}:${botId}:${openCount}`}
            botId={botId}
            teamId={teamId}
            limits={limits}
            disabled={disabled}
            onBusyChange={setBusy}
            onClose={() => onOpenChange(false)}
            onSaved={onSaved}
          />
        </BorderlessFields>
      </DialogContent>
    </Dialog>
  )
}
