import {
  Badge,
  Button,
  InlineLoadingRow,
  SettingsRow,
  SettingsSection,
  TablePaginationBar,
  TargetScope,
  cn,
} from '@memohai/ui'
import { useRouter } from '@tanstack/react-router'
import { ExternalLink } from 'lucide-react'
import { useState } from 'react'
import {
  buildInvoiceDocumentPath,
  formatMoney,
  isPlatformApiErrorReason,
  resolveInvoiceStatusMeta,
  resolveInvoiceSummaryTitle,
  safeHttpsUrl,
  shortInvoiceNumber,
  useCurrentTeamId,
  useInvoicesQuery,
  type Invoice,
} from '@/data'
import { getBrowserHost } from '@/infra/browser-host'
import { useLocale, useMessages } from '@/infra/i18n'
import { ErrorCorrelation } from '@/shared/errors'
import { NativePanel, settings } from '@/shared/settings/native-panel'
import { BillingAccessDenied, nativePagination } from './NativeBilling'
import { formatDate } from '@/shared/format'
import { createInvoiceT } from '../i18n-bridge'

export interface InvoicesSectionProps {
  readonly nativeBack?: () => void
  readonly enabled?: boolean
}

const PAGE_SIZE_OPTIONS = [10, 20, 50] as const

function stripeHostedUrl(invoice: Invoice): string | null {
  if (invoice.source !== 'STRIPE') return null
  return safeHttpsUrl(invoice.hosted_invoice_url)
}

