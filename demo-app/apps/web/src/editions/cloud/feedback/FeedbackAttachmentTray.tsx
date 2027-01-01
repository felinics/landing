import { formatFileSize } from '@memohai/core/sidebar'
import { FileSheetIcon, IconButton, cn } from '@memohai/ui'
import { X } from 'lucide-react'
import { useMessages } from '@/infra/i18n'
import type { FeedbackPreview } from './types'
import { fileExtension, type DraftAttachment } from './useDraftAttachments'

export interface FeedbackAttachmentTrayProps {
  readonly items: readonly DraftAttachment[]
  readonly onRemove: (id: string) => void
  readonly onPreview: (preview: FeedbackPreview) => void
  readonly variant?: 'form' | 'reply'
  readonly className?: string
  readonly disabled?: boolean
}

export function FeedbackAttachmentTray({
  items,
  onRemove,
  onPreview,
  className,
  variant = 'reply',
  disabled,
}: FeedbackAttachmentTrayProps) {
  const m = useMessages()
  if (items.length === 0) return null

  const form = variant === 'form'
  const card = form ? 'h-14 rounded-control border-control-border bg-control' : 'rounded-xl border-card-border'

  const imageItems = items.flatMap((item) =>
    item.previewUrl
      ? [{ id: item.id, src: item.previewUrl, blob: item.file, name: item.file.name }]
      : [],
  )

  function handlePreview(item: DraftAttachment) {
    const index = imageItems.findIndex((entry) => entry.id === item.id)
    if (index < 0) return
    onPreview({
      items: imageItems.map(({ src, blob, name }) => ({ src, blob, name })),
      index,
    })
  }

  return (
    <div className={cn(form ? 'contents' : 'flex flex-wrap gap-2', className)}>
      {items.map((item) => {
        if (item.previewUrl) {
          return (
            <div
              key={item.id}
              className={cn('group/att relative size-14 shrink-0 overflow-hidden border', card, !form && 'bg-rail')}
            >
              <button
                type="button"
                onClick={() => handlePreview(item)}
                aria-label={m.feedback_attachments_preview({ name: item.file.name })}
                className="block size-full outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <img
                  src={item.previewUrl}
                  alt={item.file.name}
                  className="size-full object-cover"
                />
              </button>
              <button
                type="button"
                disabled={disabled}
                onClick={() => onRemove(item.id)}
                aria-label={m.feedback_attachments_remove({ name: item.file.name })}
                className="absolute top-1 right-1 grid size-5 place-items-center rounded-full bg-raised/90 text-ink-2 opacity-0 outline-none group-hover/att:opacity-100 hover:bg-raised hover:text-ink focus-visible:opacity-100 [@media(hover:none)]:opacity-100 [@media(pointer:coarse)]:top-0.5 [@media(pointer:coarse)]:right-0.5 [@media(pointer:coarse)]:size-7 [@media(pointer:coarse)]:opacity-100"
              >
                <X size={12} strokeWidth={1.8} aria-hidden="true" />
              </button>
            </div>
          )
        }

        const ext = fileExtension(item.file.name)
        const meta = [ext, formatFileSize(item.file.size)].filter(Boolean).join(', ')

        return (
          <div
            key={item.id}
            className={cn(
              'group/att flex items-center gap-2 border py-1.5 pr-1.5 pl-2',
              card,
              form ? 'min-w-0 basis-36 grow' : 'max-w-[220px] bg-surface',
            )}
          >
            <FileSheetIcon
              name={item.file.name}
              mimeType={item.file.type}
              className="h-[28px] w-[24px]"
            />
            <div className="min-w-0 flex-1">
              <div className="truncate text-[12.5px] font-medium text-ink" title={item.file.name}>
                {item.file.name}
              </div>
              {meta && (
                <div className="truncate text-[11px] text-ink-3 tabular-nums">{meta}</div>
              )}
            </div>
            <IconButton
              size="xs"
              quiet
              tip={false}
              label={m.feedback_attachments_remove({ name: item.file.name })}
              disabled={disabled}
              className="[@media(pointer:coarse)]:size-9"
              onClick={() => onRemove(item.id)}
            >
              <X size={13} strokeWidth={1.7} aria-hidden="true" />
            </IconButton>
          </div>
        )
      })}
    </div>
  )
}
