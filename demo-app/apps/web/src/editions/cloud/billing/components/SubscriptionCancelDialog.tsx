import {
  Button,
  CalloutBanner,
  Dialog,
  DialogBody,
  DialogContent,
  DialogTitle,
} from '@memohai/ui'
import { ShieldCheck } from 'lucide-react'
import { useRef, useState } from 'react'
import { toast } from 'sonner'
import {
  currentWorkspaceSessionKey,
  hasApiErrorCorrelation,
  isSubscriptionPausedAtPeriodEnd,
  renewalReviewKey,
  useWorkspaceSessionKey,
  useCancelSubscriptionAtPeriodEndMutation,
  useCurrentTeamId,
  type Subscription,
} from '@/data'
import { useLocale, useMessages } from '@/infra/i18n'
import { NativePanel, settings, useNativePanel } from '@/shared/settings/native-panel'
import { ErrorCorrelation } from '@/shared/errors'
import { formatDate } from '@/shared/format'
import { resolveBillingErrorMessage } from '../utils'

export interface SubscriptionCancelDialogProps {
  readonly open: boolean
  readonly onOpenChange: (open: boolean) => void
  readonly subscription: Subscription | null
  readonly planName?: string
  readonly onUpdated?: () => void
}

export function SubscriptionCancelDialog({
  open,
  onOpenChange,
  subscription,
  planName,
  onUpdated,
}: SubscriptionCancelDialogProps) {
  const m = useMessages()
  const native = useNativePanel()
  const { locale } = useLocale()
  const { teamId } = useCurrentTeamId()
  const cancelMutation = useCancelSubscriptionAtPeriodEndMutation()

  const [errorMessage, setErrorMessage] = useState('')
  const [errorRaw, setErrorRaw] = useState<unknown>(null)
  const workspace = useWorkspaceSessionKey()
  const [prevOpen, setPrevOpen] = useState(open)
  const [review, setReview] = useState({ subscription, planName, workspace })

  const primaryBtnRef = useRef<HTMLButtonElement | null>(null)
  const dismissBtnRef = useRef<HTMLButtonElement | null>(null)

  if (prevOpen !== open) {
    setPrevOpen(open)
    if (open) {
      setReview({ subscription, planName, workspace })
      setErrorMessage('')
      setErrorRaw(null)
    }
  }

  const { subscription: displaySubscription, planName: displayPlanName } = review
  const reviewKey = renewalReviewKey(displaySubscription)
  const changed = !reviewKey || !workspace || workspace !== review.workspace
    || reviewKey !== renewalReviewKey(subscription)

  const isPastDue = displaySubscription?.status === 'SUBSCRIPTION_STATUS_PAST_DUE'
  const isResuming = !isPastDue && isSubscriptionPausedAtPeriodEnd(displaySubscription ?? undefined)
  const effectivePlanName = displayPlanName || m.billing_plans_current()
  const periodEndText = displaySubscription?.current_period_end
    ? formatDate(displaySubscription.current_period_end, { locale })
    : ''

  const headerTitle = isPastDue
    ? m.billing_cancelSubscription_pastDueTitle()
    : isResuming
      ? m.billing_cancelSubscription_resumeTitle()
      : m.billing_cancelSubscription_title()

  const afterStatusText = isPastDue
    ? m.billing_cancelSubscription_afterCancelImmediate()
    : isResuming
      ? m.billing_cancelSubscription_afterExpiryResumed()
      : m.billing_cancelSubscription_afterExpiryCancelled()

  const primaryButtonLabel = isPastDue
    ? m.billing_cancelSubscription_confirmImmediateCancel()
    : isResuming
      ? m.billing_cancelSubscription_confirmResume()
      : m.billing_cancelSubscription_confirmCancel()

  const descriptionText = isPastDue
    ? m.billing_cancelSubscription_pastDueDescription({ plan: effectivePlanName })
    : isResuming
      ? periodEndText
        ? m.billing_cancelSubscription_resumeDescriptionWithDate({
            plan: effectivePlanName,
            date: periodEndText,
          })
        : m.billing_cancelSubscription_resumeDescription({ plan: effectivePlanName })
      : periodEndText
        ? m.billing_cancelSubscription_descriptionWithDate({
            plan: effectivePlanName,
            date: periodEndText,
          })
        : m.billing_cancelSubscription_description({ plan: effectivePlanName })

  function handleOpenChange(next: boolean) {
    if (!next && cancelMutation.isPending) return
    onOpenChange(next)
  }

  async function handleConfirm() {
    if (changed || cancelMutation.isPending) return
    setErrorMessage('')
    setErrorRaw(null)
    const targetCancel = isPastDue ? true : !isResuming

    try {
      await cancelMutation.mutateAsync({ workspace, reviewKey, teamId })
      if (workspace !== currentWorkspaceSessionKey()) return
      toast.success(
        isPastDue
          ? m.billing_cancelSubscription_pastDueCancelledToast()
          : targetCancel
            ? m.billing_cancelSubscription_cancelledToast()
            : m.billing_cancelSubscription_resumedToast(),
      )
      onOpenChange(false)
      onUpdated?.()
    } catch (err) {
      if (workspace !== currentWorkspaceSessionKey()) return
      setErrorRaw(err)
      setErrorMessage(resolveBillingErrorMessage(err, m.billing_cancelSubscription_failed()))
    }
  }

  if (native) {
    const dismiss = () => handleOpenChange(false)
    const busy = cancelMutation.isPending
    return (
      <NativePanel
        name="billing/renewal"
        title={headerTitle}
        onBack={dismiss}
        loading={busy}
        groups={[
          settings.group(undefined,
            settings.info(effectivePlanName, descriptionText),
            isPastDue
              ? settings.info(m.billing_cancelSubscription_summaryEffective(), m.billing_cancelSubscription_effectiveImmediately())
              : Boolean(periodEndText) && settings.info(isResuming
                  ? m.billing_cancelSubscription_summaryRenewsOn() : m.billing_cancelSubscription_summaryAccessUntil(), periodEndText),
            settings.info(isPastDue ? m.billing_cancelSubscription_summaryAfterCancel()
              : m.billing_cancelSubscription_summaryAfterExpiry(), afterStatusText)),
          (changed || Boolean(errorMessage)) && settings.group(undefined,
            settings.info(changed ? m.errors_SUBSCRIPTION_STATE_CONFLICT() : errorMessage)),
        ]}
        footer={[
          { id: 'confirm', label: primaryButtonLabel, tone: isResuming ? 'primary' : 'danger',
            disabled: changed || busy, run: handleConfirm },
          { id: 'cancel', label: isPastDue ? m.common_close() : isResuming ? m.common_cancel() : m.billing_cancelSubscription_keepRenewal(), disabled: busy, run: dismiss },
        ]}
      />
    )
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        size="md"
        showClose={!cancelMutation.isPending}
        initialFocus={isResuming ? primaryBtnRef : dismissBtnRef}
        className="sm:max-w-[448px]"
      >
        <div className="flex min-h-7 shrink-0 items-center pr-8">
          <DialogTitle>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck size={16} className="text-ink-3" aria-hidden="true" />
              <span>{headerTitle}</span>
            </span>
          </DialogTitle>
        </div>

        <DialogBody>
          <div className="space-y-4">
            <div>
              <p className="text-[15px] font-semibold text-ink">{effectivePlanName}</p>
              <p className="mt-0.5 text-[13px] leading-relaxed text-ink-3">{descriptionText}</p>
            </div>

            <div
              className="space-y-2 rounded-inset border border-inset-border bg-inset p-3.5"
              data-cancel-summary-card=""
            >
              <div className="flex items-baseline justify-between gap-3 text-[13px]">
                <span className="text-ink-3">{m.billing_cancelSubscription_summaryPlan()}</span>
                <span className="font-medium text-ink">{effectivePlanName}</span>
              </div>

              {isPastDue ? (
                <div className="flex items-baseline justify-between gap-3 text-[13px]">
                  <span className="text-ink-3">
                    {m.billing_cancelSubscription_summaryEffective()}
                  </span>
                  <span className="font-medium text-ink">
                    {m.billing_cancelSubscription_effectiveImmediately()}
                  </span>
                </div>
              ) : periodEndText ? (
                <div className="flex items-baseline justify-between gap-3 text-[13px]">
                  <span className="text-ink-3">
                    {isResuming
                      ? m.billing_cancelSubscription_summaryRenewsOn()
                      : m.billing_cancelSubscription_summaryAccessUntil()}
                  </span>
                  <span className="text-ink tabular-nums">{periodEndText}</span>
                </div>
              ) : null}

              <div className="flex items-baseline justify-between gap-3 border-t border-line pt-2 text-[13px]">
                <span className="text-ink-3">
                  {isPastDue
                    ? m.billing_cancelSubscription_summaryAfterCancel()
                    : m.billing_cancelSubscription_summaryAfterExpiry()}
                </span>
                <span className="font-medium text-ink">{afterStatusText}</span>
              </div>
            </div>

            {(changed || errorMessage) && (
              <CalloutBanner
                tone="danger"
                description={changed ? m.errors_SUBSCRIPTION_STATE_CONFLICT() : errorMessage}
                details={
                  hasApiErrorCorrelation(errorRaw) ? (
                    <ErrorCorrelation error={errorRaw} />
                  ) : undefined
                }
              />
            )}

            <div className="space-y-2 pt-1">
              <Button
                ref={primaryBtnRef}
                type="button"
                size="lg"
                shape="rounded"
                className="w-full"
                variant={isResuming ? 'primary' : 'danger'}
                loading={cancelMutation.isPending}
                disabled={changed || cancelMutation.isPending}
                data-cancel-primary=""
                onClick={() => {
                  void handleConfirm()
                }}
              >
                {primaryButtonLabel}
              </Button>
              <Button
                ref={dismissBtnRef}
                type="button"
                variant="ghost"
                size="sm"
                shape="rounded"
                className="w-full"
                disabled={cancelMutation.isPending}
                data-cancel-dismiss=""
                onClick={() => handleOpenChange(false)}
              >
                {isPastDue ? m.common_close() : isResuming ? m.common_cancel() : m.billing_cancelSubscription_keepRenewal()}
              </Button>
            </div>
          </div>
        </DialogBody>
      </DialogContent>
    </Dialog>
  )
}
