import { useState } from 'react'
import {
  Button,
  GroupedCard,
  NumberField,
  Select,
  type SelectOption,
} from '@memohai/ui'
import {
  filterValidComputerClasses,
  useServerCapabilitiesQuery,
  useWorkspaceClassesQuery,
  useWorkspaceResourceUsageQuery,
  type ComputerClass,
} from '@/data'
import { type Messages, useMessages } from '@/infra/i18n'
import { formatMetricBytes } from '@/shared/format'
import {
  BYTES_PER_GIB,
  capacityHeadroom,
  fitsHeadroom,
} from './container-helpers'

export type CloudSandboxConfigOptions =
  | {
      readonly mode: 'create'
      readonly enabled?: boolean
      readonly teamId?: string
    }
  | {
      readonly mode: 'resize'
      readonly enabled?: boolean
      readonly teamId?: string
      readonly desired?: {
        readonly cpu_millicores?: number
        readonly memory_bytes?: number
        readonly storage_bytes?: number
      }
    }

export interface CloudSandboxTierItem {
  readonly code: string
  readonly name: string
  readonly cpuCores: number
  readonly memoryBytes: number
  readonly fitsQuota: boolean
}

const DISK_NUMBER_FORMAT = { useGrouping: false } as const

function formatTierMemory(bytes: number): string {
  return formatMetricBytes(bytes).replace(/\.0(?=\s)/, '')
}

function formatCpuCores(cpuMillicores: number): number {
  return Number((cpuMillicores / 1000).toFixed(3))
}

function largestFittingClass(
  classes: readonly ComputerClass[],
  headroom: { readonly cpuMillicores: number; readonly memoryBytes: number },
): ComputerClass | undefined {
  let best: ComputerClass | undefined
  for (const candidate of classes) {
    if (
      !fitsHeadroom(
        { cpuMillicores: candidate.cpu_millicores, memoryBytes: candidate.memory_bytes },
        headroom,
      )
    ) {
      continue
    }
    if (
      !best
      || candidate.cpu_millicores > best.cpu_millicores
      || (candidate.cpu_millicores === best.cpu_millicores
        && candidate.memory_bytes > best.memory_bytes)
    ) {
      best = candidate
    }
  }
  return best
}

interface DiskNoticeParams {
  readonly loading: boolean
  readonly loadError: boolean
  readonly isResize: boolean
  readonly storageExhausted: boolean
  readonly usedStorageGiB: number | null
  readonly planMaxDiskGiB: number
  readonly diskOverMax: boolean
  readonly diskOverPlanBytes: boolean
  readonly diskBelowMin: boolean
  readonly diskInvalidFormat: boolean
  readonly minDiskGiB: number
  readonly maxDiskGiB: number
}

function resolveDiskNotice(params: DiskNoticeParams, m: Messages): string {
  if (params.loading || params.loadError) return ''
  if (params.storageExhausted && params.usedStorageGiB !== null) {
    return m.bots_sandboxDemo_storageExhausted({
      used: params.usedStorageGiB,
      limit: params.planMaxDiskGiB,
    })
  }
  if (params.diskOverMax) {
    const effectiveMaxDiskCap = params.diskOverPlanBytes
      ? Math.min(params.maxDiskGiB, Math.max(0, params.planMaxDiskGiB))
      : params.maxDiskGiB
    return m.bots_sandboxDemo_diskOverMax({ max: effectiveMaxDiskCap })
  }
  if (params.isResize && params.diskBelowMin) {
    return m.bots_sandboxDemo_diskBelowMin({ min: params.minDiskGiB })
  }
  if (params.diskInvalidFormat || params.diskBelowMin) {
    if (params.minDiskGiB < params.maxDiskGiB) {
      return m.bots_sandboxDemo_diskInvalidRange({
        min: params.minDiskGiB,
        max: params.maxDiskGiB,
      })
    }
    return m.bots_sandboxDemo_diskExactOnly({ max: params.maxDiskGiB })
  }
  if (params.isResize && params.minDiskGiB >= params.maxDiskGiB) {
    return m.bots_sandboxDemo_diskAtMax()
  }
  if (params.isResize) {
    return m.bots_sandboxDemo_diskExpandHint({ max: params.maxDiskGiB })
  }
  return m.bots_sandboxDemo_diskMaxHint({ max: params.maxDiskGiB })
}

