import { Badge, Button, cn, type BadgeProps, type ButtonProps } from '@memohai/ui'
import { Check } from 'lucide-react'

export interface PlanCardFeature {
  readonly text: string
  readonly emphasis?: boolean
}

export interface PlanCardProps {
  readonly name: string
  readonly tagline: string
  /** Already formatted for display ("$5.00" / "Free" / "Custom"). */
  readonly price: string
  /** Billing-interval suffix ("/mo"); empty for free and quote-only plans. */
  readonly priceSuffix?: string
  /** One-line note under the price ("Save $9.89" or operator note); empty reserves baseline, undefined drops line. */
  readonly priceNote?: string
  readonly priceNoteTone?: 'muted' | 'savings'
  /** Already-resolved feature lines; emphasis steps a line up to primary ink. */
  readonly features: readonly PlanCardFeature[]
  /** Operator's "recommended" accent: accent border + badge (unless current/pending). */
  readonly highlighted?: boolean
  readonly highlightLabel?: string
  /** Marks this as the workspace's current tier: badge + calmer CTA. */
  readonly current?: boolean
  readonly currentLabel: string
  readonly currentBadgeVariant?: BadgeProps['variant']
  /** Marks the tier the workspace moves to at period end: badge + calmer CTA. */
  readonly pending?: boolean
  readonly pendingLabel?: string
  readonly ctaLabel: string
  readonly ctaVariant?: ButtonProps['variant']
  readonly ctaDisabled?: boolean
  readonly ctaRestorePastDue?: boolean
  readonly ctaResumeRenewal?: boolean
  readonly ctaEnableAutoRenew?: boolean
  /** Line under the CTA (when a plan change takes effect); empty reserves baseline, undefined drops line. */
  readonly ctaNote?: string
  readonly className?: string
  readonly onSelect: () => void
}

export function PlanCard({
  name,
  tagline,
  price,
  priceSuffix,
  priceNote,
  priceNoteTone = 'muted',
  features,
  highlighted = false,
  highlightLabel,
  current = false,
  currentLabel,
  currentBadgeVariant = 'neutral',
  pending = false,
  pendingLabel,
  ctaLabel,
  ctaVariant,
  ctaDisabled = false,
  ctaRestorePastDue = false,
  ctaResumeRenewal = false,
  ctaEnableAutoRenew = false,
  ctaNote,
  className,
  onSelect,
}: PlanCardProps) {
  return (
    <article
      className={cn(
        'flex min-h-[24rem] flex-col gap-5 rounded-2xl border bg-surface p-5',
        highlighted ? 'border-accent' : 'border-card-border',
        className,
      )}
    >
      <header className="flex flex-col gap-1.5">
        <div className="flex min-h-6 items-center justify-between gap-2">
          <h3 className="min-w-0 truncate text-[16px] leading-snug font-semibold text-ink">
            {name}
          </h3>
          {current ? (
            <Badge variant={currentBadgeVariant} size="sm">
              {currentLabel}
            </Badge>
          ) : pending && pendingLabel ? (
            <Badge variant="surface" size="sm">
              {pendingLabel}
            </Badge>
          ) : highlighted && highlightLabel ? (
            <Badge variant="accent" size="sm">
              {highlightLabel}
            </Badge>
          ) : null}
        </div>
        <p className="line-clamp-2 min-h-[2.25rem] text-[13px] leading-[1.38] text-ink-2">
          {tagline}
        </p>
      </header>

      <div className="flex flex-col gap-0.5">
        <p className="flex flex-wrap items-baseline gap-x-1.5">
          <span className="text-[28px] leading-tight font-semibold tracking-[-0.02em] text-ink tabular-nums">
            {price}
          </span>
          {priceSuffix ? (
            <span className="text-[13px] text-ink-3">{priceSuffix}</span>
          ) : null}
        </p>
        {priceNote !== undefined ? (
          <p
            className={cn(
              'text-[12px] leading-snug',
              priceNoteTone === 'savings' ? 'font-medium text-status-ok' : 'text-ink-3',
            )}
            aria-hidden={priceNote ? undefined : true}
            data-price-note=""
          >
            {priceNote || '\u00A0'}
          </p>
        ) : null}
      </div>

      <ul className="flex flex-1 flex-col gap-2.5">
        {features.map((feature, index) => (
          <li
            key={`${feature.text}-${index}`}
            className={cn(
              'flex items-start gap-2 text-[13px] leading-snug',
              feature.emphasis ? 'font-medium text-ink' : 'text-ink-2',
            )}
          >
            <Check size={14} strokeWidth={2} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span className="min-w-0">{feature.text}</span>
          </li>
        ))}
      </ul>

      <div className="flex flex-col gap-2">
        <Button
          variant={ctaVariant ?? (current || pending ? 'secondary' : 'primary')}
          disabled={ctaDisabled}
          className="w-full"
          data-plan-card-restore-past-due={ctaRestorePastDue ? '' : undefined}
          data-plan-card-resume-renewal={ctaResumeRenewal ? '' : undefined}
          data-plan-card-enable-auto-renew={ctaEnableAutoRenew ? '' : undefined}
          onClick={onSelect}
        >
          {ctaLabel}
        </Button>
        {ctaNote !== undefined ? (
          <p
            className="text-center text-[12px] leading-snug text-ink-3 md:min-h-[2.75em]"
            aria-hidden={ctaNote ? undefined : true}
          >
            {ctaNote || '\u00A0'}
          </p>
        ) : null}
      </div>
    </article>
  )
}
