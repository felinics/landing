import { useRouter, useRouterState } from '@tanstack/react-router'
import {
  Button,
  CalloutBanner,
  InlineLoadingRow,
  SegmentedControl,
  SegmentedItem,
  TargetScope,
  useUiPageTarget,
} from '@memohai/ui'
import { ArrowLeft, Pencil, Printer } from 'lucide-react'
import { useEffect, useState } from 'react'
import {
  BILLING_PAGE_PATH,
  extractEditableInvoiceProfile,
  hasApiErrorCorrelation,
  setCurrentTeamId,
  shortInvoiceNumber,
  useBillingProfileQuery,
  useCanManageBilling,
  useCurrentTeamId,
  useInvoiceDocumentQuery,
  useTeamsQuery,
  useWorkspaceSessionKey,
} from '@/data'
import { printPage } from '@/infra/browser-host'
import { useMessages } from '@/infra/i18n'
import { ErrorCorrelation } from '@/shared/errors'
import { BillingProfileDialog } from '../components/BillingProfileDialog'
import { resolveBillingErrorMessage } from '../utils'
import { InvoicePaperSheet } from './InvoicePaperSheet'

export interface InvoiceDetailPageProps {
  readonly invoiceNo?: string
}

const INVOICE_PRINT_STYLE_CSS = `
@page {
  size: A4;
  margin: 0;
}

@media print {
  :root {
    color-scheme: light;
  }

  .doc-no-print {
    display: none !important;
  }

  .doc-sheet-bg {
    min-height: 0 !important;
    padding: 0 !important;
    background-color: white !important;
    color: black !important;
  }

  .doc-paper {
    box-sizing: border-box !important;
    width: 100% !important;
    max-width: none !important;
    margin: 0 !important;
    padding: 14mm !important;
    border: 0 !important;
    border-radius: 0 !important;
    background-color: white !important;
    color: black !important;
    box-shadow: none !important;
  }

  .doc-paper * {
    color: inherit;
  }

  .doc-muted {
    color: GrayText !important;
  }

  .doc-rule-heavy,
  .doc-rule-medium {
    border-color: black !important;
  }

  .doc-rule {
    border-color: color-mix(in srgb, black 14%, white) !important;
  }

  .doc-avoid-break {
    break-inside: avoid;
    page-break-inside: avoid;
  }
}
`

