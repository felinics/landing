import {
  Button,
  ResourceMeter,
  SettingsRow,
  SettingsSection,
  TargetScope,
  useIsMobileViewport,
} from '@memohai/ui'
import {
  sandboxMeterSegments,
  useSandboxMetricsQuery,
  useServerCapabilitiesQuery,
  type SandboxMetricKey,
} from '@/data'
import { useLocale, useMessages } from '@/infra/i18n'
import { ErrorCorrelation } from '@/shared/errors'

const EMPTY_VALUE = '—'

export interface SandboxMetricsSectionProps {
  readonly teamId?: string
}

interface MetricDefinition {
  readonly key: SandboxMetricKey
  readonly label: string
  readonly unit: string
}

function formatAmount(value: number | undefined, locale: string): string {
  if (value === undefined) return EMPTY_VALUE
  return value.toLocaleString(locale, { maximumFractionDigits: 2 })
}

export function useSandboxMetrics({ teamId }: SandboxMetricsSectionProps) {
  const m = useMessages()
  const { locale } = useLocale()
  const capabilitiesQuery = useServerCapabilitiesQuery({ teamId })
  const { data: usage, error, isFetching, refetch } = useSandboxMetricsQuery({
    teamId,
    enabled: capabilitiesQuery.data?.cloudRuntime === true,
  })

  const metricDefs: readonly MetricDefinition[] = [
    { key: 'cpu', label: m.billing_metrics_cpu(), unit: m.billing_metrics_units_cores() },
    { key: 'disk', label: m.billing_metrics_disk(), unit: m.billing_metrics_units_gigabytes() },
    { key: 'memory', label: m.billing_metrics_memory(), unit: m.billing_metrics_units_gigabytes() },
  ]

  const rows = metricDefs.map((def) => {
    const entry = usage?.metrics?.find((metric) => metric.key === def.key)
    const overage = entry?.overage ?? 0
    return {
      key: def.key,
      label: def.label,
      quotaLabel: entry
        ? `${formatAmount(entry.used, locale)} / ${formatAmount(entry.quota, locale)} ${def.unit}`
        : EMPTY_VALUE,
      overageLabel:
        overage > 0
          ? m.billing_metrics_overageAmount({ amount: `${formatAmount(overage, locale)} ${def.unit}` })
          : undefined,
      segments: sandboxMeterSegments(entry?.used, entry?.quota, entry?.overage),
    }
  })

  return { m, rows, error, isFetching, refetch, enabled: capabilitiesQuery.data?.cloudRuntime === true }
}

export function SandboxMetricsSection(props: SandboxMetricsSectionProps = {}) {
  const isMobile = useIsMobileViewport()
  const { m, rows, error, isFetching, refetch } = useSandboxMetrics(props)
  return (
    <TargetScope prefix="settings.usage">
      <SettingsSection title={m.billing_sections_metrics()} target="sandbox-metrics">
      {Boolean(error) && (
        <SettingsRow>
          <div className="min-w-0 flex-1 space-y-1">
            <span className="block text-[13.5px] text-danger">{m.billing_loadFailed()}</span>
            <ErrorCorrelation error={error} compact />
          </div>
          <Button
            variant="secondary"
            size="sm"
            loading={isFetching}
            onClick={() => {
              void refetch()
            }}
          >
            {m.billing_plans_retry()}
          </Button>
        </SettingsRow>
      )}
      {rows.map((row) => (
        <SettingsRow
          key={row.key}
          label={isMobile ? undefined : row.label}
        >
          <div className="w-full md:w-44">
            <ResourceMeter
              usedPercent={row.segments.used}
              overagePercent={row.segments.overage}
              label={isMobile ? row.label : undefined}
              valueLabel={row.quotaLabel}
              overageLabel={row.overageLabel}
              aria-label={row.label}
            />
          </div>
        </SettingsRow>
      ))}
      </SettingsSection>
    </TargetScope>
  )
}
