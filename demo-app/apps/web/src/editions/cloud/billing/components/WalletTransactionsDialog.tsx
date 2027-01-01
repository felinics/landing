import {
  Badge,
  Button,
  DateRangePicker,
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  SegmentedControl,
  SegmentedItem,
  Select,
  Table,
  TableBody,
  TableCell,
  TableEmpty,
  TableHead,
  TableHeader,
  TablePaginationBar,
  TableRow,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  cn,
  type DateRangePreset,
  type DateRangeValue,
} from '@memohai/ui'
import { useRouter } from '@tanstack/react-router'
import { useState } from 'react'
import {
  buildInvoiceDocumentPath,
  formatMoney,
  formatTokensCompact,
  isPromotionalWalletTransaction,
  isWalletTransactionCredit,
  resolvePromoCreditOriginLabel,
  resolvePromoCreditStatusMeta,
  resolveWalletTransactionTypeLabel,
  useCanManageBilling,
  useCurrentTeamId,
  usePromoCreditsQuery,
  useWalletTransactionsQuery,
  type WalletTransactionCategory,
} from '@/data'
import { useLocale, useMessages, type Messages } from '@/infra/i18n'
import { ErrorCorrelation } from '@/shared/errors'
import { NativePanel, settings, useNativePanel } from '@/shared/settings/native-panel'
import { nativePagination } from './NativeBilling'
import { formatDateTimeSeconds, formatLocalIsoDate } from '@/shared/format'
import { createWalletT } from '../i18n-bridge'

export type BalanceDetailsTab = 'transactions' | 'promo'

export interface WalletTransactionsDialogProps {
  readonly open: boolean
  readonly onOpenChange: (open: boolean) => void
  readonly activeTab: BalanceDetailsTab
  readonly onActiveTabChange: (tab: BalanceDetailsTab) => void
  readonly walletCurrency?: string
  readonly canManageBilling?: boolean
}

const PAGE_SIZE_OPTIONS = [10, 20, 50] as const

function shiftLocalDays(base: Date, deltaDays: number): Date {
  return new Date(base.getFullYear(), base.getMonth(), base.getDate() + deltaDays)
}

function localIsoStartToUtc(iso?: string): string | undefined {
  if (!iso) return undefined
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  if (!match) return undefined
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 0, 0, 0, 0).toISOString()
}

function localIsoEndToUtc(iso?: string): string | undefined {
  if (!iso) return undefined
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  if (!match) return undefined
  const nextMidnight = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + 1)
  if (Number.isNaN(nextMidnight.getTime())) return undefined
  return new Date(nextMidnight.getTime() - 1).toISOString()
}

function buildDatePresets(m: Messages): DateRangePreset[] {
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const endIso = formatLocalIsoDate(today)
  const monthStartIso = formatLocalIsoDate(new Date(today.getFullYear(), today.getMonth(), 1))

  return [
    {
      label: m.billing_walletTransactions_timeWindows_last_7d(),
      range: { start: formatLocalIsoDate(shiftLocalDays(today, -6)), end: endIso },
    },
    {
      label: m.billing_walletTransactions_timeWindows_last_30d(),
      range: { start: formatLocalIsoDate(shiftLocalDays(today, -29)), end: endIso },
    },
    {
      label: m.billing_walletTransactions_timeWindows_last_90d(),
      range: { start: formatLocalIsoDate(shiftLocalDays(today, -89)), end: endIso },
    },
    {
      label: m.billing_walletTransactions_timeWindows_thisMonth(),
      range: { start: monthStartIso, end: endIso },
    },
  ]
}

