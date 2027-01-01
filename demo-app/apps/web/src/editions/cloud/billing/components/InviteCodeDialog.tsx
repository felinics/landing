import {
  Button,
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
} from '@memohai/ui'
import { onlineManager } from '@tanstack/react-query'
import { useRouter } from '@tanstack/react-router'
import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import {
  PlatformApiError,
  createIdempotencyKey,
  currentWorkspaceSessionKey,
  fetchPlanName,
  fetchPlanQuota,
  formatActiveSubscriptionDiscountOff,
  formatMoney,
  isPlatformApiErrorReason,
  useCurrentTeamId,
  useRedeemActivationCodeMutation,
  useWorkspaceSessionKey,
  type ComputerAmounts,
} from '@/data'
import { type Messages, useMessages } from '@/infra/i18n'
import { NativePanel, settings } from '@/shared/settings/native-panel'
import { buildTargetToastOptions, toastApiError } from '@/shared/feedback/toast-error'
import { useTargetOrchestrator } from '@/shared/targets'
import { randomBillingUUID, resolveBillingErrorMessage } from '../utils'
import { PlanUpgradedDialog } from './PlanUpgradedDialog'

interface UpgradedState {
  planName: string
  before: ComputerAmounts | null
  after: ComputerAmounts | null
}

function failureMessage(error: unknown, m: Messages): string {
  if (error instanceof PlatformApiError) {
    const resolved = resolveBillingErrorMessage(error, '')
    if (resolved) return resolved
    if (error.status === 404) return m.billing_inviteCode_invalid()
    if (error.status === 409) return m.billing_inviteCode_unavailable()
  }
  return resolveBillingErrorMessage(error, m.billing_inviteCode_failed())
}

export function InviteCodeDialog({ nativeBack }: { nativeBack?: () => void } = {}) {
  const workspace = useWorkspaceSessionKey()
  return <CodeForm key={workspace} workspace={workspace} nativeBack={nativeBack} />
}

