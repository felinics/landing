import { Button, PanePlaceholder, ScrollArea, Skeleton } from '@memohai/ui'
import { useEffect, useRef, useState } from 'react'
import {
  customerStatus,
  normalizeTicketStatus,
  speakerOf,
  statusMilestone,
  summarizeMilestones,
  useChangeSupportTicketStatusMutation,
  useSupportTicketQuery,
  useSupportTimelineQuery,
  useWorkspaceSessionKey,
  type MilestoneStep,
  type Speaker,
  type SupportMessage,
  type SupportTicketAction,
} from '@/data'
import { useLocale, useMessages } from '@/infra/i18n'
import { toastApiError } from '@/shared/feedback/toast-error'
import { formatDateTime, formatRelativeTime } from '@/shared/format'
import { NativePanel, settings } from '@/shared/settings/native-panel'
import { supportLinks, useAttachmentAction, type FeedbackPage } from './NativeFeedback'
import { FeedbackMessage } from './FeedbackMessage'
import { FeedbackReplyComposer } from './FeedbackReplyComposer'
import type { ReplyDraft } from './useReplyDraft'
import {
  REPLY_INPUT_ID,
  customerStatusLabel,
  formatMilestoneSteps,
  type FeedbackPreview,
  type FollowUpTarget,
} from './types'

const THREAD_HEADING_ID = 'feedback-thread-heading'
const STICK_THRESHOLD_PX = 48

type MilestoneSteps = [MilestoneStep, ...MilestoneStep[]]

type TimelineRow =
  | {
      readonly kind: 'message'
      readonly key: string
      readonly message: SupportMessage
      readonly speaker: Speaker
    }
  | {
      readonly kind: 'milestones'
      readonly key: string
      readonly steps: MilestoneSteps
    }

export interface FeedbackThreadProps {
  readonly ticketId: string
  readonly teamId?: string
  readonly selfUserId: string
  readonly nativePage?: FeedbackPage
  readonly replyDraft: ReplyDraft
  readonly onFollowUp: (target: FollowUpTarget) => void
  readonly onOpenTicket: (ticketId: string) => void
  readonly onPreview: (preview: FeedbackPreview) => void
}

