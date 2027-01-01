import { IconButton, cn, useCopyFeedback } from '@memohai/ui'
import { Check, Copy } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { Speaker, SupportMessage } from '@/data'
import { useLocale, useMessages } from '@/infra/i18n'
import { MarkdownContent } from '@/modules/chat'
import { formatDateTime, formatRelativeTime } from '@/shared/format'
import { FeedbackAttachment } from './FeedbackAttachment'
import type { FeedbackPreview } from './types'

function CollapsibleUserText({ text }: { readonly text: string }) {
  const m = useMessages()
  const [expanded, setExpanded] = useState(false)
  const [prevText, setPrevText] = useState(text)
  const [overflowing, setOverflowing] = useState(false)
  const textRef = useRef<HTMLDivElement>(null)

  if (text !== prevText) {
    setPrevText(text)
    setExpanded(false)
  }

  useEffect(() => {
    const el = textRef.current
    if (!el || expanded) return
    const measure = () => {
      setOverflowing(el.scrollHeight - el.clientHeight > 1)
    }
    const frameId = requestAnimationFrame(measure)
    if (typeof ResizeObserver === 'undefined') {
      return () => cancelAnimationFrame(frameId)
    }
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => {
      cancelAnimationFrame(frameId)
      observer.disconnect()
    }
  }, [text, expanded])

  return (
    <div>
      <div
        ref={textRef}
        className={cn(
          'break-words whitespace-pre-wrap select-text',
          !expanded && 'line-clamp-[11]',
        )}
      >
        {text}
      </div>
      {(overflowing || expanded) && (
        <button
          type="button"
          onClick={() => setExpanded((current) => !current)}
          className="mt-1 text-[12px] text-ink-3 select-none hover:text-ink"
        >
          {expanded ? m.chat_showLess() : m.chat_showMore()}
        </button>
      )}
    </div>
  )
}

export interface FeedbackMessageProps {
  readonly message: SupportMessage
  readonly speaker: Speaker
  readonly teamId?: string
  readonly onPreview: (preview: FeedbackPreview) => void
}

export function FeedbackMessage({
  message,
  speaker,
  teamId,
  onPreview,
}: FeedbackMessageProps) {
  const m = useMessages()
  const { locale } = useLocale()
  const copyFeedback = useCopyFeedback(1500)

  const body = message.body?.trim() ?? ''
  const attachments = (message.attachments ?? []).filter((attachment) => !attachment.deleted_at)
  const edited = Boolean(message.edited_at && !message.deleted_at)
  const copyText = message.deleted_at ? '' : body

  const speakerName =
    speaker.kind === 'support'
      ? m.feedback_thread_support()
      : speaker.kind === 'member'
        ? (speaker.name ?? m.feedback_thread_formerMember())
        : m.feedback_thread_you()

  const relativeTime = formatRelativeTime(message.created_at, { locale })
  const fullTime = formatDateTime(message.created_at, { locale })

  const copyButton = copyText ? (
    <IconButton
      size="xs"
      quiet
      tip={false}
      label={copyFeedback.copied ? m.common_copied() : m.common_copy()}
      onClick={() => void copyFeedback.copy(copyText)}
      className={cn(
        'opacity-0 transition-opacity group-hover/msg:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100',
        copyFeedback.copied && 'opacity-100',
      )}
    >
      {copyFeedback.copied ? (
        <Check size={13} strokeWidth={1.85} className="text-status-ok" aria-hidden="true" />
      ) : (
        <Copy size={13} strokeWidth={1.65} aria-hidden="true" />
      )}
    </IconButton>
  ) : null

  return (
    <article
      className={cn(
        'group/msg flex flex-col gap-1.5',
        speaker.kind === 'self' && 'ml-auto w-full max-w-[85%] items-end',
        speaker.kind === 'member' && 'mr-auto w-full max-w-[85%] items-start',
        speaker.kind === 'support' && 'w-full items-start',
      )}
    >
      {speaker.kind !== 'self' && (
        <p className="flex max-w-full min-w-0 items-baseline gap-1.5">
          <span className="truncate text-[13px] font-medium text-ink">{speakerName}</span>
          <span className="shrink-0 text-[11.5px] text-ink-3">
            <time dateTime={message.created_at} title={fullTime}>
              {relativeTime}
            </time>
            {edited && <span> ({m.feedback_thread_edited()})</span>}
          </span>
        </p>
      )}

      {message.deleted_at ? (
        <p className="text-[13px] text-ink-3 italic">{m.feedback_thread_deleted()}</p>
      ) : (
        <>
          {attachments.length > 0 && speaker.kind === 'self' && (
            <div className="flex flex-wrap justify-end gap-2">
              {attachments.map((attachment) => (
                <FeedbackAttachment
                  key={attachment.attachment_id}
                  attachment={attachment}
                  teamId={teamId}
                  onPreview={onPreview}
                />
              ))}
            </div>
          )}

          {body && speaker.kind === 'support' ? (
            <div className="w-full min-w-0">
              <MarkdownContent
                content={body}
                dense
                className="text-[13.5px] leading-relaxed"
              />
            </div>
          ) : body ? (
            <div
              className={cn(
                'w-fit max-w-full rounded-2xl px-3.5 py-2.5 text-[13.5px] leading-relaxed text-ink',
                speaker.kind === 'self'
                  ? 'bg-mine-neutral'
                  : 'border border-card-border bg-surface',
              )}
            >
              <CollapsibleUserText text={body} />
            </div>
          ) : null}

          {attachments.length > 0 && speaker.kind !== 'self' && (
            <div className="flex flex-wrap gap-2">
              {attachments.map((attachment) => (
                <FeedbackAttachment
                  key={attachment.attachment_id}
                  attachment={attachment}
                  teamId={teamId}
                  onPreview={onPreview}
                />
              ))}
            </div>
          )}
        </>
      )}

      {speaker.kind === 'self' ? (
        <div className="-mt-0.5 flex items-center gap-1">
          {copyButton}
          <p className="text-[11.5px] text-ink-3">
            <time dateTime={message.created_at} title={fullTime}>
              {relativeTime}
            </time>
            {edited && <span> ({m.feedback_thread_edited()})</span>}
          </p>
        </div>
      ) : (
        copyButton && <div className="-ml-1">{copyButton}</div>
      )}
    </article>
  )
}
