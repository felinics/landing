import { readTabScopedJson, safeSessionRemove, writeTabScopedJson } from '@/infra/tab-storage'
import { currentWorkspaceSessionKey } from '../account/workspace-session'
import { SETUP_RETRY_STORAGE_KEY } from '../sync/auth-session'
import type { Subscription } from './billing-models'

interface SetupRetry {
  mandateId: string
  workspace: string
  quote: string
}

export function pastDueQuoteKey(
  subscription: Subscription | null | undefined,
  amount: { cents: number; currency: string },
  invoiceId: string | undefined,
): string {
  if (!subscription?.subscription_id) return ''
  return JSON.stringify([
    subscription.subscription_id, subscription.driver, subscription.active_renewal_invoice_id,
    subscription.current_period_end, amount.cents, amount.currency,
    // Keep the original pointer too. A backend switch cannot downgrade
    // an existing approval, even when it returns the same balance.
    ...(subscription.active_renewal_invoice_id === undefined ? ['v10', invoiceId] : []),
  ])
}

// Only the explicit "Save & pay" action creates this record. The provider's
// return URL alone must never initiate a merchant-triggered payment.
export function rememberSetupRetry(teamId: string, mandateId: string, quote?: string) {
  safeSessionRemove(SETUP_RETRY_STORAGE_KEY)
  const workspace = currentWorkspaceSessionKey(teamId)
  if (mandateId && quote && workspace) {
    writeTabScopedJson(SETUP_RETRY_STORAGE_KEY, { mandateId, workspace, quote })
  }
}

export function takeSetupRetry(mandateId: string) {
  const pending = readTabScopedJson<SetupRetry | null>(SETUP_RETRY_STORAGE_KEY, null)
  if (!mandateId || pending?.mandateId !== mandateId) return
  safeSessionRemove(SETUP_RETRY_STORAGE_KEY)
  if (pending.workspace && pending.workspace === currentWorkspaceSessionKey()
    && typeof pending.quote === 'string' && pending.quote) return pending
}