export function FeedbackThread({
  ticketId,
  teamId,
  selfUserId,
  replyDraft,
  onFollowUp,
  onOpenTicket,
  onPreview,
  nativePage,
}: FeedbackThreadProps) {
  const m = useMessages()
  const attachmentAction = useAttachmentAction(teamId, onPreview)
  const scope = useWorkspaceSessionKey()
  const { locale } = useLocale()
  const ticketQuery = useSupportTicketQuery(ticketId, {
    teamId,
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
  })
  const timelineQuery = useSupportTimelineQuery(ticketId, {
    teamId,
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
  })
  const changeStatusMutation = useChangeSupportTicketStatusMutation()

  const [pendingAction, setPendingAction] = useState<SupportTicketAction | null>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const viewportRef = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLOListElement>(null)
  const followBottomRef = useRef(true)
  const pendingFocusRef = useRef<string | null>(THREAD_HEADING_ID)

  const ticket = ticketQuery.data
  const timeline = timelineQuery.data
  const loadFailed =
    (!ticket && Boolean(ticketQuery.error)) || (!timeline && Boolean(timelineQuery.error))

  const status = normalizeTicketStatus(ticket?.status)
  const displayStatus = customerStatus(status)
  const canResolve = displayStatus === 'open' || displayStatus === 'awaitingReply'

  // Build merged timeline rows: consecutive status milestones collapse into a single divider.
  const rows: TimelineRow[] = []
  for (const entry of timeline ?? []) {
    if (entry.message) {
      const msg = entry.message
      rows.push({
        kind: 'message',
        key: msg.message_id,
        message: msg,
        speaker: speakerOf(msg.author_kind, msg.author, selfUserId),
      })
      continue
    }
    const event = entry.event
    const milestone = event ? statusMilestone(event) : undefined
    if (!event || !milestone) continue
    const step: MilestoneStep = {
      milestone,
      speaker: speakerOf(event.actor_kind, event.actor, selfUserId),
      at: event.created_at,
    }
    const previous = rows.at(-1)
    if (previous?.kind === 'milestones') {
      previous.steps.push(step)
    } else {
      rows.push({
        kind: 'milestones',
        key: event.ticket_event_id,
        steps: [step],
      })
    }
  }

  // Flush deferred focus onto heading (on ticket switch / close) or reply composer (after reopen).
  useEffect(() => {
    const targetId = pendingFocusRef.current
    if (!targetId) return
    const target =
      targetId === THREAD_HEADING_ID
        ? headingRef.current
        : typeof document !== 'undefined'
          ? document.getElementById(targetId)
          : null
    if (!target) return
    pendingFocusRef.current = null
    target.focus()
  }, [ticket?.ticket_id, status])

  // Smart stick-to-bottom: scroll to bottom when content grows and user hasn't scrolled up.
  useEffect(() => {
    const listEl = listRef.current
    if (!listEl) return
    const scrollToBottom = () => {
      const viewport = viewportRef.current
      if (viewport && followBottomRef.current) {
        viewport.scrollTop = viewport.scrollHeight
      }
    }
    scrollToBottom()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(scrollToBottom)
    observer.observe(listEl)
    return () => observer.disconnect()
  }, [ticketId, timeline])

  function handleViewportScroll() {
    const el = viewportRef.current
    if (!el) return
    followBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < STICK_THRESHOLD_PX
  }

  function handleReload() {
    void ticketQuery.refetch()
    void timelineQuery.refetch()
  }

  async function handleStatusChange(action: SupportTicketAction) {
    if (pendingAction) return
    setPendingAction(action)
    try {
      await changeStatusMutation.mutateAsync({
        scope,
        teamId,
        ticketId,
        action,
      })
      followBottomRef.current = true
      pendingFocusRef.current = action === 'reopen' ? REPLY_INPUT_ID : THREAD_HEADING_ID
    } catch (error) {
      toastApiError(error, m.feedback_thread_actionFailed())
    } finally {
      setPendingAction(null)
    }
  }

  function handleFollowUp() {
    if (!ticket) return
    onFollowUp({
      ticketId: ticket.ticket_id,
      number: String(ticket.number ?? ''),
      subject: ticket.subject ?? '',
    })
  }

  function handleReplySent() {
    followBottomRef.current = true
  }

  if (nativePage) {
    const disabled = pendingAction !== null
    const page: FeedbackPage = {
      ...nativePage,
      name: `feedback/ticket/${ticketId}`,
      followTail: rows.at(-1)?.key,
      title: ticket?.subject || nativePage.title,
      loading: !loadFailed && (!ticket || !timeline),
      groups: [
        ticket && settings.group(undefined,
          settings.info(m.feedback_thread_meta({
            number: String(ticket.number ?? ''), status: customerStatusLabel(displayStatus, m),
            time: formatRelativeTime(ticket.created_at, { locale }),
          })),
          ticket.follow_up_of_ticket_id ? settings.action('parent', m.feedback_thread_followUpOf({
            number: String(ticket.follow_up_of_number ?? ''),
          }), () => onOpenTicket(ticket.follow_up_of_ticket_id!), { tone: 'link' }) : null),
        loadFailed && settings.group(undefined,
          settings.action('retry', m.common_retry(), handleReload, { description: m.feedback_thread_loadFailed() })),
        ...rows.map(row => {
          if (row.kind === 'milestones') {
            const last = summarizeMilestones(row.steps).last
            return settings.group(undefined, settings.info(formatMilestoneSteps(row.steps, m), formatDateTime(last.at, { locale })))
          }
          const { speaker, message } = row
          const author = speaker.kind === 'support' ? m.feedback_thread_support()
            : speaker.kind === 'member' ? (speaker.name ?? m.feedback_thread_formerMember()) : m.feedback_thread_you()
          const title = [author, formatDateTime(message.created_at, { locale }),
            message.edited_at && !message.deleted_at && m.feedback_thread_edited()].filter(Boolean).join(', ')
          if (message.deleted_at) return settings.group(title, settings.info(m.feedback_thread_deleted()))
          return settings.group(title,
            message.body ? settings.message(message.body) : null,
            ...(speaker.kind === 'support' && message.body ? supportLinks(message.message_id, message.body) : []),
            ...(message.attachments ?? []).filter(file => !file.deleted_at).map(attachmentAction))
        }),
      ],
      footer: [
        Boolean(ticket) && !loadFailed && canResolve &&
          { id: 'resolve', label: m.feedback_thread_markResolved(), run: () => handleStatusChange('resolve'), disabled },
        !loadFailed && status === 'RESOLVED' &&
          { id: 'reopen', label: m.feedback_thread_reopen(), run: () => handleStatusChange('reopen'), disabled },
        !loadFailed && status === 'RESOLVED' &&
          { id: 'confirm', label: m.feedback_thread_close(), run: () => handleStatusChange('confirm-resolved'), disabled },
        !loadFailed && status === 'CLOSED' &&
          { id: 'follow', label: m.feedback_thread_followUp(), run: handleFollowUp },
      ],
    }
    if (!ticket || loadFailed || status === 'CLOSED' || status === 'RESOLVED') {
      return nativePage.preview ?? <NativePanel {...page} />
    }
    return (
      <FeedbackReplyComposer
        key={ticketId}
        nativePage={page}
        draft={replyDraft}
        onSent={handleReplySent}
        onPreview={onPreview}
      />
    )
  }

  return (
    <section
      aria-labelledby={THREAD_HEADING_ID}
      className="flex min-h-0 flex-1 flex-col gap-3"
    >
      <header className="shrink-0">
        {ticket ? (
          <div className="flex flex-wrap items-center gap-3">
            <div className="min-w-0 flex-1">
              <h2
                id={THREAD_HEADING_ID}
                ref={headingRef}
                tabIndex={-1}
                className="truncate text-[14.5px] leading-snug font-semibold text-ink outline-none max-md:text-[15.5px]"
              >
                {ticket.subject || `#${String(ticket.number ?? ticket.ticket_id)}`}
              </h2>
              <p className="mt-0.5 flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-1 text-[12px] text-ink-3 max-md:text-[12.5px]">
                <span className="truncate">
                  {m.feedback_thread_meta({
                    number: String(ticket.number ?? ''),
                    status: customerStatusLabel(displayStatus, m),
                    time: formatRelativeTime(ticket.created_at, { locale }),
                  })}
                </span>
                {ticket.follow_up_of_ticket_id && (
                  <button
                    type="button"
                    onClick={() => onOpenTicket(ticket.follow_up_of_ticket_id!)}
                    className="shrink-0 text-[12px] text-ink-2 underline-offset-2 hover:text-ink hover:underline"
                  >
                    {m.feedback_thread_followUpOf({
                      number: String(ticket.follow_up_of_number ?? ''),
                    })}
                  </button>
                )}
              </p>
            </div>

            {canResolve && (
              <Button
                type="button"
                variant="secondary"
                size="xs"
                className="max-md:h-9 max-md:px-3 max-md:text-[13px]"
                loading={pendingAction === 'resolve'}
                disabled={pendingAction !== null}
                onClick={() => void handleStatusChange('resolve')}
              >
                {m.feedback_thread_markResolved()}
              </Button>
            )}
          </div>
        ) : !loadFailed ? (
          <div className="flex flex-col gap-2 py-0.5">
            <Skeleton className="h-4 w-2/3 rounded-sm" />
            <Skeleton className="h-3 w-1/3 rounded-sm" />
          </div>
        ) : null}
      </header>

      {loadFailed ? (
        <PanePlaceholder
          className="flex-1"
          action={
            <Button type="button" variant="secondary" size="sm" onClick={handleReload}>
              {m.common_retry()}
            </Button>
          }
        >
          {m.feedback_thread_loadFailed()}
        </PanePlaceholder>
      ) : (
        <ScrollArea
          viewportRef={viewportRef}
          onScroll={handleViewportScroll}
          className="min-h-0 flex-1"
          contentClassName="py-2 pr-2"
        >
          {!timeline ? (
            <div className="flex flex-col gap-5 py-2">
              <Skeleton className="ml-auto h-16 w-3/5 rounded-2xl" />
              <div className="flex w-3/4 flex-col gap-2">
                <Skeleton className="h-3 w-1/4 rounded-sm" />
                <Skeleton className="h-3 w-full rounded-sm" />
                <Skeleton className="h-3 w-4/5 rounded-sm" />
              </div>
            </div>
          ) : (
            <ol ref={listRef} className="flex flex-col gap-5">
              {rows.map((row) => {
                if (row.kind === 'message') {
                  return (
                    <li key={row.key}>
                      <FeedbackMessage
                        message={row.message}
                        speaker={row.speaker}
                        teamId={teamId}
                        onPreview={onPreview}
                      />
                    </li>
                  )
                }

                const last = summarizeMilestones(row.steps).last
                const relative = formatRelativeTime(last.at, { locale })
                const full = formatDateTime(last.at, { locale })

                return (
                  <li key={row.key}>
                    <div className="flex items-center gap-3 text-[11.5px] text-ink-3">
                      <span className="h-px min-w-4 flex-1 bg-line" aria-hidden="true" />
                      <p className="min-w-0 text-center text-balance">
                        {formatMilestoneSteps(row.steps, m)}
                        {relative && (
                          <>
                            {' ('}
                            <time dateTime={last.at} title={full}>
                              {relative}
                            </time>
                            {')'}
                          </>
                        )}
                      </p>
                      <span className="h-px min-w-4 flex-1 bg-line" aria-hidden="true" />
                    </div>
                  </li>
                )
              })}
            </ol>
          )}
        </ScrollArea>
      )}

      {ticket && !loadFailed && (
        <footer className="shrink-0 pt-1">
          {status === 'RESOLVED' ? (
            <div className="flex justify-end gap-2 max-md:grid max-md:grid-cols-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="max-md:h-11 max-md:w-full"
                loading={pendingAction === 'reopen'}
                disabled={pendingAction !== null}
                onClick={() => void handleStatusChange('reopen')}
              >
                {m.feedback_thread_reopen()}
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                className="max-md:h-11 max-md:w-full"
                loading={pendingAction === 'confirm-resolved'}
                disabled={pendingAction !== null}
                onClick={() => void handleStatusChange('confirm-resolved')}
              >
                {m.feedback_thread_close()}
              </Button>
            </div>
          ) : status === 'CLOSED' ? (
            <div className="flex justify-end">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="max-md:h-11 max-md:w-full"
                onClick={handleFollowUp}
              >
                {m.feedback_thread_followUp()}
              </Button>
            </div>
          ) : (
            <FeedbackReplyComposer
              key={ticketId}
              draft={replyDraft}
              onSent={handleReplySent}
              onPreview={onPreview}
            />
          )}
        </footer>
      )}
    </section>
  )
}