function CodeForm({ workspace, nativeBack }: { workspace: string; nativeBack?: () => void }) {
  const m = useMessages()
  const router = useRouter()
  const targetOrchestrator = useTargetOrchestrator()
  const { teamId } = useCurrentTeamId()
  const formId = `invite-code-form-${useId()}`

  const redeemMutation = useRedeemActivationCodeMutation()

  const [open, setFormOpen] = useState(Boolean(nativeBack))
  const [requiresCheckout, setRequiresCheckout] = useState(false)
  function setOpen(next: boolean) {
    setFormOpen(next)
    if (!next) nativeBack?.()
  }
  const [code, setCode] = useState('')
  const [reading, setReading] = useState(false)
  const [upgradedOpen, setUpgradedOpen] = useState(false)
  const [upgraded, setUpgraded] = useState<UpgradedState>({
    planName: '',
    before: null,
    after: null,
  })
  const codeInputRef = useRef<HTMLInputElement | null>(null)
  const generationRef = useRef(0)
  const submitting = useRef(false)
  const attempt = useRef(createIdempotencyKey(randomBillingUUID))

  useEffect(() => {
    return () => {
      generationRef.current += 1
    }
  }, [])

  const trimmedCode = code.trim()
  const busy = reading || redeemMutation.isPending

  function handleOpenChange(next: boolean) {
    if (!next && submitting.current) return
    generationRef.current += 1
    setOpen(next)
    setCode('')
    attempt.current.reset()
  }

  async function handleSubmit(event?: FormEvent) {
    event?.preventDefault()
    if (!trimmedCode || busy || submitting.current || !teamId || !workspace) return
    const operation = generationRef.current
    const isCurrent = () => operation === generationRef.current && workspace === currentWorkspaceSessionKey()
    submitting.current = true
    setReading(true)

    try {
      const before = await fetchPlanQuota(teamId).catch(() => null)
      if (!isCurrent()) return
      // A paused mutation would submit the code later, even after the form is gone.
      if (!onlineManager.isOnline()) {
        toast.error(m.common_networkError())
        return
      }
      const result = await redeemMutation.mutateAsync({
        teamId,
        workspace,
        code: trimmedCode,
        idempotencyKey: attempt.current.forPayload(trimmedCode),
      })
      if (!isCurrent()) return
      attempt.current.reset()
      setCode('')
      if (result.kind === 'discount') {
        setOpen(false)
        const appliedCode = result.discount.promotion_code?.trim() || trimmedCode
        const discount =
          formatActiveSubscriptionDiscountOff(result.discount)
          || result.discount.coupon_name?.trim()
          || ''
        toast.success(
          discount
            ? m.billing_inviteCode_discountApplied({ code: appliedCode, discount })
            : m.billing_inviteCode_discountAppliedGeneric({ code: appliedCode }),
        )
        return
      }

      if (result.kind === 'credit') {
        setOpen(false)
        const amount = formatMoney(result.amount, result.currency)
        toast.success(result.pending
          ? m.billing_inviteCode_creditRedeemed({ amount })
          : m.billing_inviteCode_creditReceived({ amount }))
        return
      }

      if (result.outcome === 'GRANT_OUTCOME_EXTENDED') {
        setOpen(false)
        toast.success(m.billing_inviteCode_extended())
        return
      }

      const [planName, after] = await Promise.all([
        fetchPlanName(teamId, result.subscriptionId).catch(() => ''),
        fetchPlanQuota(teamId).catch(() => null),
      ])
      if (!isCurrent()) return
      const increased = before && after && (Object.keys(before) as (keyof ComputerAmounts)[]).some((metric) => {
        const previous = before[metric]
        return previous !== undefined && (after[metric] ?? 0) > previous
      })
      if (planName && increased) {
        setFormOpen(false)
        setUpgraded({ planName, before, after })
        setUpgradedOpen(true)
      } else {
        setOpen(false)
        toast.success(
          m.billing_inviteCode_planRedeemed(),
          buildTargetToastOptions('settings.billing.overview', m.relayRefusal_goToBilling()),
        )
      }
    } catch (error) {
      if (isCurrent()) {
        if (attempt.current.onError(error)) {
          toast.error(m.billing_inviteCode_unconfirmed())
          return
        }
        const message = failureMessage(error, m)
        if (isPlatformApiErrorReason(error, 'PROMOTION_CODE_REQUIRES_CHECKOUT')) {
          if (nativeBack) setRequiresCheckout(true)
          toastApiError(error, message, {
            toastOptions: {
              duration: 8000,
              action: {
                label: m.billing_inviteCode_goToPlans(),
                onClick: () => {
                  if (!isCurrent()) return
                  handleOpenChange(false)
                  router.history.push('/plans')
                },
              },
            },
          })
          return
        }
        toastApiError(error, message)
      }
    } finally {
      submitting.current = false
      setReading(false)
    }
  }

  function handleViewBots() {
    if (workspace === currentWorkspaceSessionKey()) targetOrchestrator?.invokeTarget({ target: 'workbench' })
  }

  const upgrade = (
    <PlanUpgradedDialog
      open={upgradedOpen}
      onOpenChange={next => {
        setUpgradedOpen(next)
        if (!next) nativeBack?.()
      }}
      planName={upgraded.planName}
      before={upgraded.before}
      after={upgraded.after}
      onViewBots={handleViewBots}
    />
  )

  if (nativeBack) {
    if (upgradedOpen) return upgrade
    return (
      <NativePanel
        name="billing/redeem"
        title={m.billing_inviteCode_title()}
        onBack={() => handleOpenChange(false)}
        loading={busy}
        groups={[settings.group(undefined,
          settings.field('code', m.billing_inviteCode_rowLabel(), code, value => {
            setRequiresCheckout(false)
            setCode(value)
          }, { description: m.billing_inviteCode_rowHint(), hint: m.billing_inviteCode_placeholder(), disabled: busy }),
          requiresCheckout && settings.action('plans', m.billing_inviteCode_goToPlans(),
            () => router.history.push('/plans'), { tone: 'link', disabled: busy }))]}
        footer={[
          { id: 'confirm', label: m.common_confirm(), tone: 'primary', disabled: !trimmedCode || !workspace || !teamId || busy,
            run: handleSubmit },
          { id: 'cancel', label: m.common_cancel(), run: () => handleOpenChange(false), disabled: busy },
        ]}
      />
    )
  }

  return (
    <>
      <Button
        type="button"
        variant="secondary"
        size="sm"
        onClick={() => handleOpenChange(true)}
      >
        {m.billing_inviteCode_trigger()}
      </Button>

      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent
          size="md"
          showClose={false}
          initialFocus={codeInputRef}
          className="sm:max-w-[448px]"
        >
          <DialogHeader>
            <DialogTitle>{m.billing_inviteCode_title()}</DialogTitle>
            <DialogDescription>{m.billing_inviteCode_rowHint()}</DialogDescription>
          </DialogHeader>

          <DialogBody>
            <form
              id={formId}
              onSubmit={(event) => {
                void handleSubmit(event)
              }}
            >
              <Input
                ref={codeInputRef}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder={m.billing_inviteCode_placeholder()}
                disabled={busy}
                autoComplete="off"
                spellCheck={false}
              />
            </form>
          </DialogBody>

          <DialogFooter>
            <DialogClose
              render={
                <Button type="button" variant="ghost" disabled={busy}>
                  {m.common_cancel()}
                </Button>
              }
            />
            <Button
              form={formId}
              type="submit"
              variant="primary"
              disabled={!trimmedCode || !workspace || !teamId}
              loading={busy}
            >
              {m.common_confirm()}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {upgrade}
    </>
  )
}