export function WalletTransactionsDialog({
  open,
  onOpenChange,
  activeTab,
  onActiveTabChange,
  walletCurrency,
  canManageBilling,
}: WalletTransactionsDialogProps) {
  const m = useMessages()
  const { locale } = useLocale()
  const native = useNativePanel()
  const walletT = createWalletT(m)
  const router = useRouter()
  const { teamId } = useCurrentTeamId()
  const roleCanManageBilling = useCanManageBilling()
  const effectiveCanManageBilling = canManageBilling ?? roleCanManageBilling
  const emptyValue = '—'

  const [txCursor, setTxCursor] = useState<string | undefined>(undefined)
  const [txBeforeCursor, setTxBeforeCursor] = useState<string | undefined>(undefined)
  const [txCategory, setTxCategory] = useState<WalletTransactionCategory>('ALL')
  const [txDateRange, setTxDateRange] = useState<DateRangeValue | undefined>(undefined)
  const [txPageSize, setTxPageSize] = useState(10)
  const [promoPage, setPromoPage] = useState(1)
  const [promoPageSize, setPromoPageSize] = useState(10)

  const [prevTeamId, setPrevTeamId] = useState(teamId)
  if (prevTeamId !== teamId) {
    setPrevTeamId(teamId)
    setTxCursor(undefined)
    setTxBeforeCursor(undefined)
    setTxCategory('ALL')
    setTxDateRange(undefined)
    setPromoPage(1)
  }

  const [prevOpen, setPrevOpen] = useState(open)
  if (prevOpen !== open) {
    setPrevOpen(open)
    if (open) {
      setTxCursor(undefined)
      setTxBeforeCursor(undefined)
      setPromoPage(1)
    }
  }

  const txCategoryItems: { value: WalletTransactionCategory; label: string }[] = [
    { value: 'ALL', label: m.billing_walletTransactions_categories_all() },
    { value: 'TOPUP', label: m.billing_walletTransactions_categories_topup() },
    { value: 'PROMO', label: m.billing_walletTransactions_categories_promo() },
    { value: 'CHARGE', label: m.billing_walletTransactions_categories_charge() },
    { value: 'REFUND', label: m.billing_walletTransactions_categories_refund() },
  ]

  const txDatePresets = buildDatePresets(m)
  const txStartTime = localIsoStartToUtc(txDateRange?.start)
  const txEndTime = localIsoEndToUtc(txDateRange?.end ?? txDateRange?.start)

  const txQuery = useWalletTransactionsQuery({
    cursor: txCursor,
    beforeCursor: txBeforeCursor,
    pageSize: txPageSize,
    category: txCategory,
    startTime: txStartTime,
    endTime: txEndTime,
    enabled: open && activeTab === 'transactions',
  })

  const promoQuery = usePromoCreditsQuery(promoPage, promoPageSize, {
    enabled: open && activeTab === 'promo',
  })

  const txList = txQuery.data?.transactions ?? []
  const txFetching = txQuery.isFetching
  const txInitialLoading = txFetching && !txQuery.data
  const isTxPageSwitching = txFetching && Boolean(txQuery.data)
  const hasActiveTxFilters = txCategory !== 'ALL' || Boolean(txDateRange?.start)

  const promoList = promoQuery.data?.credits ?? []
  const promoTotal = Number(promoQuery.data?.total ?? 0)
  const promoFetching = promoQuery.isFetching
  const promoInitialLoading = promoFetching && !promoQuery.data
  const isPromoPageSwitching = promoFetching && Boolean(promoQuery.data)
  const promoTotalPages = Math.max(1, Math.ceil(promoTotal / Math.max(1, promoPageSize)))

  if (!promoFetching && promoTotal > 0 && promoPage > promoTotalPages) {
    setPromoPage(promoTotalPages)
  }

  function resetTxCursor() {
    setTxCursor(undefined)
    setTxBeforeCursor(undefined)
  }

  function handleCategoryChange(next: WalletTransactionCategory) {
    setTxCategory(next)
    resetTxCursor()
  }

  function handleDateRangeChange(next: DateRangeValue | undefined) {
    setTxDateRange(next)
    resetTxCursor()
  }

  function handleTxPageSizeChange(next: number) {
    setTxPageSize(next)
    resetTxCursor()
  }

  function handleTxNext() {
    const next = txQuery.data?.next_cursor?.trim()
    if (!next) return
    setTxCursor(next)
    setTxBeforeCursor(undefined)
  }

  function handleTxPrev() {
    const prev = txQuery.data?.prev_cursor?.trim()
    if (!prev) return
    setTxCursor(undefined)
    setTxBeforeCursor(prev)
  }

  function handleClearTxFilters() {
    resetTxCursor()
    setTxCategory('ALL')
    setTxDateRange(undefined)
  }

  function handleTabChange(next: string) {
    if (next === 'transactions' || next === 'promo') {
      onActiveTabChange(next)
    }
  }

  function handleOpenInvoice(invoiceNo: string) {
    onOpenChange(false)
    router.history.push(buildInvoiceDocumentPath(invoiceNo, { teamId }))
  }

  const transactionsPagination = {
    mode: 'cursor' as const, hasPrevious: Boolean(txQuery.data?.has_prev), hasNext: Boolean(txQuery.data?.has_more),
    onPrevious: handleTxPrev, onNext: handleTxNext,
    pageSize: txPageSize, pageSizeOptions: PAGE_SIZE_OPTIONS, onPageSizeChange: handleTxPageSizeChange,
    summary: txList.length ? String(txList.length) : undefined, disabled: txFetching || txQuery.isPaused,
  }
  const promoPagination = {
    mode: 'offset' as const, page: promoPage, pageSize: promoPageSize, pageSizeOptions: PAGE_SIZE_OPTIONS,
    total: promoTotal, onPageChange: setPromoPage, disabled: promoFetching || promoQuery.isPaused,
    onPageSizeChange(size: number) {
      setPromoPageSize(size)
      setPromoPage(1)
    },
  }

  if (native) {
    const transactions = activeTab === 'transactions'
    const query = transactions ? txQuery : promoQuery
    const failed = Boolean(query.error) || query.isPaused
    const loading = transactions ? txFetching : promoFetching
    const empty = transactions ? !txList.length : !promoList.length
    const retry = () => void query.refetch()
    const title = m.billing_walletTransactions_title()
    return (
      <NativePanel
        name="billing/transactions"
        title={title}
        loading={loading}
        onBack={() => onOpenChange(false)}
        groups={[
          settings.group(undefined,
            settings.choice('tab', title, activeTab, [
              { value: 'transactions', label: m.billing_walletTransactions_tabs_transactions() },
              { value: 'promo', label: m.billing_walletTransactions_tabs_promoCredits() },
            ], handleTabChange, { tabs: true }),
            transactions && settings.choice('category', m.billing_walletTransactions_filters_categoryLabel(),
              txCategory, txCategoryItems, handleCategoryChange),
            transactions && settings.dates('dates', m.usage_date(), txDateRange, txDatePresets, handleDateRangeChange, true),
            transactions && hasActiveTxFilters && settings.action('clear', m.billing_walletTransactions_clearFilters(),
              handleClearTxFilters)),
          failed && settings.group(undefined, settings.action('retry', m.common_retry(), retry,
            { description: query.isPaused ? m.chat_offlineError() : m.billing_loadFailed(), disabled: loading || query.isPaused })),
          !failed && !loading && empty && settings.group(undefined, settings.info(!transactions
            ? m.billing_promoCredits_empty() : hasActiveTxFilters
              ? m.billing_walletTransactions_filteredEmpty() : m.billing_walletTransactions_empty())),
          !failed && transactions && settings.group(undefined, ...txList.map(tx => {
            const value = (isWalletTransactionCredit(tx) ? '+' : '-') + formatMoney(tx.amount, walletCurrency)
            const invoiceNo = tx.invoice_no?.trim()
            const llmTokens = tx.llm_details
              ? m.billing_walletTransactions_llmTokens({
                  input: formatTokensCompact(tx.llm_details.input_tokens), output: formatTokensCompact(tx.llm_details.output_tokens),
                })
              : undefined
            const details = tx.llm_details
              ? (tx.llm_details.model ? `${tx.llm_details.model} (${llmTokens})` : llmTokens)
              : invoiceNo ? m.billing_walletTransactions_invoiceRef({ invoiceNo }) : tx.reason?.trim()
            const typeLabel = resolveWalletTransactionTypeLabel(tx, walletT)
            const label = isPromotionalWalletTransaction(tx)
              ? `${typeLabel} (${m.billing_walletTransactions_promoBadge()})`
              : typeLabel
            const description = [formatDateTimeSeconds(tx.occurred_at, { locale, m }), details].filter(Boolean).join('\n')
            return !tx.llm_details && invoiceNo && effectiveCanManageBilling
              ? settings.action(`open:${tx.wallet_txn_id}`, label, () => handleOpenInvoice(invoiceNo),
                  { value, description, disabled: isTxPageSwitching, tone: 'link' })
              : settings.info(label, description, { value })
          })),
          ...(!failed && !transactions ? promoList.map(credit => {
            const currency = credit.currency || walletCurrency
            const amounts = [credit.remaining_minor_units, credit.amount_minor_units].map(value => formatMoney(value, currency))
            return settings.group(undefined,
              settings.info(resolvePromoCreditOriginLabel(credit.origin, walletT), credit.reason?.trim(), {
                value: resolvePromoCreditStatusMeta(credit.status, walletT).label,
              }),
              settings.info(m.billing_promoCredits_colRemainingTotal(), undefined, { value: amounts.join(' / ') }),
              settings.info(m.billing_promoCredits_colGranted(), formatDateTimeSeconds(credit.granted_at, { locale, m })),
              settings.info(m.billing_promoCredits_colExpires(), credit.expires_at
                ? formatDateTimeSeconds(credit.expires_at, { locale, m }) : m.billing_promoCredits_never()))
          }) : []),
          !failed && !query.isPending && !empty && nativePagination(transactions ? transactionsPagination : promoPagination),
        ]}
      />
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        size="3xl"
        showClose
        className="flex max-h-[85dvh] flex-col overflow-hidden data-[nested]:max-h-[min(680px,calc(100dvh-5rem))]"
      >
        <DialogHeader className="pr-8">
          <DialogTitle>{m.billing_walletTransactions_title()}</DialogTitle>
          <DialogDescription>{m.billing_walletTransactions_description()}</DialogDescription>
        </DialogHeader>

        <div
          className="mt-4 flex min-h-0 flex-1 flex-col overflow-hidden"
          data-wallet-transactions-dialog=""
        >
          <Tabs
            value={activeTab}
            onValueChange={handleTabChange}
            className="flex min-h-0 flex-1 flex-col overflow-hidden"
          >
            <TabsList variant="underline" className="shrink-0">
              <TabsTrigger value="transactions" data-balance-tab="transactions">
                {m.billing_walletTransactions_tabs_transactions()}
              </TabsTrigger>
              <TabsTrigger value="promo" data-balance-tab="promo">
                {m.billing_walletTransactions_tabs_promoCredits()}
              </TabsTrigger>
            </TabsList>

            <TabsContent
              value="transactions"
              className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden pt-3"
              data-balance-panel="transactions"
            >
              <div
                className="flex shrink-0 flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between"
                data-tx-filter-toolbar=""
              >
                <div className="hidden sm:inline-flex" data-tx-category-filter="">
                  <SegmentedControl
                    label={m.billing_walletTransactions_filters_categoryLabel()}
                    size="sm"
                  >
                    {txCategoryItems.map((item) => (
                      <SegmentedItem
                        key={item.value}
                        active={txCategory === item.value}
                        onClick={() => handleCategoryChange(item.value)}
                      >
                        {item.label}
                      </SegmentedItem>
                    ))}
                  </SegmentedControl>
                </div>

                <div className="sm:hidden" data-tx-category-select="">
                  <Select
                    variant="field"
                    size="sm"
                    label={m.billing_walletTransactions_filters_categoryLabel()}
                    value={txCategory}
                    options={txCategoryItems}
                    onValueChange={handleCategoryChange}
                  />
                </div>

                <div className="w-full sm:w-auto sm:min-w-[210px]" data-tx-date-filter="">
                  <DateRangePicker
                    value={txDateRange}
                    onValueChange={handleDateRangeChange}
                    size="sm"
                    locale={locale}
                    presets={txDatePresets}
                    placeholder={m.billing_walletTransactions_timeWindows_all()}
                    clearLabel={m.billing_walletTransactions_clearDateRange()}
                    align="end"
                  />
                </div>
              </div>

              <DialogBody className="mt-0 min-h-0 flex-1" data-tx-scroll-body="">
                <Table bordered>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="hidden sm:table-cell">
                        {m.billing_colTime()}
                      </TableHead>
                      <TableHead>{m.billing_colType()}</TableHead>
                      <TableHead className="hidden sm:table-cell">
                        {m.billing_walletTransactions_colDetails()}
                      </TableHead>
                      <TableHead align="right">
                        {m.billing_walletTransactions_colAmount()}
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {txQuery.isPaused ? (
                      <TableEmpty colSpan={4}>{m.chat_offlineError()}</TableEmpty>
                    ) : txInitialLoading ? (
                      <TableEmpty colSpan={4} loading>
                        {m.common_loading()}
                      </TableEmpty>
                    ) : txQuery.error ? (
                      <TableEmpty colSpan={4} className="text-danger">
                        <div className="space-y-1">
                          <div>{m.billing_loadFailed()}</div>
                          <ErrorCorrelation error={txQuery.error} />
                        </div>
                      </TableEmpty>
                    ) : txList.length === 0 ? (
                      <TableEmpty colSpan={4}>
                        {hasActiveTxFilters ? (
                          <div className="flex flex-col items-center gap-1.5">
                            <span>{m.billing_walletTransactions_filteredEmpty()}</span>
                            <Button
                              type="button"
                              variant="ghost"
                              size="xs"
                              data-clear-tx-filters=""
                              onClick={handleClearTxFilters}
                            >
                              {m.billing_walletTransactions_clearFilters()}
                            </Button>
                          </div>
                        ) : (
                          m.billing_walletTransactions_empty()
                        )}
                      </TableEmpty>
                    ) : (
                      txList.map((tx) => {
                        const credit = isWalletTransactionCredit(tx)
                        const promo = isPromotionalWalletTransaction(tx)
                        const trimmedInvoiceNo = tx.invoice_no?.trim() ?? ''
                        return (
                          <TableRow
                            key={tx.wallet_txn_id}
                            className={cn(
                              'transition-opacity',
                              isTxPageSwitching && 'opacity-60',
                            )}
                          >
                            <TableCell className="hidden whitespace-nowrap text-ink-3 tabular-nums sm:table-cell">
                              {formatDateTimeSeconds(tx.occurred_at, { locale, m })}
                            </TableCell>
                            <TableCell>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-medium text-ink">
                                  {resolveWalletTransactionTypeLabel(tx, walletT)}
                                </span>
                                {promo && (
                                  <Badge variant="neutral" size="xs" data-promo-funding-badge="">
                                    {m.billing_walletTransactions_promoBadge()}
                                  </Badge>
                                )}
                              </div>

                              <div className="mt-1 space-y-0.5 text-[12.5px] text-ink-3 sm:hidden">
                                {tx.llm_details ? (
                                  <>
                                    <div className="font-medium text-ink">
                                      {tx.llm_details.model || emptyValue}
                                    </div>
                                    <div className="tabular-nums">
                                      {m.billing_walletTransactions_llmTokens({
                                        input: formatTokensCompact(tx.llm_details.input_tokens),
                                        output: formatTokensCompact(tx.llm_details.output_tokens),
                                      })}
                                    </div>
                                  </>
                                ) : trimmedInvoiceNo && effectiveCanManageBilling ? (
                                  <button
                                    type="button"
                                    className="text-accent tabular-nums underline-offset-4 hover:underline"
                                    data-wallet-tx-invoice-link-mobile=""
                                    onClick={() => handleOpenInvoice(trimmedInvoiceNo)}
                                  >
                                    {m.billing_walletTransactions_invoiceRef({
                                      invoiceNo: trimmedInvoiceNo,
                                    })}
                                  </button>
                                ) : trimmedInvoiceNo ? (
                                  <div className="tabular-nums" data-wallet-tx-invoice-text-mobile="">
                                    {m.billing_walletTransactions_invoiceRef({
                                      invoiceNo: trimmedInvoiceNo,
                                    })}
                                  </div>
                                ) : tx.reason?.trim() ? (
                                  <div>{tx.reason.trim()}</div>
                                ) : null}
                                <div className="tabular-nums">
                                  {formatDateTimeSeconds(tx.occurred_at, { locale, m })}
                                </div>
                              </div>
                            </TableCell>

                            <TableCell className="hidden text-ink-3 sm:table-cell">
                              {tx.llm_details ? (
                                <>
                                  <div className="font-medium text-ink">
                                    {tx.llm_details.model || emptyValue}
                                  </div>
                                  <div className="text-[12.5px] tabular-nums">
                                    {m.billing_walletTransactions_llmTokens({
                                      input: formatTokensCompact(tx.llm_details.input_tokens),
                                      output: formatTokensCompact(tx.llm_details.output_tokens),
                                    })}
                                  </div>
                                </>
                              ) : trimmedInvoiceNo && effectiveCanManageBilling ? (
                                <button
                                  type="button"
                                  className="text-accent tabular-nums underline-offset-4 hover:underline"
                                  data-wallet-tx-invoice-link=""
                                  onClick={() => handleOpenInvoice(trimmedInvoiceNo)}
                                >
                                  {m.billing_walletTransactions_invoiceRef({
                                    invoiceNo: trimmedInvoiceNo,
                                  })}
                                </button>
                              ) : trimmedInvoiceNo ? (
                                <span className="tabular-nums" data-wallet-tx-invoice-text="">
                                  {m.billing_walletTransactions_invoiceRef({
                                    invoiceNo: trimmedInvoiceNo,
                                  })}
                                </span>
                              ) : tx.reason?.trim() ? (
                                <span>{tx.reason.trim()}</span>
                              ) : (
                                <span>{emptyValue}</span>
                              )}
                            </TableCell>

                            <TableCell
                              numeric
                              className={cn(
                                'align-top whitespace-nowrap sm:align-middle',
                                credit ? 'font-medium text-status-ok' : 'text-ink',
                              )}
                            >
                              {credit ? '+' : '-'}
                              {formatMoney(tx.amount, walletCurrency)}
                            </TableCell>
                          </TableRow>
                        )
                      })
                    )}
                  </TableBody>
                </Table>
              </DialogBody>

              {(txList.length > 0 || Boolean(txQuery.data?.has_prev) || Boolean(txQuery.data?.has_more)) && (
                <TablePaginationBar {...transactionsPagination} className="shrink-0 px-0 pt-1 pb-0" />
              )}
            </TabsContent>

            <TabsContent
              value="promo"
              className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden pt-3"
              data-balance-panel="promo"
            >
              <DialogBody className="mt-0 min-h-0 flex-1" data-promo-scroll-body="">
                <Table bordered>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{m.billing_promoCredits_colSource()}</TableHead>
                      <TableHead className="hidden sm:table-cell">
                        {m.billing_promoCredits_colGranted()}
                      </TableHead>
                      <TableHead align="right">
                        {m.billing_promoCredits_colRemainingTotal()}
                      </TableHead>
                      <TableHead className="hidden sm:table-cell">
                        {m.billing_promoCredits_colExpires()}
                      </TableHead>
                      <TableHead className="hidden sm:table-cell">
                        {m.billing_promoCredits_colStatus()}
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {promoQuery.isPaused ? (
                      <TableEmpty colSpan={5}>{m.chat_offlineError()}</TableEmpty>
                    ) : promoInitialLoading ? (
                      <TableEmpty colSpan={5} loading>
                        {m.common_loading()}
                      </TableEmpty>
                    ) : promoQuery.error ? (
                      <TableEmpty colSpan={5} className="text-danger">
                        <div className="space-y-1">
                          <div>{m.billing_loadFailed()}</div>
                          <ErrorCorrelation error={promoQuery.error} />
                        </div>
                      </TableEmpty>
                    ) : promoList.length === 0 ? (
                      <TableEmpty colSpan={5}>{m.billing_promoCredits_empty()}</TableEmpty>
                    ) : (
                      promoList.map((credit) => {
                        const statusMeta = resolvePromoCreditStatusMeta(credit.status, walletT)
                        const creditCurrency = credit.currency || walletCurrency
                        return (
                          <TableRow
                            key={credit.block_id}
                            className={cn(
                              'transition-opacity',
                              isPromoPageSwitching && 'opacity-60',
                            )}
                          >
                            <TableCell>
                              <div className="font-medium text-ink">
                                {resolvePromoCreditOriginLabel(credit.origin, walletT)}
                              </div>
                              {credit.reason?.trim() && (
                                <div className="mt-0.5 text-[12.5px] text-ink-3">
                                  {credit.reason.trim()}
                                </div>
                              )}
                              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[12.5px] text-ink-3 sm:hidden">
                                <Badge variant={statusMeta.variant} size="xs">
                                  {statusMeta.label}
                                </Badge>
                                <span className="tabular-nums">
                                  {credit.expires_at
                                    ? formatDateTimeSeconds(credit.expires_at, { locale, m })
                                    : m.billing_promoCredits_never()}
                                </span>
                              </div>
                            </TableCell>

                            <TableCell className="hidden whitespace-nowrap text-ink-3 tabular-nums sm:table-cell">
                              {formatDateTimeSeconds(credit.granted_at, { locale, m })}
                            </TableCell>

                            <TableCell
                              numeric
                              className="align-top whitespace-nowrap sm:align-middle"
                            >
                              <span className="font-medium text-ink">
                                {formatMoney(credit.remaining_minor_units, creditCurrency)}
                              </span>
                              <span className="text-ink-3">
                                {' / '}
                                {formatMoney(credit.amount_minor_units, creditCurrency)}
                              </span>
                            </TableCell>

                            <TableCell className="hidden whitespace-nowrap text-ink-3 tabular-nums sm:table-cell">
                              {credit.expires_at
                                ? formatDateTimeSeconds(credit.expires_at, { locale, m })
                                : m.billing_promoCredits_never()}
                            </TableCell>

                            <TableCell className="hidden sm:table-cell">
                              <Badge variant={statusMeta.variant} size="sm">
                                {statusMeta.label}
                              </Badge>
                            </TableCell>
                          </TableRow>
                        )
                      })
                    )}
                  </TableBody>
                </Table>
              </DialogBody>

              {(promoList.length > 0 || promoTotal > 0) && (
                <TablePaginationBar {...promoPagination} className="shrink-0 px-0 pt-1 pb-0" />
              )}
            </TabsContent>
          </Tabs>
        </div>
      </DialogContent>
    </Dialog>
  )
}