function readInvoiceNoFromPath(pathname: string): string {
  const match = /\/billing\/invoices\/([^/?#]+)/i.exec(pathname)
  if (!match?.[1]) return ''
  try {
    return decodeURIComponent(match[1]).trim()
  } catch {
    return match[1].trim()
  }
}

export function InvoiceDetailPage({ invoiceNo: propInvoiceNo }: InvoiceDetailPageProps = {}) {
  const pageTarget = useUiPageTarget('billing.invoice')
  const m = useMessages()
  const router = useRouter()
  const location = useRouterState({
    select: (state) => ({
      pathname: state.location.pathname,
      searchStr: state.location.searchStr,
    }),
  })
  const { teamId: currentTeamId } = useCurrentTeamId()
  const teamsQuery = useTeamsQuery()

  const searchParams = new URLSearchParams(
    location.searchStr.startsWith('?') ? location.searchStr.slice(1) : location.searchStr,
  )
  const invoiceNo = propInvoiceNo?.trim() || readInvoiceNoFromPath(location.pathname)
  const queryTeamId = (searchParams.get('team_id') ?? '').trim()
  const tabParam = (searchParams.get('tab') ?? '').trim().toLowerCase()

  const [latchedTeam, setLatchedTeam] = useState(() => ({
    invoiceNo,
    teamId: queryTeamId || currentTeamId,
  }))
  const effectiveTeamId =
    latchedTeam.invoiceNo !== invoiceNo
      ? (queryTeamId || currentTeamId)
      : (queryTeamId || latchedTeam.teamId || currentTeamId)
  if (latchedTeam.invoiceNo !== invoiceNo || latchedTeam.teamId !== effectiveTeamId) {
    setLatchedTeam({ invoiceNo, teamId: effectiveTeamId })
  }
  const canManageBilling = useCanManageBilling(effectiveTeamId)

  useEffect(() => {
    if (!queryTeamId || currentTeamId !== queryTeamId) return
    const nextParams = new URLSearchParams(
      location.searchStr.startsWith('?') ? location.searchStr.slice(1) : location.searchStr,
    )
    if (!nextParams.has('team_id')) return
    nextParams.delete('team_id')
    const qs = nextParams.toString()
    router.history.replace(qs ? `${location.pathname}?${qs}` : location.pathname)
  }, [currentTeamId, location.pathname, location.searchStr, queryTeamId, router])

  const docQuery = useInvoiceDocumentQuery(invoiceNo, {
    teamId: effectiveTeamId,
    enabled: canManageBilling,
  })
  const docData = canManageBilling ? docQuery.data : undefined
  const initialLoading = docQuery.isPending && !docData
  const docError = docQuery.error
  const loadErrorMessage = docError
    ? resolveBillingErrorMessage(docError, m.billing_loadFailed())
    : ''

  const invoice = docData?.invoice ?? null

  const postedReceipts = (docData?.receipts ?? []).filter(
    (item) => !item.status || item.status === 'RECEIPT_STATUS_POSTED',
  )
  const primaryReceiptNumber = (postedReceipts[0]?.receipt_no ?? '').trim() || '—'

  const effectiveView: 'invoice' | 'receipt' =
    tabParam === 'receipt' && postedReceipts.length > 0 ? 'receipt' : 'invoice'
  const isReceiptView = effectiveView === 'receipt'

  const matchedTeam = (teamsQuery.data ?? []).find((item) => item.team_id === effectiveTeamId)
  const fallbackBuyerName =
    (docData?.team_display_name ?? '').trim() || matchedTeam?.name?.trim() || ''

  const canEditBuyerInfo = Boolean(
    canManageBilling
    && invoice
    && invoice.source !== 'STRIPE'
    && invoice.status !== 'INVOICE_STATUS_VOID'
    && invoice.status !== 'INVOICE_STATUS_DRAFT',
  )

  const workspaceProfileQuery = useBillingProfileQuery({
    teamId: effectiveTeamId,
    enabled: canEditBuyerInfo,
  })

  const workspace = useWorkspaceSessionKey()
  const target = JSON.stringify([workspace, effectiveTeamId, invoiceNo])
  const [editing, setEditing] = useState('')
  if (editing && (editing !== target || !canEditBuyerInfo)) setEditing('')

  const editableInitialProfile = extractEditableInvoiceProfile(
    invoice,
    workspaceProfileQuery.data?.profile,
  )

  function handleSelectView(next: 'invoice' | 'receipt') {
    const nextParams = new URLSearchParams(
      location.searchStr.startsWith('?') ? location.searchStr.slice(1) : location.searchStr,
    )
    if (next === 'receipt') {
      nextParams.set('tab', 'receipt')
    } else {
      nextParams.delete('tab')
    }
    const qs = nextParams.toString()
    router.history.replace(qs ? `${location.pathname}?${qs}` : location.pathname)
  }

  function handleBackToBilling() {
    const targetTeamId = (invoice?.team_id ?? '').trim() || effectiveTeamId
    if (targetTeamId && targetTeamId !== currentTeamId) {
      if ((teamsQuery.data ?? []).some((item) => item.team_id === targetTeamId)) {
        setCurrentTeamId(targetTeamId)
      }
      router.history.push(`/?team_id=${encodeURIComponent(targetTeamId)}#settings/billing`)
      return
    }
    router.history.push(BILLING_PAGE_PATH)
  }

  function handlePrint() {
    if (!invoice) return
    const invoiceNumber = shortInvoiceNumber(invoice)
    const docNum =
      isReceiptView && primaryReceiptNumber !== '—' ? primaryReceiptNumber : invoiceNumber
    printPage({
      title: `${docNum} - Memoh ${isReceiptView ? 'Receipt' : 'Invoice'}`,
      pageStyleCss: INVOICE_PRINT_STYLE_CSS,
    })
  }

  return (
    <TargetScope prefix="billing.invoice">
      <div {...pageTarget} className="doc-sheet-bg relative min-h-dvh bg-rail px-4 py-6 text-ink sm:px-6 sm:py-10">
        <div
          data-desktop-drag-strip=""
          aria-hidden="true"
          className="doc-no-print pointer-events-none absolute inset-x-0 top-0 h-10 print:hidden"
        />
        <div className="doc-no-print relative z-10 mx-auto mb-6 flex w-full max-w-[54rem] flex-wrap items-center justify-between gap-3 [-webkit-app-region:no-drag] print:hidden">
          <div className="ml-[var(--desktop-traffic-light-inset,0px)] flex flex-wrap items-center gap-3">
            <Button
              variant="ghost"
              size="sm"
              leadingIcon={<ArrowLeft size={14} strokeWidth={1.75} aria-hidden="true" />}
              data-doc-back=""
              onClick={handleBackToBilling}
            >
              {m.billing_document_backToBilling()}
            </Button>

            {postedReceipts.length > 0 ? (
              <div data-doc-tab-switcher="">
                <SegmentedControl label={m.billing_document_viewSwitcherLabel()} size="sm">
                  <SegmentedItem
                    active={effectiveView === 'invoice'}
                    onClick={() => handleSelectView('invoice')}
                  >
                    {m.billing_document_tabInvoice()}
                  </SegmentedItem>
                  <SegmentedItem
                    active={effectiveView === 'receipt'}
                    onClick={() => handleSelectView('receipt')}
                  >
                    {m.billing_document_tabReceipt()}
                  </SegmentedItem>
                </SegmentedControl>
              </div>
            ) : null}
          </div>

          {invoice ? (
            <div className="flex flex-wrap items-center gap-2">
              {canEditBuyerInfo && workspaceProfileQuery.error ? (
                <Button
                  variant="secondary"
                  size="sm"
                  title={m.billing_billingProfile_loadFailed()}
                  loading={workspaceProfileQuery.isFetching}
                  onClick={() => void workspaceProfileQuery.refetch()}
                >
                  {m.common_retry()}
                </Button>
              ) : canEditBuyerInfo ? (
                <Button
                  variant="secondary"
                  size="sm"
                  leadingIcon={<Pencil size={13.5} strokeWidth={1.75} aria-hidden="true" />}
                  data-doc-edit-buyer=""
                  disabled={!workspace || workspaceProfileQuery.isFetching || !workspaceProfileQuery.data?.profile}
                  onClick={() => setEditing(target)}
                >
                  {m.billing_document_editBuyerAction()}
                </Button>
              ) : null}

              <Button
                variant="primary"
                size="sm"
                leadingIcon={<Printer size={13.5} strokeWidth={1.75} aria-hidden="true" />}
                data-doc-print=""
                onClick={handlePrint}
              >
                {m.billing_document_printDownloadAction()}
              </Button>
            </div>
          ) : null}
        </div>

        {!canManageBilling ? (
          <div className="mx-auto w-full max-w-[54rem]" data-doc-forbidden="">
            <CalloutBanner tone="neutral" title={m.errors_FINANCE_FORBIDDEN()} />
          </div>
        ) : initialLoading ? (
          <div className="mx-auto w-full max-w-[54rem] rounded-none border border-card-border bg-surface p-8 sm:p-14">
            <InlineLoadingRow>{m.common_loading()}</InlineLoadingRow>
          </div>
        ) : docError ? (
          <div className="mx-auto w-full max-w-[54rem]">
            <CalloutBanner
              tone="danger"
              title={m.billing_document_loadFailedTitle()}
              description={loadErrorMessage}
              details={
                hasApiErrorCorrelation(docError) ? <ErrorCorrelation error={docError} /> : undefined
              }
              action={
                <Button variant="secondary" size="sm" onClick={() => void docQuery.refetch()}>
                  {m.common_retry()}
                </Button>
              }
            />
          </div>
        ) : invoice ? (
          <InvoicePaperSheet
            invoice={invoice}
            view={effectiveView}
            lines={docData?.lines ?? []}
            postedReceipts={postedReceipts}
            creditNotes={docData?.credit_notes ?? []}
            refunds={docData?.refunds ?? []}
            fallbackBuyerName={fallbackBuyerName}
          />
        ) : null}

        {invoice && canEditBuyerInfo ? (
          <BillingProfileDialog
            open={editing === target}
            onOpenChange={(open) => setEditing(open ? target : '')}
            workspace={workspace}
            profileUpdatedAt={workspaceProfileQuery.data?.profile?.updated_at}
            invoiceUpdatedAt={invoice.updated_at}
            mode="invoice"
            invoiceNo={invoice.invoice_no || invoiceNo}
            teamId={effectiveTeamId}
            initialProfile={editableInitialProfile}
            teamDisplayName={docData?.team_display_name || ''}
          />
        ) : null}
      </div>
    </TargetScope>
  )
}
