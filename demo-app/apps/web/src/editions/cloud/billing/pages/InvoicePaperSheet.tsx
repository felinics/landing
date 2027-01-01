import { Badge } from '@memohai/ui'
import {
  canonicalEnglishPaperT,
  formatCreditNoteCode,
  formatDocumentDate,
  formatMoney,
  formatMoneyWithCode,
  formatPostalAddressLines,
  isStatutoryTaxInvoice,
  outstandingInvoiceMinor,
  resolveInvoiceHeadlineStatement,
  resolveInvoiceItemizedDiscounts,
  resolveInvoiceLineDescription,
  resolveInvoiceStatusMeta,
  resolveReceiptPaymentMethodDisplay,
  shortInvoiceNumber,
  type InvoiceCreditNoteItem,
  type InvoiceDocument,
  type InvoiceLineItem,
  type InvoiceReceiptItem,
  type InvoiceRefundItem,
} from '@/data'

export interface InvoicePaperSheetProps {
  readonly invoice: InvoiceDocument
  readonly view: 'invoice' | 'receipt'
  readonly lines?: readonly InvoiceLineItem[]
  readonly postedReceipts?: readonly InvoiceReceiptItem[]
  readonly creditNotes?: readonly InvoiceCreditNoteItem[]
  readonly refunds?: readonly InvoiceRefundItem[]
  readonly fallbackBuyerName?: string
}

function receiptDisplayNumber(receipt: InvoiceReceiptItem | null): string {
  return (receipt?.receipt_no ?? '').trim() || '—'
}

