import { IconButton, Input, cn } from '@memohai/ui'
import { Plus, Tag, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { MemohPayPromoBreakdownItem } from '@/data'
import { useMessages } from '@/infra/i18n'

export interface MemohPayPromoBoxProps {
  readonly promoCode?: string
  readonly appliedPromoSummary?: string
  readonly appliedPromoDiscountText?: string
  readonly promoBreakdownItems?: readonly MemohPayPromoBreakdownItem[]
  readonly promoError?: string
  readonly borderedAbove?: boolean
  readonly disabled?: boolean
  readonly onPromoCodeChange: (value: string) => void
  readonly onClear: () => void
}

export function MemohPayPromoBox({
  promoCode = '',
  appliedPromoSummary = '',
  appliedPromoDiscountText = '',
  promoBreakdownItems = [],
  promoError = '',
  borderedAbove = false,
  disabled = false,
  onPromoCodeChange,
  onClear,
}: MemohPayPromoBoxProps) {
  const m = useMessages()
  const [editing, setEditing] = useState(false)
  // Returning from the method picker can remount a collapsed applied code.
  // If the order then rejects that code, the customer needs to see why.
  const expanded = editing || Boolean(promoCode && !appliedPromoSummary) || Boolean(promoError)
  const promoInputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    if (expanded) {
      promoInputRef.current?.focus()
    }
  }, [expanded])

  function handleClearPromo() {
    setEditing(false)
    onPromoCodeChange('')
    onClear()
  }

  return (
    <div className={cn(borderedAbove && 'border-t border-line pt-2.5')}>
      {appliedPromoSummary && !expanded && !promoError ? (
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <Tag size={14} className="shrink-0 text-status-ok" aria-hidden="true" />
            <span className="truncate text-[13px] font-medium text-ink">
              {appliedPromoSummary}
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {appliedPromoDiscountText && (
              <span className="text-[13px] font-medium text-status-ok tabular-nums">
                {appliedPromoDiscountText}
              </span>
            )}
            <IconButton
              size="xs"
              label={m.billing_checkout_removePromoCode()}
              disabled={disabled}
              onClick={handleClearPromo}
            >
              <X size={13.5} aria-hidden="true" />
            </IconButton>
          </div>
        </div>
      ) : expanded ? (
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Input
              id="checkout-promo-code"
              ref={promoInputRef}
              size="sm"
              value={promoCode}
              className="flex-1"
              placeholder={m.billing_checkout_promoCodePlaceholder()}
              disabled={disabled}
              autoComplete="off"
              onChange={(event) => onPromoCodeChange(event.target.value)}
            />
            <IconButton
              size="xs"
              label={m.billing_checkout_removePromoCode()}
              disabled={disabled}
              onClick={handleClearPromo}
            >
              <X size={13.5} aria-hidden="true" />
            </IconButton>
          </div>

          {promoBreakdownItems.length > 0 && !promoError && (
            <div className="space-y-1">
              {promoBreakdownItems.map((item) => (
                <div
                  key={item.key}
                  className="flex items-center justify-between gap-2 text-[12px] text-status-ok"
                >
                  <span className="min-w-0 truncate">{item.label}</span>
                  <span className="shrink-0 tabular-nums">{item.amountText}</span>
                </div>
              ))}
            </div>
          )}

          {promoError && <p className="text-[12px] text-danger">{promoError}</p>}
        </div>
      ) : (
        <button
          type="button"
          disabled={disabled}
          data-promo-toggle=""
          onClick={() => setEditing(true)}
          className="inline-flex w-full items-center gap-1.5 rounded-lg py-1 text-left text-[13px] font-medium text-ink-3 outline-none hover:text-ink focus-visible:text-ink disabled:pointer-events-none disabled:opacity-45"
        >
          <Plus size={14} aria-hidden="true" />
          <span>{m.billing_checkout_addPromoCode()}</span>
        </button>
      )}
    </div>
  )
}
