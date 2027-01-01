import { formatMoney, type Int64WireValue } from '@/data'
import { useLocale, useMessages } from '@/infra/i18n'
import { formatDate } from '@/shared/format'

export interface PromotionalBalanceLineProps {
  readonly currency?: string
  readonly amount: number
  readonly expiresAt?: string
  readonly expiringAmount?: Int64WireValue
  readonly onViewPromoCredits: () => void
}

export function PromotionalBalanceLine({
  currency,
  amount,
  expiresAt,
  expiringAmount,
  onViewPromoCredits,
}: PromotionalBalanceLineProps) {
  const m = useMessages()
  const { locale } = useLocale()
  if (amount <= 0) return null

  return (
    <p className="mt-0.5 flex flex-wrap items-baseline gap-x-1.5 text-[12.5px] text-ink-3">
      <span>
        {m.billing_promotionalBalance({ amount: formatMoney(amount, currency) })}
        {expiresAt && (
          <>
            {locale === 'en' ? ', ' : locale === 'ja' ? '、' : '，'}
            {m.billing_promotionalExpiry({
              amount: formatMoney(expiringAmount, currency),
              date: formatDate(expiresAt, { locale }),
            })}
          </>
        )}
      </span>
      <button
        type="button"
        className="inline-flex items-center text-[12.5px] font-normal text-accent underline-offset-4 outline-none hover:underline focus-visible:underline"
        data-promo-credits-link=""
        onClick={onViewPromoCredits}
      >
        {m.billing_promoCredits_viewGrants()}
      </button>
    </p>
  )
}
