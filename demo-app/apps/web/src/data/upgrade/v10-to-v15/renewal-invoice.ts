import type { Invoice, ListInvoicesResponse, Subscription } from '../../billing/billing-models'
import { resolvePastDueInvoiceAmount, validQuotedAmount } from '../../billing/subscription-helpers'
import { platformJson } from '../../transport/platform'

// Cloud 1.0 omits the active renewal ID on subscriptions. Its open-invoice
// list carries the same subscription ID and outstanding balance as the detail.
// A partial list, ambiguous renewal or list price cannot authorize a payment.
export async function readV10Renewal(
  subscription: Subscription,
  teamId: string,
  signal: AbortSignal,
): Promise<Invoice | undefined> {
  const page = await platformJson<ListInvoicesResponse>(
    '/finance/invoices?status=OPEN&limit=200&offset=0', { signal }, { teamId },
  )
  if (!Array.isArray(page?.invoices) || !validQuotedAmount(page.total)
    || Number(page.total) !== page.invoices.length) return

  let match: Invoice | undefined
  for (const row of page.invoices) {
    if (row?.team_id !== teamId || row.status !== 'INVOICE_STATUS_OPEN') return
    if (row.correlation_type !== 'subscription_renewal') continue
    if (!row.subscription_id) return
    if (row.subscription_id !== subscription.subscription_id) continue
    if (match || typeof row.invoice_id !== 'string' || !row.invoice_id.trim()) return
    match = row
  }
  if (!match) return
  const linked = { ...subscription, active_renewal_invoice_id: match.invoice_id }
  return resolvePastDueInvoiceAmount(match, linked, teamId) ? match : undefined
}
