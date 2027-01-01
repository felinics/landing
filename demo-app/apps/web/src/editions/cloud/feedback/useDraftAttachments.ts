import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { SUPPORT_MAX_FILE_BYTES, SUPPORT_MAX_FILES_PER_MESSAGE } from '@/data'
import { useMessages } from '@/infra/i18n'

export interface DraftAttachment {
  readonly id: string
  readonly file: File
  readonly previewUrl?: string
}

export interface DraftAttachmentsController {
  readonly hasAny: boolean
  readonly items: readonly DraftAttachment[]
  readonly files: File[]
  readonly add: (files: readonly File[]) => void
  readonly remove: (id: string) => void
  readonly clear: () => void
}

export function fileExtension(name: string): string | undefined {
  const dot = name.lastIndexOf('.')
  return dot > 0 && dot < name.length - 1 ? name.slice(dot + 1).toUpperCase() : undefined
}

export function useDraftAttachments(draftId = ''): DraftAttachmentsController {
  const m = useMessages()
  const [drafts, setDrafts] = useState(() => new Map<string, DraftAttachment[]>())
  const items = drafts.get(draftId) ?? []
  const draftsRef = useRef(drafts)
  const seqRef = useRef(0)
  const objectUrlsRef = useRef(new Set<string>())

  useEffect(() => {
    const urls = objectUrlsRef.current
    return () => {
      for (const url of urls) {
        URL.revokeObjectURL(url)
      }
      urls.clear()
    }
  }, [])

  function createDraftItem(file: File): DraftAttachment {
    seqRef.current += 1
    let previewUrl: string | undefined
    if (file.type.startsWith('image/')) {
      previewUrl = URL.createObjectURL(file)
      objectUrlsRef.current.add(previewUrl)
    }
    return { id: String(seqRef.current), file, previewUrl }
  }

  function releaseItem(item: DraftAttachment) {
    if (!item.previewUrl) return
    URL.revokeObjectURL(item.previewUrl)
    objectUrlsRef.current.delete(item.previewUrl)
  }

  // A picker or send may finish after another ticket has opened.
  function replace(items: DraftAttachment[]) {
    const next = new Map(draftsRef.current)
    if (items.length) next.set(draftId, items)
    else next.delete(draftId)
    draftsRef.current = next
    setDrafts(next)
  }

  function add(incoming: readonly File[]) {
    const current = draftsRef.current.get(draftId) ?? []
    const tooLarge: string[] = []
    const accepted: DraftAttachment[] = []
    let overflow = false

    for (const file of incoming) {
      if (file.size > SUPPORT_MAX_FILE_BYTES) {
        tooLarge.push(file.name)
      } else if (current.length + accepted.length >= SUPPORT_MAX_FILES_PER_MESSAGE) {
        overflow = true
      } else {
        accepted.push(createDraftItem(file))
      }
    }

    if (tooLarge.length > 0) {
      toast.error(
        m.feedback_attachments_tooLarge({
          count: tooLarge.length,
          names: tooLarge.join(', '),
        }),
      )
    }
    if (overflow) {
      toast.error(
        m.feedback_attachments_tooMany({ max: String(SUPPORT_MAX_FILES_PER_MESSAGE) }),
      )
    }
    if (accepted.length > 0) replace([...current, ...accepted])
  }

  function remove(id: string) {
    const current = draftsRef.current.get(draftId) ?? []
    const target = current.find((entry) => entry.id === id)
    if (!target) return
    releaseItem(target)
    replace(current.filter((entry) => entry.id !== id))
  }

  function clear() {
    for (const item of draftsRef.current.get(draftId) ?? []) releaseItem(item)
    replace([])
  }

  return {
    hasAny: drafts.size > 0,
    items,
    files: items.map((item) => item.file),
    add,
    remove,
    clear,
  }
}
