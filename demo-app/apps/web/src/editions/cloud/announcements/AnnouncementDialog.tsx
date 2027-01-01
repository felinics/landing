import {
  Button,
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  IconButton,
} from '@memohai/ui'
import { X } from 'lucide-react'
import { useRef, useState } from 'react'
import {
  safeHttpsUrl,
  useCurrentTeamId,
  useMarkAnnouncementReadMutation,
  useUnreadAnnouncementsQuery,
  type AnnouncementInboxItem,
} from '@/data'
import { useLocale, useMessages } from '@/infra/i18n'
import { MarkdownBody } from '@/shared/markdown/MarkdownBody'

interface NormalizedAnnouncement {
  readonly id: string
  readonly title: string
  readonly body: string
  readonly actionLabel: string
  readonly headerImageUrl: string | null
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function firstString(...values: unknown[]): string {
  for (const value of values) {
    if (typeof value === 'string' && value.trim()) return value.trim()
  }
  return ''
}

function normalizeAnnouncementItem(item: AnnouncementInboxItem): NormalizedAnnouncement | null {
  const nested = isRecord(item.announcement) ? item.announcement : undefined
  const id = firstString(nested?.announcement_id, item.announcement_id)
  if (!id) return null

  const title = firstString(nested?.title, item.title)
  const body = typeof nested?.body === 'string'
    ? nested.body
    : typeof item.body === 'string'
      ? item.body
      : ''
  const actionLabel = firstString(nested?.action_label, item.action_label)

  const headerImage = isRecord(nested?.header_image)
    ? nested.header_image
    : isRecord(item.header_image)
      ? item.header_image
      : undefined
  const headerKind = typeof headerImage?.kind === 'string' ? headerImage.kind.toUpperCase() : ''
  const headerImageUrl =
    headerKind === 'EXTERNAL' ? safeHttpsUrl(headerImage?.url) : null

  return {
    id,
    title,
    body,
    actionLabel,
    headerImageUrl,
  }
}

export function AnnouncementDialog() {
  const m = useMessages()
  const { locale } = useLocale()
  const { teamId } = useCurrentTeamId()

  const unreadQuery = useUnreadAnnouncementsQuery(locale, { enabled: Boolean(teamId) })
  const markReadMutation = useMarkAnnouncementReadMutation()

  const [prevTeamId, setPrevTeamId] = useState(teamId)
  const [queue, setQueue] = useState<readonly NormalizedAnnouncement[]>([])
  const [index, setIndex] = useState(0)
  const [open, setOpen] = useState(false)
  const [markedIds, setMarkedIds] = useState<ReadonlySet<string>>(() => new Set())
  const [deferredIds, setDeferredIds] = useState<ReadonlySet<string>>(() => new Set())
  const [lastFeedKey, setLastFeedKey] = useState('')
  const [failedHeaderUrl, setFailedHeaderUrl] = useState<string | null>(null)
  const ctaRef = useRef<HTMLButtonElement>(null)

  if (prevTeamId !== teamId) {
    setPrevTeamId(teamId)
    setQueue([])
    setIndex(0)
    setOpen(false)
    setMarkedIds(new Set())
    setDeferredIds(new Set())
    setLastFeedKey('')
    setFailedHeaderUrl(null)
  }

  const rawItems = unreadQuery.data?.items ?? unreadQuery.data?.announcements ?? []
  const pending: NormalizedAnnouncement[] = []
  const seenPending = new Set<string>()
  for (const raw of rawItems) {
    const normalized = normalizeAnnouncementItem(raw)
    if (!normalized) continue
    if (seenPending.has(normalized.id)) continue
    if (markedIds.has(normalized.id) || deferredIds.has(normalized.id)) continue
    seenPending.add(normalized.id)
    pending.push(normalized)
  }

  const feedKey = pending.map((item) => item.id).join(',')
  if (!open && feedKey && feedKey !== lastFeedKey) {
    setLastFeedKey(feedKey)
    setQueue(pending)
    setIndex(0)
    setOpen(true)
  }

  const current = queue[index] ?? null
  if (!current) return null

  const isLast = index >= queue.length - 1
  const ctaLabel =
    current.actionLabel
    || (isLast
      ? m.announcements_done()
      : m.announcements_next({ current: index + 1, total: queue.length }))
  const showHeaderImage = Boolean(current.headerImageUrl) && failedHeaderUrl !== current.headerImageUrl

  function markReadBestEffort(announcementId: string) {
    if (!announcementId || markedIds.has(announcementId)) return
    setMarkedIds((prev) => {
      if (prev.has(announcementId)) return prev
      const next = new Set(prev)
      next.add(announcementId)
      return next
    })
    markReadMutation.mutate({ announcementId, teamId })
  }

  function handleAdvance() {
    if (!current) return
    markReadBestEffort(current.id)
    if (isLast) {
      setOpen(false)
    } else {
      setIndex((prev) => prev + 1)
    }
  }

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen)
    if (nextOpen) return
    const nextMarked = new Set(markedIds)
    const nextDeferred = new Set(deferredIds)
    const idsToReport: string[] = []
    queue.forEach((item, position) => {
      if (position <= index) {
        if (!nextMarked.has(item.id)) {
          nextMarked.add(item.id)
          idsToReport.push(item.id)
        }
      } else {
        nextDeferred.add(item.id)
      }
    })
    setMarkedIds(nextMarked)
    setDeferredIds(nextDeferred)
    for (const id of idsToReport) {
      markReadMutation.mutate({ announcementId: id, teamId })
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        size="xl"
        showClose={false}
        initialFocus={ctaRef}
        className="h-[70dvh] overflow-hidden"
      >
        <DialogHeader>
          <div className="relative -mx-5 -mt-5 mb-3 h-32 overflow-hidden bg-gradient-to-br from-accent/15 via-surface to-rail">
            {showHeaderImage && current.headerImageUrl && (
              <img
                src={current.headerImageUrl}
                alt=""
                aria-hidden="true"
                className="h-full w-full object-cover"
                onError={() => setFailedHeaderUrl(current.headerImageUrl)}
              />
            )}
            <DialogClose
              render={
                <IconButton
                  label={m.announcements_close()}
                  size="sm"
                  tip={false}
                  className="absolute top-3 right-3 rounded-full bg-surface/80 text-ink backdrop-blur-sm hover:bg-surface"
                >
                  <X size={16} strokeWidth={1.75} aria-hidden="true" />
                </IconButton>
              }
            />
          </div>

          <DialogTitle className="text-[18px] leading-snug break-words">
            {current.title}
          </DialogTitle>
          <DialogDescription className="sr-only">
            {current.title}
          </DialogDescription>
        </DialogHeader>

        <DialogBody>
          <MarkdownBody content={current.body} dense />
        </DialogBody>

        <DialogFooter>
          <Button
            ref={ctaRef}
            type="button"
            variant="primary"
            size="md"
            onClick={handleAdvance}
          >
            {ctaLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
