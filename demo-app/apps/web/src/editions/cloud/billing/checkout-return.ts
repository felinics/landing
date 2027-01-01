import { AUTO_PURCHASE_STORAGE_KEY, currentWorkspaceSessionKey, PURCHASE_RETURN_STORAGE_KEY } from '@/data'
import { safeSessionGet, safeSessionRemove, safeSessionSet } from '@/infra/tab-storage'

export type CheckoutProvider = 'stripe' | 'airwallex' | 'alipay' | 'generic'

export interface PurchaseReturnMeta {
  mandateId?: string
  intentId?: string
  invoiceId?: string
  billingInterval?: string
  planId?: string
  planName?: string
}

export interface PurchaseReturnContext extends PurchaseReturnMeta {
  teamId: string
  path: string
}

export type NormalizedCheckoutReturn =
  | {
    kind: 'setup_mandate'
    mandateId: string
    setAsDefault: boolean
    retryOpenInvoice: boolean
    flow: string
    redirectPath: string
  }
  | {
    kind: 'cancelled'
    provider: CheckoutProvider
    purchaseReturn?: PurchaseReturnContext
  }
  | {
    kind: 'intent_poll'
    provider: CheckoutProvider
    intentId?: string
    subscriptionInvoiceId?: string
    paymentIntentId?: string
    outTradeNo?: string
    tradeNo?: string
    flow?: string
  }
  | {
    kind: 'bare_fallback'
  }

function firstQueryValue(val: unknown): string {
  const item = Array.isArray(val) ? val[0] : val
  return typeof item === 'string' ? item.trim() : ''
}

function normalizeQueryInput(
  input: string | URLSearchParams | Record<string, unknown>,
): Record<string, string> {
  if (typeof input === 'string' || input instanceof URLSearchParams) {
    const params = typeof input === 'string'
      ? new URLSearchParams(input.startsWith('?') ? input.slice(1) : input)
      : input
    const result: Record<string, string> = {}
    for (const [key, value] of params.entries()) {
      if (result[key] === undefined) {
        result[key] = value.trim()
      }
    }
    return result
  }

  const result: Record<string, string> = {}
  for (const [key, value] of Object.entries(input)) {
    const normalized = firstQueryValue(value)
    if (normalized) {
      result[key] = normalized
    }
  }
  return result
}

export function sanitizePurchasePlanCode(value: unknown): string {
  return typeof value === 'string' && /^[a-z][a-z0-9_-]{0,63}$/.test(value) ? value : ''
}

function buildPlansPath(plan: string): string {
  const safePlan = sanitizePurchasePlanCode(plan)
  return safePlan ? `/plans?plan=${encodeURIComponent(safePlan)}` : '/plans'
}

export function sanitizePurchaseReturnPath(value: unknown): string {
  if (typeof value !== 'string' || !/^\/plans(?:\?|$)/.test(value)) return ''
  try {
    const url = new URL(value, 'https://memoh.invalid')
    return url.pathname === '/plans'
      ? buildPlansPath(sanitizePurchasePlanCode(url.searchParams.get('plan')))
      : ''
  } catch {
    return ''
  }
}

export function rememberPurchaseReturn(
  teamId: string,
  plan: string,
  meta?: PurchaseReturnMeta,
): void {
  const trimmedTeamId = teamId.trim()
  if (!trimmedTeamId) return
  const planId = meta?.planId?.trim() || undefined
  const planName = meta?.planName?.trim() || undefined
  safeSessionSet(
    PURCHASE_RETURN_STORAGE_KEY,
    JSON.stringify({
      teamId: trimmedTeamId,
      workspace: currentWorkspaceSessionKey(trimmedTeamId) || undefined,
      path: buildPlansPath(plan),
      ...(meta?.mandateId ? { mandateId: meta.mandateId } : {}),
      ...(meta?.intentId ? { intentId: meta.intentId } : {}),
      ...(meta?.invoiceId ? { invoiceId: meta.invoiceId } : {}),
      ...(meta?.billingInterval ? { billingInterval: meta.billingInterval } : {}),
      ...(planId ? { planId } : {}),
      ...(planName ? { planName } : {}),
    }),
  )
}

function readPurchaseReturn(): (PurchaseReturnContext & { workspace?: string }) | undefined {
  const raw = safeSessionGet(PURCHASE_RETURN_STORAGE_KEY)
  if (!raw) return undefined
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>
    const path = sanitizePurchaseReturnPath(parsed.path)
    const teamId = typeof parsed.teamId === 'string' ? parsed.teamId.trim() : ''
    if (!path || !teamId) return undefined
    const workspace = parsed.workspace
    if (workspace !== undefined && (typeof workspace !== 'string' || !workspace)) return undefined
    const planId = typeof parsed.planId === 'string' && parsed.planId.trim()
      ? parsed.planId.trim()
      : undefined
    const planName = typeof parsed.planName === 'string' && parsed.planName.trim()
      ? parsed.planName.trim()
      : undefined
    return {
      teamId,
      path,
      workspace,
      ...(typeof parsed.mandateId === 'string' ? { mandateId: parsed.mandateId } : {}),
      ...(typeof parsed.intentId === 'string' ? { intentId: parsed.intentId } : {}),
      ...(typeof parsed.invoiceId === 'string' ? { invoiceId: parsed.invoiceId } : {}),
      ...(typeof parsed.billingInterval === 'string' ? { billingInterval: parsed.billingInterval } : {}),
      ...(planId ? { planId } : {}),
      ...(planName ? { planName } : {}),
    }
  } catch {
    return undefined
  }
}

