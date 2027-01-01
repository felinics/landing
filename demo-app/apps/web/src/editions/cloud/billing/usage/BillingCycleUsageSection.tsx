import {
  InlineLoadingRow,
  SettingsRow,
  SettingsSection,
  Table,
  TableBody,
  TableCell,
  TableEmpty,
  TableHead,
  TableHeader,
  TableRow,
  TargetScope,
  useIsMobileViewport,
} from '@memohai/ui'
import { formatCreditMicros, formatTokensCompact, useBillingUsageQuery } from '@/data'
import { useLocale, useMessages } from '@/infra/i18n'
import { ErrorCorrelation } from '@/shared/errors'
import { formatDate } from '@/shared/format'

const EMPTY_VALUE = '—'

export interface BillingCycleUsageSectionProps {
  readonly teamId?: string
}

export function useBillingCycleUsage({ teamId }: BillingCycleUsageSectionProps) {
  const m = useMessages()
  const { locale } = useLocale()
  const { data: usageData, error: usageError, isFetching, refetch } = useBillingUsageQuery({ teamId })

  const usageInitialLoading = !usageError && isFetching && usageData === undefined
  const usageModels = usageData?.models ?? []

  const periodRangeLabel =
    usageData?.period_start && usageData?.period_end
      ? `${formatDate(usageData.period_start, { locale })} – ${formatDate(usageData.period_end, { locale })}`
      : ''

  return { m, usageInitialLoading, usageError, usageModels, periodRangeLabel, refetch }
}

export function BillingCycleUsageSection(props: BillingCycleUsageSectionProps = {}) {
  const isMobile = useIsMobileViewport()
  const { m, usageInitialLoading, usageError, usageModels, periodRangeLabel } = useBillingCycleUsage(props)
  return (
    <TargetScope prefix="settings.usage">
      <SettingsSection
        title={m.usage_cycleModelUsageTitle()}
        target="cycle-usage"
      action={
        periodRangeLabel ? (
          <span className="text-[12.5px] text-ink-3 tabular-nums">{periodRangeLabel}</span>
        ) : undefined
      }
    >
      {isMobile ? (
        usageInitialLoading ? (
          <InlineLoadingRow surface="card-row" size="md">
            {m.common_loading()}
          </InlineLoadingRow>
        ) : usageError ? (
          <SettingsRow>
            <div className="min-w-0 flex-1 space-y-1.5">
              <span className="block text-[13.5px] text-danger">{m.billing_loadFailed()}</span>
              <ErrorCorrelation error={usageError} compact />
            </div>
          </SettingsRow>
        ) : usageModels.length === 0 ? (
          <SettingsRow>
            <span className="text-[13.5px] text-ink-3">{m.billing_usage_noUsage()}</span>
          </SettingsRow>
        ) : (
          usageModels.map((modelUsage, idx) => (
            <SettingsRow key={`${modelUsage.model ?? ''}-${idx}`} summary>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 truncate text-[14px] font-medium text-ink">
                    {modelUsage.model || EMPTY_VALUE}
                  </span>
                  <span className="shrink-0 text-[13.5px] font-medium text-ink tabular-nums">
                    {m.billing_units_creditAmount({
                      amount: formatCreditMicros(modelUsage.included_micros),
                    })}
                  </span>
                </div>
                <div className="mt-1 flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 text-[12px] text-ink-3 tabular-nums">
                  <span className="inline-flex items-center gap-x-2.5">
                    <span>{`${m.billing_usage_colInputTokens()} ${formatTokensCompact(modelUsage.input_tokens)}`}</span>
                    <span>{`${m.billing_usage_colOutputTokens()} ${formatTokensCompact(modelUsage.output_tokens)}`}</span>
                  </span>
                  {Number(modelUsage.wallet_micros ?? 0) > 0 && (
                    <span>
                      {`${m.billing_usage_colOverage()} ${m.billing_units_creditAmount({
                        amount: formatCreditMicros(modelUsage.wallet_micros),
                      })}`}
                    </span>
                  )}
                </div>
              </div>
            </SettingsRow>
          ))
        )
      ) : (
        <Table containerClassName="rounded-none inset-ring-0 bg-transparent">
          <TableHeader>
            <TableRow>
              <TableHead>{m.billing_usage_colModel()}</TableHead>
              <TableHead align="right">{m.billing_usage_colInputTokens()}</TableHead>
              <TableHead align="right">{m.billing_usage_colOutputTokens()}</TableHead>
              <TableHead align="right">{m.billing_usage_colIncluded()}</TableHead>
              <TableHead align="right">{m.billing_usage_colOverage()}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {usageInitialLoading ? (
              <TableEmpty colSpan={5} loading />
            ) : usageError ? (
              <TableEmpty colSpan={5}>
                <div className="flex flex-col items-center gap-1.5">
                  <span className="text-danger">{m.billing_loadFailed()}</span>
                  <ErrorCorrelation error={usageError} compact />
                </div>
              </TableEmpty>
            ) : usageModels.length === 0 ? (
              <TableEmpty colSpan={5}>{m.billing_usage_noUsage()}</TableEmpty>
            ) : (
              usageModels.map((modelUsage, idx) => (
                <TableRow key={`${modelUsage.model ?? ''}-${idx}`}>
                  <TableCell>
                    <div className="font-medium">{modelUsage.model || EMPTY_VALUE}</div>
                  </TableCell>
                  <TableCell numeric>{formatTokensCompact(modelUsage.input_tokens)}</TableCell>
                  <TableCell numeric>{formatTokensCompact(modelUsage.output_tokens)}</TableCell>
                  <TableCell numeric className="text-ink-3">
                    {m.billing_units_creditAmount({
                      amount: formatCreditMicros(modelUsage.included_micros),
                    })}
                  </TableCell>
                  <TableCell numeric>
                    {m.billing_units_creditAmount({
                      amount: formatCreditMicros(modelUsage.wallet_micros),
                    })}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      )}
      </SettingsSection>
    </TargetScope>
  )
}
