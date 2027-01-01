import { formatCreditMicros, formatTokensCompact } from '@/data'
import { NativePanel, settings, type NativePanelProps } from '@/shared/settings/native-panel'
import { useBillingCycleUsage } from './BillingCycleUsageSection'
import { useSandboxMetrics } from './SandboxMetricsSection'

export function UsagePanel({ teamId, groups, loading }: { teamId: string } & Pick<NativePanelProps, 'groups' | 'loading'>) {
  const metrics = useSandboxMetrics({ teamId })
  const { m, usageInitialLoading, usageError, usageModels, periodRangeLabel, refetch } = useBillingCycleUsage({ teamId })
  const cycle = usageInitialLoading ? [settings.info(m.common_loading())]
    : usageError ? [
        settings.info(m.billing_loadFailed()),
        settings.action('retryCycle', m.common_retry(), () => void refetch()),
      ]
      : !usageModels.length ? [settings.info(m.billing_usage_noUsage())]
        : usageModels.map(model => settings.info(model.model || '—', [
            `${m.billing_usage_colInputTokens()} ${formatTokensCompact(model.input_tokens)}`,
            `${m.billing_usage_colOutputTokens()} ${formatTokensCompact(model.output_tokens)}`,
            Number(model.wallet_micros ?? 0) > 0 && `${m.billing_usage_colOverage()} ${m.billing_units_creditAmount({
              amount: formatCreditMicros(model.wallet_micros),
            })}`,
          ].filter(Boolean).join(', '), {
            value: m.billing_units_creditAmount({ amount: formatCreditMicros(model.included_micros) }),
          }))
  return (
    <NativePanel
      name="usage"
      loading={loading}
      groups={[
        metrics.enabled && {
          target: 'settings.usage.sandbox-metrics',
          ...settings.group(m.billing_sections_metrics(),
            Boolean(metrics.error) && settings.action('retryMetrics', m.billing_plans_retry(), () => void metrics.refetch(),
              { disabled: metrics.isFetching, description: m.billing_loadFailed() }),
            ...metrics.rows.map(row => settings.info(row.label, row.overageLabel, {
              value: row.quotaLabel, progress: (row.segments.used + row.segments.overage) / 100,
            }))),
        },
        {
          target: 'settings.usage.cycle-usage',
          ...settings.group(m.usage_cycleModelUsageTitle(), Boolean(periodRangeLabel) && settings.info(periodRangeLabel), ...cycle),
        },
        ...groups,
      ]}
    />
  )
}
