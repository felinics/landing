import { Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@memohai/ui'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { performHostedCheckoutRedirect, type ClientCheckoutDescriptor } from '@/data'
import { useMessages } from '@/infra/i18n'
import type { usePlanActivation } from './usePlanActivation'

export function DesktopCheckoutReturn({ checkout, intentId, invoiceId, subscriptionId, setup, confirm, onOpenChange }: {
  checkout: ClientCheckoutDescriptor
  intentId: string
  invoiceId: string
  subscriptionId?: string
  setup?: boolean
  confirm: ReturnType<typeof usePlanActivation>['confirm']
  onOpenChange: (open: boolean) => void
}) {
  const m = useMessages()
  const [phase, setPhase] = useState<'opening' | 'failed' | 'waiting'>('opening')
  const pending = useRef<AbortController | null>(null)
  const [notice, setNotice] = useState('')
  const canCheck = Boolean(intentId.trim() || setup)

  async function checkPayment() {
    if (!canCheck) return
    pending.current?.abort()
    const controller = new AbortController()
    pending.current = controller
    const { signal } = controller
    const message = await confirm({
      intentId, invoiceId, subscriptionId, desktopWait: signal, isCurrent: () => !signal.aborted,
    })
    if (!signal.aborted && message) setNotice(message)
  }

  const resume = useEffectEvent(checkPayment)
  useEffect(() => () => pending.current?.abort(), [])
  useEffect(() => {
    if (phase === 'failed') return
    if (phase === 'waiting') {
      window.addEventListener('focus', resume)
      return () => window.removeEventListener('focus', resume)
    }
    let cancelled = false
    void performHostedCheckoutRedirect(checkout, { isCancelled: () => cancelled }).then(
      () => {
        if (cancelled) return
        setPhase('waiting')
        void resume()
      },
      () => { if (!cancelled) setPhase('failed') },
    )
    return () => { cancelled = true }
  }, [checkout, phase])

  function description() {
    if (phase === 'failed') return m.billing_pay_openFailed()
    if (phase === 'opening') return m.billing_checkout_redirecting()
    if (!canCheck) return m.billing_checkoutReturn_unverified()
    return notice || (setup ? m.billing_pay_finishSetup() : m.billing_pay_finishCheckout())
  }

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent size="md" className="sm:max-w-[448px]">
        <DialogHeader>
          <DialogTitle>{phase === 'waiting' ? m.billing_pay_waiting() : m.billing_pay_brandTitle()}</DialogTitle>
          <DialogDescription aria-live="polite">{description()}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>{m.common_close()}</Button>
          {phase === 'failed' && <Button onClick={() => setPhase('opening')}>{m.common_retry()}</Button>}
          {phase === 'waiting' && canCheck && (
            <Button onClick={() => {
              setNotice(m.billing_topUp_return_checking())
              void checkPayment()
            }}>
              {setup ? m.billing_topUp_return_checkAgain() : m.billing_pay_checkPaid()}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