export function useCloudSandboxConfig(options: CloudSandboxConfigOptions) {
  const m = useMessages()
  const enabled = options.enabled ?? true
  const isResize = options.mode === 'resize'
  const desired = isResize ? options.desired : undefined

  const capabilitiesQuery = useServerCapabilitiesQuery({
    enabled,
    teamId: options.teamId,
  })
  const capabilitiesPending = capabilitiesQuery.isPending
  const capabilitiesError = capabilitiesQuery.isError
  const isCloudRuntime =
    !capabilitiesPending
    && !capabilitiesError
    && capabilitiesQuery.data?.cloudRuntime === true

  const classesQuery = useWorkspaceClassesQuery({
    enabled: enabled && isCloudRuntime,
    teamId: options.teamId,
  })
  const usageQuery = useWorkspaceResourceUsageQuery({
    enabled: enabled && isCloudRuntime,
    teamId: options.teamId,
  })

  const classes = filterValidComputerClasses(classesQuery.data?.classes)

  const maxCpuMillicores = classesQuery.data?.max_cpu_milli
  const maxMemoryBytes = classesQuery.data?.max_memory_bytes
  const headroom = capacityHeadroom({
    maxCpuMillicores: maxCpuMillicores && maxCpuMillicores > 0 ? maxCpuMillicores : undefined,
    maxMemoryBytes: maxMemoryBytes && maxMemoryBytes > 0 ? maxMemoryBytes : undefined,
    usedCpuMillicores: usageQuery.data?.cpu_millicores,
    usedMemoryBytes: usageQuery.data?.memory_bytes,
    currentCpuMillicores: isResize ? desired?.cpu_millicores : 0,
    currentMemoryBytes: isResize ? desired?.memory_bytes : 0,
  })

  const defaultCandidate =
    classes.find((item) => item.code === classesQuery.data?.default_class_code)
    ?? classes[0]
  const fallbackCreateClass =
    !isResize
    && headroom
    && defaultCandidate
    && !fitsHeadroom(
      { cpuMillicores: defaultCandidate.cpu_millicores, memoryBytes: defaultCandidate.memory_bytes },
      headroom,
    )
      ? largestFittingClass(classes, headroom)
      : undefined

  const matchedResizeClass = isResize
    ? classes.find(
        (item) =>
          item.cpu_millicores === desired?.cpu_millicores
          && item.memory_bytes === desired?.memory_bytes,
      )
    : undefined

  const initialClassCode = isResize
    ? (matchedResizeClass?.code ?? classes[0]?.code ?? '')
    : (fallbackCreateClass?.code ?? defaultCandidate?.code ?? '')

  const [codeDraft, setCodeDraft] = useState('')
  const [diskGiBDraft, setDiskGiBDraft] = useState<number | null | undefined>(undefined)

  const selectedCode =
    codeDraft && classes.some((item) => item.code === codeDraft)
      ? codeDraft
      : initialClassCode
  const selectedClass = classes.find((item) => item.code === selectedCode)

  const tierItems: readonly CloudSandboxTierItem[] = classes.map((item) => ({
    code: item.code,
    name: item.name,
    cpuCores: formatCpuCores(item.cpu_millicores),
    memoryBytes: item.memory_bytes,
    fitsQuota:
      !headroom
      || fitsHeadroom(
        { cpuMillicores: item.cpu_millicores, memoryBytes: item.memory_bytes },
        headroom,
      ),
  }))

  const selectedExceedsQuota = Boolean(
    selectedClass
    && headroom
    && !fitsHeadroom(
      {
        cpuMillicores: selectedClass.cpu_millicores,
        memoryBytes: selectedClass.memory_bytes,
      },
      headroom,
    ),
  )

  const computeNotice =
    selectedExceedsQuota && headroom
      ? m.bots_sandboxDemo_computeOverQuota({
          cpu: m.bots_overview_runtimeCpuCores({
            count: Math.max(0, headroom.cpuMillicores) / 1000,
          }),
          memory: formatTierMemory(Math.max(0, headroom.memoryBytes)),
        })
      : ''

  const minDiskGiB = isResize
    ? Math.max(1, Math.ceil((desired?.storage_bytes ?? 0) / BYTES_PER_GIB))
    : 1
  const planMaxDiskGiB = classesQuery.data
    ? Math.floor(Number(classesQuery.data.max_storage_bytes ?? 0) / BYTES_PER_GIB)
    : 20
  const rawUsedStorage =
    usageQuery.data && usageQuery.data.storage_complete !== false
      ? Number(usageQuery.data.storage_bytes ?? 0)
      : null
  const usedStorageGiB =
    rawUsedStorage !== null && Number.isFinite(rawUsedStorage) && rawUsedStorage >= 0
      ? Math.ceil(rawUsedStorage / BYTES_PER_GIB)
      : null
  const remainingDiskGiB =
    usedStorageGiB !== null && classesQuery.data
      ? Math.max(0, planMaxDiskGiB - usedStorageGiB)
      : null
  const currentStorageBytes = isResize ? (desired?.storage_bytes ?? 0) : 0
  const currentBotDiskGiB =
    isResize && currentStorageBytes > 0 ? Math.ceil(currentStorageBytes / BYTES_PER_GIB) : 0
  const diskHeadroomGiB = isResize
    ? (usedStorageGiB !== null && currentStorageBytes > 0 && classesQuery.data
        ? planMaxDiskGiB - Math.max(0, usedStorageGiB - currentBotDiskGiB)
        : null)
    : remainingDiskGiB
  const maxDiskGiB = Math.max(
    minDiskGiB,
    diskHeadroomGiB === null ? planMaxDiskGiB : Math.min(planMaxDiskGiB, diskHeadroomGiB),
  )
  const defaultDiskGiB = isResize
    ? (desired?.storage_bytes
        ? Math.ceil(desired.storage_bytes / BYTES_PER_GIB)
        : Math.max(minDiskGiB, Math.min(20, planMaxDiskGiB)))
    : Math.max(1, Math.min(20, maxDiskGiB))
  const initialDiskGiB = Math.min(defaultDiskGiB, maxDiskGiB)

  const diskGiB = diskGiBDraft === undefined ? initialDiskGiB : diskGiBDraft

  const loadError = isCloudRuntime && classesQuery.isError
  const loading = isCloudRuntime && !loadError && (classesQuery.isPending || usageQuery.isPending)

  const storageExhausted = !isResize && remainingDiskGiB === 0
  const diskOverPlanBytes =
    !isResize
    && Boolean(classesQuery.data)
    && diskGiB !== null
    && diskGiB * BYTES_PER_GIB > Number(classesQuery.data?.max_storage_bytes ?? 0)
  const diskOverMax =
    diskGiB !== null && (diskGiB > maxDiskGiB || diskOverPlanBytes)
  const diskBelowMin =
    diskGiB !== null && diskGiB < minDiskGiB
  const diskInvalidFormat =
    diskGiB === null || !Number.isSafeInteger(diskGiB)

  const diskExceedsQuota =
    storageExhausted
    || diskOverMax
    || diskBelowMin
    || diskInvalidFormat

  const diskInvalid = !loading && !loadError && diskExceedsQuota
  const validDiskGiB: number | null =
    !loading && !loadError && !diskExceedsQuota && diskGiB !== null ? diskGiB : null
  const diskNotice = resolveDiskNotice(
    {
      loading,
      loadError,
      isResize,
      storageExhausted,
      usedStorageGiB,
      planMaxDiskGiB,
      diskOverMax,
      diskOverPlanBytes,
      diskBelowMin,
      diskInvalidFormat,
      minDiskGiB,
      maxDiskGiB,
    },
    m,
  )

  const isDirty = isResize
    ? Boolean(
        (!matchedResizeClass && selectedClass)
        || (matchedResizeClass && selectedCode !== matchedResizeClass.code)
        || diskGiB !== initialDiskGiB,
      )
    : true

  const canSubmit =
    !capabilitiesPending
    && !capabilitiesError
    && (
      !isCloudRuntime
      || (!loading && !loadError && Boolean(selectedClass) && !selectedExceedsQuota && !diskExceedsQuota)
    )

  return {
    isCloudRuntime,
    capabilitiesPending,
    capabilitiesError,
    tierItems,
    selectedCode,
    setSelectedCode: setCodeDraft,
    selectedClass,
    diskGiB,
    validDiskGiB,
    setDiskGiB: setDiskGiBDraft,
    minDiskGiB,
    maxDiskGiB,
    computeNotice,
    diskNotice,
    diskInvalid,
    isDirty,
    loading,
    loadError,
    error: capabilitiesError ? capabilitiesQuery.error : classesQuery.error,
    canSubmit,
    retry: () => {
      if (capabilitiesQuery.isError) {
        void capabilitiesQuery.refetch()
        return
      }
      void classesQuery.refetch()
      void usageQuery.refetch()
    },
  }
}

