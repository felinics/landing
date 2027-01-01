import { GroupedCard, Button, ScrollArea, Skeleton, cn, useIsMobileViewport } from '@memohai/ui'
import { ChevronRight } from 'lucide-react'
import {
  customerStatus,
  normalizeTicketStatus,
  type SupportTicket,
} from '@/data'
import { useLocale, useMessages } from '@/infra/i18n'
import { formatRelativeTime } from '@/shared/format'
import { NativePanel, settings, type NativePanelProps } from '@/shared/settings/native-panel'
import { customerStatusLabel } from './types'

const SKELETON_WIDTHS = ['w-[64%]', 'w-[48%]', 'w-[76%]'] as const

export interface FeedbackRailProps {
  readonly tickets: readonly SupportTicket[]
  readonly loading: boolean
  readonly failed: boolean
  readonly selfUserId: string
  readonly onSelect: (ticketId: string) => void
  readonly onRetry: () => void
  readonly className?: string
  readonly nativePage?: NativePanelProps
}

export function FeedbackRail({
  tickets,
  loading,
  failed,
  selfUserId,
  onSelect,
  onRetry,
  className,
  nativePage,
}: FeedbackRailProps) {
  const m = useMessages()
  const { locale } = useLocale()
  const isMobile = useIsMobileViewport()

  function rowTitle(ticket: SupportTicket): string {
    const status = customerStatus(normalizeTicketStatus(ticket.status))
    const parts = [
      `#${String(ticket.number ?? '')}`,
      customerStatusLabel(status, m),
      formatRelativeTime(ticket.updated_at || ticket.created_at, { locale }),
    ]
    const requester = ticket.requester
    if (
      requester?.user_id &&
      requester.user_id !== selfUserId &&
      requester.display_name &&
      !requester.deleted
    ) {
      parts.push(requester.display_name)
    }
    const subject = ticket.subject?.trim() || `#${String(ticket.number ?? ticket.ticket_id)}`
    return `${subject} — ${parts.join(', ')}`
  }

  if (nativePage) {
    return (
      <NativePanel
        {...nativePage}
        loading={loading}
        groups={[
          ...nativePage.groups,
          settings.group(undefined,
            failed && settings.action('retry', m.common_retry(), onRetry, { description: m.feedback_historyFailed() }),
            ...tickets.map(ticket => settings.action(`open:${ticket.ticket_id}`, rowTitle(ticket),
              () => onSelect(ticket.ticket_id), { tone: 'link' }))),
        ]}
      />
    )
  }

  if (isMobile) {
    return (
      <nav
        aria-label={m.feedback_history()}
        className={cn('flex min-h-0 flex-col', className)}
      >
        <ScrollArea overscroll="y" className="min-h-0 flex-1" viewportClassName="px-4 py-3 pb-[calc(var(--safe-bottom)+16px)]">
          {loading ? (
            <GroupedCard mobile dividerInset="1rem">
              {SKELETON_WIDTHS.map((width) => (
                <div
                  key={width}
                  className="relative flex min-h-[52px] items-center px-4"
                >
                  <Skeleton className={cn('h-4 max-w-full rounded-xs', width)} />
                </div>
              ))}
            </GroupedCard>
          ) : failed ? (
            <GroupedCard mobile className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-[13.5px] text-ink-3">
              <span>{m.feedback_historyFailed()}</span>
              <Button type="button" variant="secondary" size="sm" onClick={onRetry}>
                {m.common_retry()}
              </Button>
            </GroupedCard>
          ) : (
            <GroupedCard as="ul" mobile dividerInset="1rem">
              {tickets.map((ticket) => {
                const status = customerStatus(normalizeTicketStatus(ticket.status))
                const awaitingReply = status === 'awaitingReply'
                const subject =
                  ticket.subject?.trim() || `#${String(ticket.number ?? ticket.ticket_id)}`

                return (
                  <li key={ticket.ticket_id} className="relative">
                    <button
                      type="button"
                      data-ticket-id={ticket.ticket_id}
                      title={rowTitle(ticket)}
                      onClick={() => onSelect(ticket.ticket_id)}
                      className="flex min-h-[52px] w-full items-center gap-2.5 px-4 py-3 text-left text-ink outline-none select-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-inset"
                    >
                      <span className="min-w-0 flex-1 truncate text-[15px]">{subject}</span>
                      {awaitingReply && (
                        <span className="shrink-0 text-[12px] font-medium text-status-warning">
                          {m.feedback_status_awaitingReply()}
                        </span>
                      )}
                      <ChevronRight
                        size={16}
                        strokeWidth={1.7}
                        className="shrink-0 text-ink-3"
                        aria-hidden="true"
                      />
                    </button>
                  </li>
                )
              })}
            </GroupedCard>
          )}
        </ScrollArea>
      </nav>
    )
  }

  return (
    <nav
      aria-label={m.feedback_history()}
      className={cn('-mx-3 flex min-h-0 flex-col', className)}
    >
      <ScrollArea className="min-h-0 flex-1">
        {loading ? (
          <div className="space-y-0.5">
            {SKELETON_WIDTHS.map((width) => (
              <div
                key={width}
                className="flex min-h-[34px] items-center rounded-[9px] px-3"
              >
                <Skeleton className={cn('h-3.5 max-w-full rounded-xs', width)} />
              </div>
            ))}
          </div>
        ) : failed ? (
          <div className="flex flex-wrap items-center gap-1.5 px-3 py-2 text-[12.5px] text-ink-3">
            <span>{m.feedback_historyFailed()}</span>
            <Button type="button" variant="ghost" size="xs" onClick={onRetry}>
              {m.common_retry()}
            </Button>
          </div>
        ) : (
          <ul className="space-y-0.5">
            {tickets.map((ticket) => {
              const status = customerStatus(normalizeTicketStatus(ticket.status))
              const awaitingReply = status === 'awaitingReply'
              const subject =
                ticket.subject?.trim() || `#${String(ticket.number ?? ticket.ticket_id)}`

              return (
                <li key={ticket.ticket_id}>
                  <button
                    type="button"
                    data-ticket-id={ticket.ticket_id}
                    title={rowTitle(ticket)}
                    onClick={() => onSelect(ticket.ticket_id)}
                    className="flex min-h-[34px] w-full items-center gap-1.5 rounded-[9px] px-3 py-1.5 text-left text-ink-2 outline-none select-none hover:bg-rail-hover hover:text-ink focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-inset"
                  >
                    <span className="min-w-0 flex-1 truncate text-[13px]">{subject}</span>
                    {awaitingReply && (
                      <span className="shrink-0 text-[11px] font-medium text-status-warning">
                        {m.feedback_status_awaitingReply()}
                      </span>
                    )}
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </ScrollArea>
    </nav>
  )
}
