import { formatFileSize } from '@memohai/core/sidebar'
import { FileSheetIcon, Skeleton, Spinner } from '@memohai/ui'
import { Download } from 'lucide-react'
import { useEffect, useState } from 'react'
import { fetchSupportAttachment, type SupportAttachment } from '@/data'
import { downloadBlob } from '@/infra/browser-host'
import { useMessages } from '@/infra/i18n'
import { toastApiError } from '@/shared/feedback/toast-error'
import type { FeedbackPreview } from './types'
import { fileExtension } from './useDraftAttachments'

export interface FeedbackAttachmentProps {
  readonly attachment: SupportAttachment
  readonly teamId?: string
  readonly onPreview: (preview: FeedbackPreview) => void
}

interface LoadedImageState {
  readonly key: string
  readonly url?: string
  readonly blob?: Blob
  readonly failed: boolean
}

function parseByteSize(raw: string | number | undefined): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw) && raw >= 0) return raw
  if (typeof raw === 'string' && raw.trim()) {
    const parsed = Number(raw)
    if (Number.isFinite(parsed) && parsed >= 0) return parsed
  }
  return null
}

export function FeedbackAttachment({
  attachment,
  teamId,
  onPreview,
}: FeedbackAttachmentProps) {
  const m = useMessages()
  const name = attachment.filename?.trim() || m.feedback_attachments_untitled()
  const isImage = (attachment.content_type ?? '').startsWith('image/')
  const cacheKey = `${teamId ?? ''}:${attachment.attachment_id}`

  const [imageState, setImageState] = useState<LoadedImageState | null>(null)
  const [downloading, setDownloading] = useState(false)

  useEffect(() => {
    if (!isImage) return
    let disposed = false
    let createdUrl: string | undefined
    const controller = new AbortController()

    void fetchSupportAttachment(attachment.attachment_id, teamId, controller.signal)
      .then((blob) => {
        if (disposed) return
        createdUrl = URL.createObjectURL(blob)
        setImageState({ key: cacheKey, url: createdUrl, blob, failed: false })
      })
      .catch(() => {
        if (disposed) return
        setImageState({ key: cacheKey, failed: true })
      })

    return () => {
      disposed = true
      controller.abort()
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl)
      }
    }
  }, [attachment.attachment_id, cacheKey, isImage, teamId])

  const activeImageState = imageState?.key === cacheKey ? imageState : null
  const previewUrl = activeImageState?.url
  const previewBlob = activeImageState?.blob
  const imageFailed = activeImageState?.failed ?? false

  async function handleOpen() {
    if (previewUrl) {
      onPreview({
        items: [{ src: previewUrl, blob: previewBlob, name, downloadable: true }],
        index: 0,
      })
      return
    }
    if (downloading) return
    setDownloading(true)
    try {
      const blob = await fetchSupportAttachment(attachment.attachment_id, teamId)
      downloadBlob(name, blob)
    } catch (error) {
      toastApiError(error, m.feedback_attachments_downloadFailed())
    } finally {
      setDownloading(false)
    }
  }

  if (isImage && !previewUrl && !imageFailed) {
    return (
      <Skeleton
        role="status"
        aria-label={name}
        className="size-28 rounded-xl"
      />
    )
  }

  if (previewUrl) {
    return (
      <button
        type="button"
        title={name}
        aria-label={m.feedback_attachments_preview({ name })}
        onClick={() => void handleOpen()}
        className="group/img relative block size-28 overflow-hidden rounded-xl border border-card-border bg-rail outline-none focus-visible:ring-2 focus-visible:ring-accent"
      >
        <img
          src={previewUrl}
          alt={name}
          className="size-full object-cover"
        />
      </button>
    )
  }

  const ext = fileExtension(name)
  const sizeBytes = parseByteSize(attachment.size_bytes)
  const meta = [ext, sizeBytes !== null ? formatFileSize(sizeBytes) : '']
    .filter(Boolean)
    .join(', ')

  return (
    <button
      type="button"
      title={name}
      aria-label={m.feedback_attachments_download({ name })}
      aria-busy={downloading || undefined}
      disabled={downloading}
      onClick={() => void handleOpen()}
      className="flex max-w-[240px] items-center gap-2.5 rounded-xl border border-card-border bg-surface py-2 pr-3 pl-2.5 text-left outline-none hover:border-card-border-hover hover:bg-hover-layer focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-60"
    >
      <FileSheetIcon
        name={name}
        mimeType={attachment.content_type}
        className="h-[30px] w-[26px]"
      />
      <div className="min-w-0 flex-1">
        <div className="truncate text-[13px] font-medium text-ink">{name}</div>
        {meta && (
          <div className="truncate text-[11.5px] text-ink-3 tabular-nums">{meta}</div>
        )}
      </div>
      <span className="flex shrink-0 items-center text-ink-3">
        {downloading ? (
          <Spinner size="xs" />
        ) : (
          <Download size={14} strokeWidth={1.65} aria-hidden="true" />
        )}
      </span>
    </button>
  )
}