export type CloudSandboxConfig = ReturnType<typeof useCloudSandboxConfig>

export interface CloudSandboxPickerProps {
  readonly config: CloudSandboxConfig
  readonly disabled?: boolean
  readonly framed?: boolean
}

export function CloudSandboxPicker({
  config,
  disabled = false,
  framed = true,
}: CloudSandboxPickerProps) {
  const m = useMessages()
  const {
    tierItems,
    selectedCode,
    setSelectedCode,
    diskGiB,
    setDiskGiB,
    minDiskGiB,
    maxDiskGiB,
    computeNotice,
    diskNotice,
    diskInvalid,
    loading,
    loadError,
    retry,
  } = config

  const effectiveDisabled = disabled || loading || loadError

  const selectOptions: readonly SelectOption<string>[] = tierItems.map((tier) => {
    const specText = `${m.bots_overview_runtimeCpuCores({ count: tier.cpuCores })} ${formatTierMemory(tier.memoryBytes)}`
    const overQuota = !tier.fitsQuota && tier.code !== selectedCode
    return {
      value: tier.code,
      label: tier.name,
      triggerLabel: (
        <span className="inline-flex items-baseline gap-2 tabular-nums max-md:gap-1.5">
          <span className="font-medium text-ink">{tier.name}</span>
          <span className="text-ink-3">{specText}</span>
        </span>
      ),
      trailing: overQuota ? (
        <span className="inline-flex items-center gap-2">
          <span>{specText}</span>
          <span className="text-danger">{m.bots_sandboxDemo_tierOverQuota()}</span>
        </span>
      ) : (
        specText
      ),
      disabled: overQuota,
    }
  })

  const computeControl = (
    <Select
      label={m.bots_sandboxDemo_compute()}
      value={selectedCode}
      options={selectOptions}
      onValueChange={setSelectedCode}
      variant="field"
      size="sm"
      align="end"
      width="min-w-[var(--anchor-width)] w-auto"
      placeholder={loading ? m.common_loading() : m.bots_sandboxDemo_unavailable()}
      disabled={effectiveDisabled || tierItems.length === 0}
      className="w-full gap-2.5 max-md:gap-1.5 max-md:px-3"
    />
  )

  const diskControl = (
    <NumberField
      value={diskGiB}
      min={minDiskGiB}
      max={maxDiskGiB}
      step={1}
      allowOutOfRange
      format={DISK_NUMBER_FORMAT}
      suffix="GiB"
      size="sm"
      invalid={diskInvalid}
      placeholder={String(minDiskGiB)}
      disabled={effectiveDisabled}
      aria-label={m.bots_sandboxDemo_disk()}
      className="w-full"
      onValueChange={(next) => {
        setDiskGiB(typeof next === 'number' && Number.isFinite(next) ? next : null)
      }}
    />
  )

  const computeCellClass = framed ? 'min-w-0 py-3' : 'min-w-0 pb-3'
  const diskCellClass = framed ? 'min-w-0 py-3' : 'min-w-0 pt-3'

  const content = (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 sm:gap-x-4">
      <div className={computeCellClass}>
        <div className="text-[14px] leading-snug text-ink">
          {m.bots_sandboxDemo_compute()}
        </div>
        {computeNotice && (
          <p role="alert" className="mt-0.5 text-[12px] leading-snug text-danger">
            {computeNotice}
          </p>
        )}
      </div>
      <div className={computeCellClass}>{computeControl}</div>

      <div aria-hidden="true" className="col-span-full h-px bg-line" />

      <div className={diskCellClass}>
        <div className="text-[14px] leading-snug text-ink">
          {m.bots_sandboxDemo_disk()}
        </div>
        {diskNotice && (
          <p
            role={diskInvalid ? 'alert' : undefined}
            className={
              diskInvalid
                ? 'mt-0.5 text-[12px] leading-snug text-danger tabular-nums'
                : 'mt-0.5 text-[12px] leading-snug text-ink-3 tabular-nums'
            }
          >
            {diskNotice}
          </p>
        )}
      </div>
      <div className={diskCellClass}>{diskControl}</div>

      {loadError && (
        <>
          <div
            aria-hidden="true"
            className={framed ? 'col-span-full h-px bg-line' : 'col-span-full mt-3 h-px bg-line'}
          />
          <div
            className={
              framed
                ? 'col-span-full flex items-center justify-between gap-3 py-3'
                : 'col-span-full flex items-center justify-between gap-3 pt-3'
            }
          >
            <span className="text-[12.5px] text-danger">{m.bots_sandboxDemo_loadFailed()}</span>
            <Button type="button" variant="secondary" size="xs" onClick={retry}>
              {m.common_retry()}
            </Button>
          </div>
        </>
      )}
    </div>
  )

  if (!framed) {
    return content
  }

  return (
    <GroupedCard bordered className="rounded-2xl px-3.5">
      {content}
    </GroupedCard>
  )
}
