import { Button, CalloutBanner } from '@memohai/ui'
import { useState } from 'react'
import { isPastDueManageableSubscription, type Subscription } from '@/data'
import { useLocale, useMessages } from '@/infra/i18n'
import { pastDueDescription } from '../utils'
import { PastDuePayDialog } from './PastDuePayDialog'

export interface PastDueBannerProps {
  readonly subscription: Subscription | undefined
  readonly canManage?: boolean
  readonly onRequestCancel?: () => void
  readonly onSettled?: () => void
}

export function PastDueBanner({
  subscription,
  canManage = true,
  onRequestCancel,
  onSettled,
}: PastDueBannerProps) {
  const m = useMessages()
  const { locale } = useLocale()
  const [paySheetOpen, setPaySheetOpen] = useState(false)

  const isPastDue = isPastDueManageableSubscription(subscription)
  if (!isPastDue) return null

  const bannerDescription = pastDueDescription(subscription, locale, m)

  return (
    <>
      <CalloutBanner
        tone="warning"
        title={m.billing_pastDue_title()}
        description={bannerDescription}
        action={
          canManage ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="primary"
                size="sm"
                data-past-due-pay-now=""
                onClick={() => setPaySheetOpen(true)}
              >
                {m.billing_pastDue_payNowAction()}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                data-past-due-cancel=""
                onClick={() => onRequestCancel?.()}
              >
                {m.billing_pastDue_cancelSubscriptionAction()}
              </Button>
            </div>
          ) : undefined
        }
      />

      <PastDuePayDialog
        open={paySheetOpen}
        onOpenChange={setPaySheetOpen}
        subscription={subscription}
        onSettled={onSettled}
      />
    </>
  )
}