export function peekPurchaseReturn(): PurchaseReturnContext | undefined {
  const purchase = readPurchaseReturn()
  if (!purchase) return undefined
  const { workspace, ...context } = purchase
  return !workspace || workspace === currentWorkspaceSessionKey(context.teamId) ? context : undefined
}

export function matchingPurchaseReturn(teamId: string, intentId: string, invoiceId: string) {
  const purchase = peekPurchaseReturn()
  if (purchase?.teamId !== teamId) return
  if (intentId && purchase.intentId && purchase.intentId !== intentId) return
  if (invoiceId && purchase.invoiceId && purchase.invoiceId !== invoiceId) return
  if ((intentId || invoiceId) && (purchase.intentId || purchase.invoiceId || purchase.mandateId)
    && !(intentId && intentId === purchase.intentId) && !(invoiceId && invoiceId === purchase.invoiceId)) return
  return purchase
}

export function isExplicitCancelQuery(query: Record<string, string>): boolean {
  const checkout = (query.checkout ?? '').toLowerCase()
  if (checkout === 'cancel') return true

  const status = (query.status ?? '').toLowerCase()
  if (status === 'cancel' || status === 'canceled' || status === 'cancelled') return true

  const canceled = (query.canceled || query.cancelled || '').toLowerCase()
  if (canceled === '1' || canceled === 'true') return true

  const type = (query.type ?? '').toUpperCase()
  if (type === 'CANCEL_URL') return true

  return false
}

// Undefined means no matching local record. Null means a known conflict, so
// even a single remaining membership must not stand in for the purchaser.
export function boundPurchaseTeam(search: string): string | null | undefined {
  const purchase = readPurchaseReturn()
  if (!purchase) return undefined
  const query = normalizeQueryInput(search)
  const cancelled = isExplicitCancelQuery(query) && query.flow?.toLowerCase() === 'subscription'
    && !query.intent_id && !query.setup_mandate_id && !query.subscription_invoice_id
  const matched = cancelled
    || (purchase.invoiceId && purchase.invoiceId === (query.subscription_invoice_id || query.invoice_id))
    || (purchase.mandateId && purchase.mandateId === query.setup_mandate_id)
    || (purchase.intentId && purchase.intentId === query.intent_id)
  if (!matched) return undefined
  const invoiceId = query.subscription_invoice_id || query.invoice_id
  if (purchase.intentId && query.intent_id && purchase.intentId !== query.intent_id) return null
  if (purchase.invoiceId && invoiceId && purchase.invoiceId !== invoiceId) return null
  if (purchase.workspace && purchase.workspace !== currentWorkspaceSessionKey(purchase.teamId)) return null
  return purchase.teamId
}

export function consumePurchaseReturn(): PurchaseReturnContext | undefined {
  const ctx = peekPurchaseReturn()
  safeSessionRemove(PURCHASE_RETURN_STORAGE_KEY)
  return ctx
}

export function clearPurchaseReturn(): void {
  safeSessionRemove(PURCHASE_RETURN_STORAGE_KEY)
}

export function hasAttemptedAutoPurchase(key: string): boolean {
  return Boolean(key) && safeSessionGet(AUTO_PURCHASE_STORAGE_KEY) === key
}

export function markAutoPurchaseAttempted(key: string): void {
  if (!key) return
  safeSessionSet(AUTO_PURCHASE_STORAGE_KEY, key)
}

export function tryAcquireAutoPurchaseLock(key: string): boolean {
  if (!key) return false
  if (hasAttemptedAutoPurchase(key)) return false
  markAutoPurchaseAttempted(key)
  return true
}

export function clearPurchaseContext(): void {
  clearPurchaseReturn()
  safeSessionRemove(AUTO_PURCHASE_STORAGE_KEY)
}

export function buildSetupMandateBillingHashPath(params: {
  mandateId: string
  setAsDefault?: boolean
  retryOpenInvoice?: boolean
  flow?: string
}): string {
  const search = new URLSearchParams({ setup_mandate_id: params.mandateId })
  if (params.setAsDefault === false) search.set('set_as_default', '0')
  if (params.retryOpenInvoice) search.set('retry_open_invoice', '1')
  if (params.flow && params.flow !== 'setup') search.set('flow', params.flow)
  return `/?${search.toString()}#settings/billing`
}