export function InvoicesSection({ nativeBack, enabled = true }: InvoicesSectionProps) {
  const m = useMessages()
  const { locale } = useLocale()
  const invoiceT = createInvoiceT(m)
  const router = useRouter()
  const { teamId } = useCurrentTeamId()

  const [invoicePage, setInvoicePage] = useState(1)
  const [invoicePageSize, setInvoicePageSize] = useState(10)
  const [prevTeamId, setPrevTeamId] = useState(teamId)

  if (prevTeamId !== teamId) {
    setPrevTeamId(teamId)
    setInvoicePage(1)
  }

  const invoicesQuery = useInvoicesQuery(invoicePage, invoicePageSize, { enabled })

  const isForbidden =
    isPlatformApiErrorReason(invoicesQuery.error, 'FINANCE_FORBIDDEN')
    || isPlatformApiErrorReason(invoicesQuery.error, 'SUBSCRIPTION_FORBIDDEN')

  if (!enabled || isForbidden) {
    return nativeBack ? <BillingAccessDenied back={nativeBack} pageKey="settings.billing.invoices" /> : null
  }

  const loadError = invoicesQuery.error
  const invoiceList = invoicesQuery.data?.invoices ?? []
  const invoiceTotal = Number(invoicesQuery.data?.total ?? 0)
  const invoiceFetching = invoicesQuery.isFetching
  const invoiceInitialLoading = invoiceFetching && !invoicesQuery.data
  const isPageSwitching = invoiceFetching && Boolean(invoicesQuery.data)
  const invoiceTotalPages = Math.max(1, Math.ceil(invoiceTotal / Math.max(1, invoicePageSize)))
  const showPagination = invoiceTotal > invoicePageSize || invoicePage > 1

  if (!invoiceFetching && invoiceTotal > 0 && invoicePage > invoiceTotalPages) {
    setInvoicePage(invoiceTotalPages)
  }

  function handleOpenPlatformInvoice(invoiceNo: string) {
    router.history.push(buildInvoiceDocumentPath(invoiceNo, { teamId }))
  }

  function handleOpenStripeInvoice(url: string) {
    void getBrowserHost().openExternal(url).catch(() => {})
  }

  const pagination = {
    mode: 'offset' as const, page: invoicePage, pageSize: invoicePageSize, pageSizeOptions: PAGE_SIZE_OPTIONS,
    total: invoiceTotal, onPageChange: setInvoicePage, disabled: invoiceFetching || invoicesQuery.isPaused,
    onPageSizeChange(size: number) {
      setInvoicePageSize(size)
      setInvoicePage(1)
    },
  }

  function describe(invoice: Invoice) {
    const externalUrl = stripeHostedUrl(invoice)
    const trimmedNo = invoice.invoice_no?.trim() ?? ''
    const statusMeta = resolveInvoiceStatusMeta(invoice, invoiceT)
    const summaryTitle = resolveInvoiceSummaryTitle(invoice, invoiceT)
    const displayDate = formatDate(
      invoice.paid_at || invoice.issued_at || invoice.created_at,
      { locale },
    )
    const periodText =
      invoice.period_start && invoice.period_end
        ? `${formatDate(invoice.period_start, { locale })} – ${formatDate(invoice.period_end, { locale })}`
        : ''
    const refundedAmount = Number(invoice.refunded_amount ?? 0)
    return { externalUrl, trimmedNo, statusMeta, summaryTitle, displayDate, periodText, refundedAmount }
  }

  if (nativeBack) {
    return (
      <NativePanel
        name="billing/invoices"
        pageTarget="settings.billing.invoices"
        title={m.billing_invoices_sectionTitle()}
        onBack={nativeBack}
        loading={invoiceFetching}
        groups={[
          invoicesQuery.isPaused && settings.group(undefined, settings.info(m.chat_offlineError())),
          !invoicesQuery.isPaused && Boolean(loadError) && settings.group(undefined, settings.action('retry', m.common_retry(),
            () => void invoicesQuery.refetch(), { description: m.billing_loadFailed() })),
          !invoicesQuery.isPaused && !loadError && !invoiceInitialLoading && !invoiceList.length
            && settings.group(undefined, settings.info(m.billing_invoices_empty())),
          ...(!invoicesQuery.isPaused && !loadError ? invoiceList.map(invoice => {
            const { externalUrl, trimmedNo, statusMeta, summaryTitle, displayDate, periodText, refundedAmount } = describe(invoice)
            const open = externalUrl ? () => handleOpenStripeInvoice(externalUrl)
              : trimmedNo ? () => handleOpenPlatformInvoice(trimmedNo) : undefined
            const summary = [statusMeta.label, displayDate, periodText, trimmedNo || shortInvoiceNumber(invoice),
              refundedAmount > 0 && m.billing_invoices_refundedSubline({
                amount: formatMoney(invoice.refunded_amount, invoice.currency),
              })].filter(Boolean).join('\n')
            const value = formatMoney(invoice.total_amount, invoice.currency)
            return settings.group(undefined, open
              ? settings.action(`invoice:${invoice.invoice_id || trimmedNo}`, summaryTitle, open,
                  { description: summary, value, tone: 'link', disabled: isPageSwitching })
              : settings.info(summaryTitle, summary, { value }))
          }) : []),
          showPagination && !invoicesQuery.isPaused && !invoiceInitialLoading && nativePagination(pagination),
        ]}
      />
    )
  }

  return (
    <TargetScope prefix="settings.billing">
      <SettingsSection
        title={m.billing_invoices_sectionTitle()}
        target="invoices"
        data-invoices-section=""
        footerClassName="p-0"
        footer={
          showPagination ? (
            <TablePaginationBar {...pagination} className="w-full" />
          ) : undefined
        }
      >
        {invoicesQuery.isPaused ? (
          <SettingsRow label={m.chat_offlineError()} />
        ) : invoiceInitialLoading ? (
          <InlineLoadingRow surface="card-row" size="md">
            {m.common_loading()}
          </InlineLoadingRow>
        ) : loadError ? (
          <SettingsRow>
            <div className="min-w-0 flex-1 space-y-1">
              <span className="text-[13.5px] text-danger">{m.billing_loadFailed()}</span>
              <ErrorCorrelation error={loadError} />
            </div>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => {
                void invoicesQuery.refetch()
              }}
            >
              {m.billing_plans_retry()}
            </Button>
          </SettingsRow>
        ) : invoiceList.length === 0 ? (
          <SettingsRow label={m.billing_invoices_empty()} />
        ) : (
          invoiceList.map((invoice) => {
            const { externalUrl, trimmedNo, statusMeta, summaryTitle, displayDate, periodText, refundedAmount } = describe(invoice)

            return (
              <SettingsRow
                key={invoice.invoice_id}
                align="center"
                className={cn(
                  'flex-col items-stretch gap-2.5 transition-opacity md:flex-row md:items-center md:justify-between md:gap-4',
                  isPageSwitching && 'opacity-60',
                )}
                label={<span className="block truncate" title={summaryTitle}>{summaryTitle}</span>}
                description={
                  <span className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 tabular-nums">
                    {trimmedNo && !externalUrl ? (
                      <button
                        type="button"
                        className="whitespace-nowrap font-mono text-ink-2 underline-offset-4 hover:text-ink hover:underline"
                        data-invoice-number-link=""
                        onClick={() => handleOpenPlatformInvoice(trimmedNo)}
                      >
                        {trimmedNo}
                      </button>
                    ) : (
                      <span className="whitespace-nowrap font-mono">
                        {shortInvoiceNumber(invoice)}
                      </span>
                    )}
                    {displayDate && (
                      <span className="whitespace-nowrap">{displayDate}</span>
                    )}
                    {periodText && (
                      <span className="whitespace-nowrap">{periodText}</span>
                    )}
                  </span>
                }
              >
                <div className="flex shrink-0 items-center justify-between gap-2.5 md:justify-end">
                  <div className="text-left md:text-right">
                    <div className="flex items-center gap-2 md:justify-end">
                      <Badge
                        variant={statusMeta.variant}
                        size="xs"
                        data-invoice-status={statusMeta.state}
                      >
                        {statusMeta.label}
                      </Badge>
                      <span className="whitespace-nowrap text-[13.5px] font-medium text-ink tabular-nums">
                        {formatMoney(invoice.total_amount, invoice.currency)}
                      </span>
                    </div>
                    {refundedAmount > 0 && (
                      <div className="mt-0.5 whitespace-nowrap text-[11.5px] text-ink-3 tabular-nums">
                        {m.billing_invoices_refundedSubline({
                          amount: formatMoney(invoice.refunded_amount, invoice.currency),
                        })}
                      </div>
                    )}
                  </div>

                  {externalUrl ? (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      trailingIcon={<ExternalLink size={12.5} strokeWidth={1.75} aria-hidden="true" />}
                      data-invoice-action="external"
                      onClick={() => handleOpenStripeInvoice(externalUrl)}
                    >
                      {m.billing_viewInvoice()}
                    </Button>
                  ) : trimmedNo ? (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      data-invoice-action="invoice"
                      onClick={() => handleOpenPlatformInvoice(trimmedNo)}
                    >
                      {m.billing_viewInvoice()}
                    </Button>
                  ) : null}
                </div>
              </SettingsRow>
            )
          })
        )}
      </SettingsSection>
    </TargetScope>
  )
}
