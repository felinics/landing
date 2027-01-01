import { useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { UpgradeIcon } from '@memohai/icon/ui'
import { SettingsRow, useIsMobileViewport } from '@memohai/ui'
import {
  filterValidComputerClasses,
  useServerCapabilitiesQuery,
  useWorkspaceClassesQuery,
  useWorkspaceResourceUsageQuery,
} from '@/data'
import { useLocale, useMessages, type Messages } from '@/infra/i18n'
import { formatMetricBytes } from '@/shared/format'
import { affordableUpgrade, capacityHeadroom } from '../settings/container/container-helpers'
import {
  WorkspaceResourceDialog,
  type ContainerResourceLimitsLike,
} from '../settings/container/WorkspaceResourceDialog'

export interface ComputerResourcesRowProps {
  readonly botId: string
  readonly teamId?: string
  readonly limits: ContainerResourceLimitsLike | null
  readonly disabled: boolean
  readonly target?: string
  /** The Computer tab owns the rebuild confirmation a local backend needs. */
  readonly onRequiresRecreate?: () => void
}

function formatComputerSize(cpuMillicores: number | undefined, memoryBytes: number | undefined, m: Messages): string {
  const parts: string[] = []
  if (cpuMillicores) parts.push(m.bots_overview_runtimeCpuCores({ count: Number((cpuMillicores / 1000).toFixed(3)) }))
  if (memoryBytes) parts.push(formatMetricBytes(memoryBytes).replace(/\.0 /, ' '))
  return parts.join(' ')
}

/**
 * What the team has not yet given to any Bot (`max - used`). Unlike
 * headroom, this Bot's own reservation is not added back. An unknown quota
 * reads as no description rather than a guess.
 */
function describeUnallocated(
  catalog: { readonly max_cpu_milli?: number; readonly max_memory_bytes?: number } | undefined,
  usage: { readonly cpu_millicores?: number; readonly memory_bytes?: number } | undefined,
  canGrowInPlan: boolean,
  m: Messages,
  locale: string,
): string | undefined {
  if (!catalog?.max_cpu_milli || !catalog.max_memory_bytes || !usage) return undefined
  const cpu = Math.max(0, catalog.max_cpu_milli - (usage.cpu_millicores ?? 0))
  const memory = Math.max(0, catalog.max_memory_bytes - (usage.memory_bytes ?? 0))
  const parts: string[] = []
  if (cpu >= 1000) parts.push(m.bots_overview_runtimeUnallocatedCpu({ count: Math.floor(cpu / 1000) }))
  if (memory > 0) parts.push(m.bots_overview_runtimeUnallocatedMemory({ size: formatMetricBytes(memory).replace(/\.0 /, ' ') }))
  if (parts.length === 0) return m.bots_overview_runtimeFullyAllocated()
  if (!canGrowInPlan) return undefined
  return m.bots_overview_runtimeUnallocated({
    resources: new Intl.ListFormat(locale, {
      type: 'conjunction',
      style: locale.startsWith('zh') ? 'narrow' : 'long',
    }).format(parts),
  })
}

/**
 * The Overview's resize entry, aligned with 1.0: always present for manageable
 * container Bots so users on single-tier plans, full quotas, or local runtimes
 * can still inspect specs, expand `/data` disk, or follow the plan upgrade link.
 */
export function ComputerResourcesRow({
  botId,
  teamId,
  limits,
  disabled,
  target,
  onRequiresRecreate,
}: ComputerResourcesRowProps) {
  const m = useMessages()
  const { locale } = useLocale()
  const isMobile = useIsMobileViewport()
  const [open, setOpen] = useState(false)

  const isCloudRuntime = useServerCapabilitiesQuery({ teamId }).data?.cloudRuntime === true
  const classesQuery = useWorkspaceClassesQuery({ enabled: isCloudRuntime, teamId })
  const usageQuery = useWorkspaceResourceUsageQuery({ enabled: isCloudRuntime, teamId })
  const classes = filterValidComputerClasses(classesQuery.data?.classes)
  const desired = limits?.desired

  const headroom = isCloudRuntime
    ? capacityHeadroom({
        maxCpuMillicores: classesQuery.data?.max_cpu_milli,
        maxMemoryBytes: classesQuery.data?.max_memory_bytes,
        usedCpuMillicores: usageQuery.data?.cpu_millicores,
        usedMemoryBytes: usageQuery.data?.memory_bytes,
        currentCpuMillicores: desired?.cpu_millicores,
        currentMemoryBytes: desired?.memory_bytes,
      })
    : null
  const upgrade = headroom
    ? affordableUpgrade(
        classes,
        { cpuMillicores: desired?.cpu_millicores, memoryBytes: desired?.memory_bytes },
        headroom,
      )
    : null
  const currentClass = isMobile && isCloudRuntime
    ? classes.find((item) =>
        item.cpu_millicores === desired?.cpu_millicores && item.memory_bytes === desired?.memory_bytes)
    : undefined
  const size = currentClass?.name ?? formatComputerSize(desired?.cpu_millicores, desired?.memory_bytes, m)

  return (
    <>
      <SettingsRow
        summary
        target={target}
        label={isMobile
          ? upgrade ? m.bots_overview_runtimeMoreResources() : m.bots_overview_runtimeConfigure()
          : m.bots_overview_computerSpecs()}
        description={
          isCloudRuntime
            ? describeUnallocated(classesQuery.data, usageQuery.data, Boolean(upgrade), m, locale)
            : undefined
        }
        leading={isMobile && <UpgradeIcon size={17} strokeWidth={1.7} className="text-ink-2" aria-hidden />}
        disabled={disabled}
        onClick={() => setOpen(true)}
      >
        <span className="flex min-w-0 items-center gap-1.5 text-[13px] text-ink-2 tabular-nums">
          {size && <span className="truncate">{size}</span>}
          <ChevronRight size={15} strokeWidth={1.65} className="shrink-0 text-ink-3" aria-hidden />
        </span>
      </SettingsRow>

      <WorkspaceResourceDialog
        open={open}
        onOpenChange={setOpen}
        botId={botId}
        teamId={teamId}
        limits={limits}
        disabled={disabled}
        onSaved={({ requiresRecreate }) => {
          if (requiresRecreate) onRequiresRecreate?.()
        }}
      />
    </>
  )
}