function detectNegativeProvider(q: Record<string, string>): CheckoutProvider | null {
  const checkout = (q.checkout ?? '').toLowerCase()
  if (checkout === 'cancel') return 'generic'

  const canceled = (q.canceled || q.cancelled || '').toLowerCase()
  if (canceled === '1' || canceled === 'true') return 'generic'

  const redirectStatus = (q.redirect_status ?? '').toLowerCase()
  if (redirectStatus === 'failed' || redirectStatus === 'canceled' || redirectStatus === 'cancelled') {
    return 'stripe'
  }

  const awxType = (q.type ?? '').toUpperCase()
  const awxStatus = (q.status ?? '').toUpperCase()
  if (
    awxType === 'CANCEL_URL'
    || awxType === 'FAIL_URL'
    || awxStatus === 'FAILED'
    || awxStatus === 'CANCELLED'
    || awxStatus === 'CANCELED'
  ) {
    return 'airwallex'
  }

  const alipayTradeStatus = (q.trade_status ?? '').toUpperCase()
  const alipayResult = (q.alipay_result ?? '').toLowerCase()
  const resultStatus = q.result_status ?? ''
  if (
    alipayTradeStatus === 'TRADE_CLOSED'
    || alipayResult === 'cancel'
    || alipayResult === 'fail'
    || resultStatus === '6001'
    || resultStatus === '4000'
  ) {
    return 'alipay'
  }

  return null
}

export interface ParseCheckoutReturnOptions {
  consumeCancelReturn?: boolean
}

export function parseCheckoutReturn(
  input: string | URLSearchParams | Record<string, unknown>,
  options: ParseCheckoutReturnOptions = {},
): NormalizedCheckoutReturn {
  const q = normalizeQueryInput(input)

  const mandateId = q.setup_mandate_id
  if (mandateId) {
    const setAsDefault = q.set_as_default !== '0'
    const retryOpenInvoice = q.retry_open_invoice === '1'
    const flow = q.flow || 'setup'
    return {
      kind: 'setup_mandate',
      mandateId,
      setAsDefault,
      retryOpenInvoice,
      flow,
      redirectPath: buildSetupMandateBillingHashPath({
        mandateId,
        setAsDefault,
        retryOpenInvoice,
        flow,
      }),
    }
  }

  const negativeProvider = detectNegativeProvider(q)
  if (negativeProvider) {
    const purchaseReturn = options.consumeCancelReturn === false
      ? peekPurchaseReturn()
      : consumePurchaseReturn()
    return {
      kind: 'cancelled',
      provider: negativeProvider,
      ...(purchaseReturn ? { purchaseReturn } : {}),
    }
  }

  const intentId = q.intent_id || undefined
  const subscriptionInvoiceId = q.subscription_invoice_id || undefined
  const paymentIntentId = q.payment_intent_id || q.payment_intent || undefined
  const outTradeNo = q.out_trade_no || undefined
  const tradeNo = q.trade_no || undefined
  const flow = q.flow || undefined

  if ((q.redirect_status ?? '').toLowerCase() === 'succeeded') {
    return {
      kind: 'intent_poll',
      provider: 'stripe',
      ...(intentId ? { intentId } : {}),
      ...(subscriptionInvoiceId ? { subscriptionInvoiceId } : {}),
      ...(paymentIntentId ? { paymentIntentId } : {}),
      ...(flow ? { flow } : {}),
    }
  }

  const awxType = (q.type ?? '').toUpperCase()
  const awxStatus = (q.status ?? '').toUpperCase()
  if (awxType === 'SUCCESS_URL' || awxStatus === 'SUCCESS' || Boolean(q.payment_intent_id)) {
    return {
      kind: 'intent_poll',
      provider: 'airwallex',
      ...(intentId ? { intentId } : {}),
      ...(subscriptionInvoiceId ? { subscriptionInvoiceId } : {}),
      ...(paymentIntentId ? { paymentIntentId } : {}),
      ...(flow ? { flow } : {}),
    }
  }

  const alipayTradeStatus = (q.trade_status ?? '').toUpperCase()
  const alipayResult = (q.alipay_result ?? '').toLowerCase()
  if (
    alipayTradeStatus === 'TRADE_SUCCESS'
    || alipayTradeStatus === 'TRADE_FINISHED'
    || alipayResult === 'success'
    || q.result_status === '9000'
    || Boolean(outTradeNo)
    || Boolean(tradeNo)
  ) {
    return {
      kind: 'intent_poll',
      provider: 'alipay',
      ...(intentId ? { intentId } : {}),
      ...(subscriptionInvoiceId ? { subscriptionInvoiceId } : {}),
      ...(outTradeNo ? { outTradeNo } : {}),
      ...(tradeNo ? { tradeNo } : {}),
      ...(flow ? { flow } : {}),
    }
  }

  if (intentId || subscriptionInvoiceId) {
    return {
      kind: 'intent_poll',
      provider: 'generic',
      ...(intentId ? { intentId } : {}),
      ...(subscriptionInvoiceId ? { subscriptionInvoiceId } : {}),
      ...(flow ? { flow } : {}),
    }
  }

  return { kind: 'bare_fallback' }
}
