import { create } from 'zustand'
import { readTabScopedJson, safeSessionRemove, writeTabScopedJson } from '@/infra/tab-storage'
import { currentWorkspaceSessionKey, useWorkspaceSessionKey } from '../account/workspace-session'
import { registerSessionResetHook } from '../sync/auth-session'

const storageKey = 'memoh.billing.topup-attempts'
type Requests = Record<string, string>

// Only opaque request keys and their matching scope belong in this tab.
// Never store a checkout descriptor or replay a payment on navigation.
const usePending = create<Requests>(() => {
  const raw = readTabScopedJson<unknown>(storageKey, null)
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  return Object.fromEntries(Object.entries(raw).filter(([, value]) =>
    typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value),
  ))
})

function save(next: Requests) {
  // Keep reopens safe in memory even when the browser rejects storage writes.
  usePending.setState(next, true)
  if (Object.keys(next).length) writeTabScopedJson(storageKey, next)
  else safeSessionRemove(storageKey)
}

registerSessionResetHook('wallet-topup', (reason) => {
  if (reason === 'logout' || reason === 'token-cleared') save({})
})

export function useTopupAttempt(currency: string, amount: number, methodKey: string | undefined) {
  const workspace = useWorkspaceSessionKey()
  const request = JSON.stringify([workspace, currency, amount, methodKey])
  const pending = usePending(keys => Boolean(keys[request]))

  function begin(createKey: () => string) {
    if (!workspace || workspace !== currentWorkspaceSessionKey() || !methodKey || amount <= 0) return
    const keys = usePending.getState()
    if (keys[request]) return keys[request]
    const key = createKey()
    save({ ...keys, [request]: key })
    return key
  }

  function finish(key: string) {
    const keys = usePending.getState()
    if (keys[request] !== key) return
    const next = { ...keys }
    delete next[request]
    save(next)
  }

  return { pending, begin, finish }
}