export function InvoicePaperSheet({
  invoice,
  view,
  lines = [],
  postedReceipts = [],
  creditNotes = [],
  refunds = [],
  fallbackBuyerName = '',
}: InvoicePaperSheetProps) {
  const isReceiptView = view === 'receipt'
  const seller = invoice.seller ?? null
  const currencyCode = (invoice.currency || 'USD').trim().toUpperCase()
  const primaryReceipt = postedReceipts[0] ?? null

  const documentHeading = isReceiptView
    ? 'Receipt'
    : isStatutoryTaxInvoice(invoice)
      ? 'Tax Invoice'
      : 'Invoice'

  const invoiceNumber = shortInvoiceNumber(invoice)
  const primaryReceiptNumber = receiptDisplayNumber(primaryReceipt)

  const receiptPaidTotalMinor = (() => {
    const sum = postedReceipts.reduce(
      (acc, item) => acc + Math.max(0, Number(item.amount ?? 0)),
      0,
    )
    return sum > 0 ? sum : Math.max(0, Number(invoice.paid_amount ?? 0))
  })()

  const statusMeta = resolveInvoiceStatusMeta(invoice, canonicalEnglishPaperT)

  const sellerBrandName = (seller?.brand_name || 'Memoh').trim()
  const sellerLegalName = (
    seller?.legal_name
    || seller?.brand_name
    || 'MEMOH AI PTE. LTD.'
  ).trim()

  const sellerAddressLines = formatPostalAddressLines(
    {
      line1: seller?.address_line1,
      line2: seller?.address_line2,
      city: seller?.city,
      region: seller?.region,
      postal_code: seller?.postal_code,
      country_code: seller?.country_code,
    },
    'en',
  )

  const buyerDisplayName = (() => {
    const fromAddr = (invoice.billing_address?.name ?? '').trim()
    if (fromAddr) return fromAddr
    const fromTax = (invoice.buyer_tax_info?.legal_name ?? '').trim()
    if (fromTax) return fromTax
    return fallbackBuyerName.trim() || '—'
  })()

  const buyerAddressLines = formatPostalAddressLines(invoice.billing_address, 'en')

  const buyerTaxLine = (() => {
    const tax = invoice.buyer_tax_info
    const id = (tax?.tax_id ?? '').trim()
    if (!id) return ''
    const type = (tax?.tax_type ?? '').trim()
    return type && type !== 'OTHER' ? `${type}: ${id}` : `Tax ID: ${id}`
  })()

  const subtotalMinor =
    invoice.subtotal_amount !== undefined && invoice.subtotal_amount !== null
      ? Math.max(0, Number(invoice.subtotal_amount))
      : lines.reduce((acc, line) => acc + Math.max(0, Number(line.line_amount ?? 0)), 0)

  const discountMinor = Math.max(0, Number(invoice.discount_amount ?? 0))
  const creditAppliedMinor = Math.max(0, Number(invoice.credit_applied_amount ?? 0))
  const taxMinor = Math.max(0, Number(invoice.tax_amount ?? 0))
  const showTaxRow = taxMinor > 0 || Boolean(seller?.tax_id?.trim())
  const totalMinor = Math.max(0, Number(invoice.total_amount ?? 0))
  const paidMinor = Math.max(0, Number(invoice.paid_amount ?? 0))
  const refundedMinor = Math.max(0, Number(invoice.refunded_amount ?? 0))
  const amountDueMinor = outstandingInvoiceMinor(invoice)

  const headlineStatement = resolveInvoiceHeadlineStatement({
    invoice,
    isReceiptView,
    statusState: statusMeta.state,
    currencyCode,
    amountDueMinor,
    refundedMinor,
    receiptPaidTotalMinor,
    primaryReceiptReceivedAt: primaryReceipt?.received_at,
  })

  const itemizedDiscounts = resolveInvoiceItemizedDiscounts(invoice)

  const creditNoteNumbersLabel = creditNotes
    .map((cn) => formatCreditNoteCode(cn.credit_note_id))
    .filter(Boolean)
    .join(', ')

  const succeededRefunds = refunds.filter(
    (refItem) => !refItem.status || refItem.status === 'REFUND_STATUS_SUCCEEDED',
  )

  const footerReferenceCode = isReceiptView
    ? `${primaryReceiptNumber} / ${invoiceNumber} / ${currencyCode}`
    : `${invoiceNumber} / ${currencyCode}`

  const kickerClass =
    'doc-muted text-[0.6875rem] leading-[1.35] font-semibold tracking-[0.08em] uppercase text-ink-3'

  return (
    <article
      className="doc-paper mx-auto w-full max-w-[54rem] space-y-8 rounded-none border border-card-border bg-surface p-8 text-ink sm:p-14"
      data-doc-view={view}
      data-invoice-status={statusMeta.state}
      lang="en"
      data-invoice-paper=""
    >
      <header className="doc-avoid-break grid grid-cols-1 items-baseline gap-4 sm:grid-cols-4 sm:gap-x-8">
        <div className="sm:col-span-3">
          <h1
            className="text-[2rem] leading-[1.08] font-semibold tracking-[-0.03em] text-ink"
            data-doc-heading=""
          >
            {documentHeading}
          </h1>
        </div>

        <div className="sm:col-span-1 sm:justify-self-end" data-doc-brand="">
          <span className="doc-muted text-[17px] font-semibold tracking-tight text-ink-2">
            {sellerBrandName}
          </span>
        </div>
      </header>

      <section className="doc-avoid-break" data-doc-meta="">
        <dl className="grid w-fit grid-cols-[auto_1fr] items-baseline gap-x-6 gap-y-1 text-[13px] leading-relaxed">
          {isReceiptView ? (
            <>
              <dt className="font-semibold text-ink">Invoice number</dt>
              <dd className="text-ink tabular-nums" data-doc-invoice-no="">
                {invoiceNumber}
              </dd>

              <dt className="font-semibold text-ink">Receipt number</dt>
              <dd className="text-ink tabular-nums" data-doc-receipt-no="">
                {primaryReceiptNumber}
              </dd>

              <dt className="font-semibold text-ink">Date paid</dt>
              <dd className="text-ink tabular-nums">
                {formatDocumentDate(primaryReceipt?.received_at || invoice.paid_at) || '—'}
              </dd>
            </>
          ) : (
            <>
              <dt className="font-semibold text-ink">Invoice number</dt>
              <dd className="text-ink tabular-nums" data-doc-invoice-no="">
                {invoiceNumber}
              </dd>

              <dt className="font-semibold text-ink">Date of issue</dt>
              <dd className="text-ink tabular-nums">
                {formatDocumentDate(invoice.issued_at || invoice.created_at) || '—'}
              </dd>

              <dt className="font-semibold text-ink">Date due</dt>
              <dd className="text-ink tabular-nums" data-doc-date-due="">
                {formatDocumentDate(invoice.due_at || invoice.issued_at || invoice.created_at)
                  || '—'}
              </dd>
            </>
          )}

          <dt className="font-semibold text-ink">Status</dt>
          <dd data-doc-status={statusMeta.state}>
            <Badge variant={statusMeta.variant} size="xs">
              {statusMeta.label}
            </Badge>
          </dd>
        </dl>
      </section>

      <section className="doc-avoid-break grid grid-cols-1 gap-x-8 gap-y-6 sm:grid-cols-4">
        <div className="space-y-1 text-[13px] leading-relaxed sm:col-span-2" data-doc-seller="">
          <p className="text-[14px] font-semibold text-ink">{sellerLegalName}</p>
          {sellerAddressLines.map((line, idx) => (
            <p key={`seller-addr-${idx}`} className="doc-muted text-ink-2">
              {line}
            </p>
          ))}
          {seller?.registration_no ? (
            <p className="doc-muted text-ink-2 tabular-nums">
              {`${seller.registration_label || 'Registration No.'}: ${seller.registration_no}`}
            </p>
          ) : null}
          {seller?.tax_id ? (
            <p className="doc-muted text-ink-2 tabular-nums">
              {`${seller.tax_id_label || 'Tax ID'}: ${seller.tax_id}`}
            </p>
          ) : null}
          {seller?.support_email ? (
            <p className="doc-muted text-ink-2">{seller.support_email}</p>
          ) : null}
          {seller?.website ? <p className="doc-muted text-ink-2">{seller.website}</p> : null}
        </div>

        <div className="space-y-1 text-[13px] leading-relaxed sm:col-span-2" data-doc-buyer="">
          <h2 className="text-[14px] font-semibold text-ink">Bill to</h2>
          <p className="text-ink">{buyerDisplayName}</p>
          {buyerAddressLines.map((line, idx) => (
            <p key={`buyer-addr-${idx}`} className="doc-muted text-ink-2">
              {line}
            </p>
          ))}
          {buyerTaxLine ? (
            <p className="doc-muted text-ink-2 tabular-nums">{buyerTaxLine}</p>
          ) : null}
          {invoice.billing_address?.email ? (
            <p className="doc-muted text-ink-2">{invoice.billing_address.email}</p>
          ) : null}
        </div>
      </section>

      <section className="doc-avoid-break pt-1" data-doc-headline="">
        <p className="text-[1.25rem] leading-[1.3] font-semibold tracking-[-0.02em] text-ink tabular-nums">
          {headlineStatement}
        </p>
      </section>

      <section className="space-y-4">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] table-fixed border-collapse text-left text-[13.5px]">
            <colgroup>
              <col className="w-1/2" />
              <col className="w-[14%]" />
              <col className="w-[18%]" />
              <col className="w-[18%]" />
            </colgroup>
            <thead>
              <tr className="doc-rule-medium border-b border-ink">
                <th className={`${kickerClass} py-2.5 pr-4`}>Description</th>
                <th className={`${kickerClass} px-2 py-2.5 text-right`}>Qty</th>
                <th className={`${kickerClass} px-2 py-2.5 text-right`}>Unit price</th>
                <th className={`${kickerClass} py-2.5 pl-4 text-right`}>
                  {`Amount (${currencyCode})`}
                </th>
              </tr>
            </thead>
            <tbody>
              {lines.map((line) => (
                <tr
                  key={line.invoice_line_id}
                  className="doc-rule border-b border-line align-top"
                >
                  <td className="py-3.5 pr-4">
                    <div className="font-medium text-ink">
                      {resolveInvoiceLineDescription(line, invoice, canonicalEnglishPaperT)}
                    </div>
                    {line.period_start && line.period_end ? (
                      <div className="doc-muted mt-0.5 text-[12.5px] text-ink-2 tabular-nums">
                        {`${formatDocumentDate(line.period_start)} – ${formatDocumentDate(line.period_end)}`}
                      </div>
                    ) : null}
                  </td>
                  <td className="px-2 py-3.5 text-right text-ink tabular-nums">
                    {line.quantity ?? 1}
                  </td>
                  <td className="px-2 py-3.5 text-right text-ink tabular-nums">
                    {formatMoney(line.unit_amount ?? line.line_amount ?? 0, currencyCode)}
                  </td>
                  <td className="py-3.5 pl-4 text-right font-medium text-ink tabular-nums">
                    {formatMoney(line.line_amount ?? 0, currencyCode)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="doc-avoid-break grid grid-cols-1 pt-2 sm:grid-cols-4 sm:gap-x-8">
          <div className="space-y-2 text-[13px] sm:col-span-2 sm:col-start-3" data-doc-totals="">
            <div className="flex items-baseline justify-between gap-4">
              <span className="doc-muted text-ink-2">Subtotal</span>
              <span className="text-ink tabular-nums">
                {formatMoney(subtotalMinor, currencyCode)}
              </span>
            </div>

            {itemizedDiscounts.length > 0 ? (
              itemizedDiscounts.map((disc, idx) => (
                <div
                  key={disc.id || `disc-${idx}`}
                  className="flex items-baseline justify-between gap-4"
                >
                  <span className="doc-muted text-ink-2">{disc.label}</span>
                  <span className="text-ink tabular-nums">
                    {`-${formatMoney(disc.amountMinor, currencyCode)}`}
                  </span>
                </div>
              ))
            ) : discountMinor > 0 ? (
              <div className="flex items-baseline justify-between gap-4">
                <span className="doc-muted text-ink-2">Discount</span>
                <span className="text-ink tabular-nums">
                  {`-${formatMoney(discountMinor, currencyCode)}`}
                </span>
              </div>
            ) : null}

            {showTaxRow ? (
              <div className="flex items-baseline justify-between gap-4" data-doc-tax-row="">
                <span className="doc-muted text-ink-2">{taxMinor > 0 ? 'Tax' : 'Tax (0%)'}</span>
                <span className="text-ink tabular-nums">
                  {formatMoney(taxMinor, currencyCode)}
                </span>
              </div>
            ) : null}

            <div
              className="doc-rule flex items-baseline justify-between gap-4 border-t border-line pt-2 text-[14px] font-semibold text-ink"
              data-doc-total-row=""
            >
              <span>Total</span>
              <span className="tabular-nums">{formatMoneyWithCode(totalMinor, currencyCode)}</span>
            </div>

            {creditAppliedMinor > 0 ? (
              <div
                className="flex items-baseline justify-between gap-4"
                data-doc-prorated-credit=""
              >
                <span className="doc-muted text-ink-2">Prorated credit</span>
                <span className="text-ink tabular-nums">
                  {`-${formatMoney(creditAppliedMinor, currencyCode)}`}
                </span>
              </div>
            ) : null}

            {!isReceiptView ? (
              <>
                {paidMinor > 0 ? (
                  <div className="flex items-baseline justify-between gap-4">
                    <span className="doc-muted text-ink-2">Amount paid</span>
                    <span className="text-ink tabular-nums">
                      {`-${formatMoney(paidMinor, currencyCode)}`}
                    </span>
                  </div>
                ) : null}

                {refundedMinor > 0 ? (
                  <div className="flex items-baseline justify-between gap-4">
                    <span className="doc-muted text-ink-2">
                      {creditNoteNumbersLabel
                        ? `Amount refunded (${creditNoteNumbersLabel})`
                        : 'Amount refunded'}
                    </span>
                    <span className="text-ink tabular-nums">
                      {formatMoney(refundedMinor, currencyCode)}
                    </span>
                  </div>
                ) : null}

                <div className="doc-rule-heavy flex items-baseline justify-between gap-4 border-t-2 border-ink pt-2.5 text-[16px] font-semibold text-ink">
                  <span>Amount due</span>
                  <span className="tabular-nums" data-doc-amount-due="">
                    {formatMoneyWithCode(amountDueMinor, currencyCode)}
                  </span>
                </div>
              </>
            ) : (
              <>
                <div className="doc-rule-heavy flex items-baseline justify-between gap-4 border-t-2 border-ink pt-2.5 text-[16px] font-semibold text-ink">
                  <span>Amount paid</span>
                  <span className="tabular-nums" data-doc-receipt-paid="">
                    {formatMoneyWithCode(receiptPaidTotalMinor, currencyCode)}
                  </span>
                </div>

                {refundedMinor > 0 ? (
                  <>
                    <div className="flex items-baseline justify-between gap-4">
                      <span className="doc-muted text-ink-2">
                        {creditNoteNumbersLabel
                          ? `Less: Refunded (${creditNoteNumbersLabel})`
                          : 'Less: Refunded'}
                      </span>
                      <span className="text-ink tabular-nums">
                        {`-${formatMoney(refundedMinor, currencyCode)}`}
                      </span>
                    </div>

                    <div className="doc-rule flex items-baseline justify-between gap-4 border-t border-line pt-2 text-[14px] font-semibold text-ink">
                      <span>Net amount paid</span>
                      <span className="tabular-nums" data-doc-net-paid="">
                        {formatMoneyWithCode(
                          Math.max(0, receiptPaidTotalMinor - refundedMinor),
                          currencyCode,
                        )}
                      </span>
                    </div>
                  </>
                ) : null}
              </>
            )}
          </div>
        </div>
      </section>

      {isReceiptView && postedReceipts.length > 0 ? (
        <section className="doc-avoid-break space-y-2.5 pt-2" data-doc-payment-history="">
          <h2 className="text-[14px] font-semibold text-ink">Payment history</h2>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-[13px]">
              <thead>
                <tr className="doc-rule-medium border-b border-ink">
                  <th className={`${kickerClass} py-2 pr-4 whitespace-nowrap`}>Payment method</th>
                  <th className={`${kickerClass} px-3 py-2 whitespace-nowrap`}>Date</th>
                  <th className={`${kickerClass} px-3 py-2 text-right whitespace-nowrap`}>
                    Amount paid
                  </th>
                  <th className={`${kickerClass} py-2 pl-4 text-right whitespace-nowrap`}>
                    Receipt number
                  </th>
                </tr>
              </thead>
              <tbody>
                {postedReceipts.map((rcp) => (
                  <tr key={rcp.receipt_id} className="doc-rule border-b border-line">
                    <td className="py-2.5 pr-4 whitespace-nowrap text-ink">
                      {resolveReceiptPaymentMethodDisplay(rcp, canonicalEnglishPaperT)}
                    </td>
                    <td className="doc-muted px-3 py-2.5 whitespace-nowrap text-ink-2 tabular-nums">
                      {formatDocumentDate(rcp.received_at || invoice.paid_at) || '—'}
                    </td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap text-ink tabular-nums">
                      {formatMoney(rcp.amount ?? 0, rcp.currency || currencyCode)}
                    </td>
                    <td className="py-2.5 pl-4 text-right whitespace-nowrap text-ink tabular-nums">
                      {receiptDisplayNumber(rcp)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {creditNotes.length > 0 || succeededRefunds.length > 0 ? (
        <section className="doc-avoid-break space-y-2.5 pt-2" data-doc-refunds="">
          <h2 className={kickerClass}>Credit notes &amp; refunds</h2>

          <div className="doc-rule-medium border-t border-ink text-[13px]">
            {creditNotes.map((cn, idx) => {
              const code = formatCreditNoteCode(cn.credit_note_id)
              return (
                <div
                  key={cn.credit_note_id || `cn-${idx}`}
                  className="doc-rule flex flex-wrap items-center justify-between gap-3 border-b border-line py-2.5"
                >
                  <div>
                    <span className="font-medium text-ink tabular-nums">
                      {code ? `Credit note ${code}` : 'Credit note'}
                    </span>
                    {cn.reason ? (
                      <span className="doc-muted ml-2 text-ink-2">{`— ${cn.reason}`}</span>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-4 tabular-nums">
                    {cn.created_at ? (
                      <span className="doc-muted text-ink-2">
                        {formatDocumentDate(cn.created_at)}
                      </span>
                    ) : null}
                    <span className="font-medium text-ink">
                      {formatMoneyWithCode(cn.amount ?? 0, currencyCode)}
                    </span>
                  </div>
                </div>
              )
            })}

            {succeededRefunds.map((refItem) => (
              <div
                key={refItem.refund_id}
                className="doc-rule flex flex-wrap items-center justify-between gap-3 border-b border-line py-2.5"
              >
                <span className="font-medium text-ink">Refund issued</span>
                <div className="flex items-center gap-4 tabular-nums">
                  {refItem.succeeded_at ? (
                    <span className="doc-muted text-ink-2">
                      {formatDocumentDate(refItem.succeeded_at)}
                    </span>
                  ) : null}
                  <span className="font-medium text-ink">
                    {formatMoneyWithCode(refItem.amount ?? 0, refItem.currency || currencyCode)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <footer
        className="doc-avoid-break doc-rule grid grid-cols-1 gap-4 border-t border-line pt-5 text-[13px] text-ink-2 sm:grid-cols-4 sm:gap-x-8"
        data-doc-footer=""
      >
        <div className="space-y-1 sm:col-span-3">
          {seller?.invoice_footer_note ? (
            <p className="doc-muted">{seller.invoice_footer_note}</p>
          ) : null}
          {seller?.support_email ? (
            <p className="doc-muted">{`Questions? Contact ${seller.support_email}`}</p>
          ) : null}
        </div>

        <div className="doc-muted font-medium tabular-nums sm:col-span-1 sm:text-right">
          {footerReferenceCode}
        </div>
      </footer>
    </article>
  )
}
