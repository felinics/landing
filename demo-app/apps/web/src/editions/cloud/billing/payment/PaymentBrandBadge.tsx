import type { ComponentType, SVGProps } from 'react'
import {
  AirwallexColor,
  AmexColor,
  ApplePay,
  DinersColor,
  DiscoverColor,
  GooglePay,
  JcbColor,
  MastercardColor,
  StripeColor,
  UnionpayColor,
  VisaColor,
  Wechat,
} from '@memohai/icon'
import { cn } from '@memohai/ui'
import { CreditCard } from 'lucide-react'
import { normalizePaymentBrandKey, type CanonicalPaymentBrandKey } from '@/data'

interface BrandEntry {
  readonly component: ComponentType<SVGProps<SVGSVGElement> & { size?: string | number }>
  readonly iconClass: string
}

const BRAND_MAP: Readonly<Record<CanonicalPaymentBrandKey, BrandEntry>> = {
  airwallex: { component: AirwallexColor, iconClass: 'h-4 w-6' },
  stripe: { component: StripeColor, iconClass: 'size-5' },
  wechat: { component: Wechat, iconClass: 'size-5' },
  visa: { component: VisaColor, iconClass: 'h-2.5 w-7' },
  mastercard: { component: MastercardColor, iconClass: 'h-4 w-6' },
  amex: { component: AmexColor, iconClass: 'size-5' },
  unionpay: { component: UnionpayColor, iconClass: 'h-4 w-6' },
  jcb: { component: JcbColor, iconClass: 'h-4 w-6' },
  discover: { component: DiscoverColor, iconClass: 'h-3 w-7' },
  diners: { component: DinersColor, iconClass: 'h-4 w-6' },
  apple_pay: { component: ApplePay, iconClass: 'h-5 w-7' },
  google_pay: { component: GooglePay, iconClass: 'h-3 w-7' },
}

export interface PaymentBrandBadgeProps {
  readonly kind?: 'provider' | 'card'
  readonly brand?: string | null
  readonly className?: string
}

export function PaymentBrandBadge({
  kind = 'provider',
  brand = '',
  className,
}: PaymentBrandBadgeProps) {
  const normalizedBrand = normalizePaymentBrandKey(brand)
  const resolved = normalizedBrand ? BRAND_MAP[normalizedBrand] : undefined
  const BrandIcon = resolved?.component

  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-md border border-line bg-surface text-ink',
        kind === 'card' ? 'h-7 w-10' : 'h-8 w-10',
        className,
      )}
      data-payment-brand={resolved ? normalizedBrand : 'unknown'}
      data-payment-brand-kind={kind}
      aria-hidden="true"
    >
      {BrandIcon && resolved ? (
        <BrandIcon className={resolved.iconClass} />
      ) : (
        <CreditCard size={16} className="text-ink-3" />
      )}
    </span>
  )
}
