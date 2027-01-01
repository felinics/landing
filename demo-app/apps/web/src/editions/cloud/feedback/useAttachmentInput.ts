import type { FileDropOverlayBounds } from '@memohai/ui'
import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type ChangeEvent,
  type ClipboardEvent,
  type DragEvent,
  type RefObject,
} from 'react'
import { toast } from 'sonner'
import { carriesFiles, collectDroppedFiles } from '@/infra/file-drop-guard'
import { useMessages } from '@/infra/i18n'

type FileDragEvent = DragEvent<HTMLElement> | globalThis.DragEvent

const EXIT_DEBOUNCE_MS = 60

function measureBounds(target: EventTarget | null): FileDropOverlayBounds | null {
  if (!(target instanceof Element)) return null
  const rect = target.getBoundingClientRect()
  return {
    left: rect.left,
    top: rect.top,
    width: rect.width,
    height: rect.height,
  }
}

export interface AttachmentInputHandlers {
  readonly onDragEnter: (event: DragEvent<HTMLElement>) => void
  readonly onDragOver: (event: DragEvent<HTMLElement>) => void
  readonly onDragLeave: (event: DragEvent<HTMLElement>) => void
  readonly onDrop: (event: DragEvent<HTMLElement>) => void
}

export interface AttachmentInputController {
  readonly pickFiles: () => void
  readonly onFilesPicked: (event: ChangeEvent<HTMLInputElement>) => void
  readonly onPaste: (event: ClipboardEvent<HTMLElement>) => void
  readonly dropActive: boolean
  readonly dropBounds: FileDropOverlayBounds | null
  readonly dropHandlers: AttachmentInputHandlers
}

export function useAttachmentInput(
  fileInputRef: RefObject<HTMLInputElement | null>,
  addFiles: (files: readonly File[]) => void,
  options: { readonly disabled?: boolean; readonly windowDrop?: boolean } = {},
): AttachmentInputController {
  const m = useMessages()
  const { disabled = false, windowDrop = false } = options
  const [dropActive, setDropActive] = useState(false)
  const [dropBounds, setDropBounds] = useState<FileDropOverlayBounds | null>(null)
  const exitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  function cancelExit() {
    if (exitTimerRef.current !== null) {
      clearTimeout(exitTimerRef.current)
      exitTimerRef.current = null
    }
  }

  function deactivate() {
    cancelExit()
    setDropActive(false)
    setDropBounds(null)
  }

  function scheduleExit() {
    cancelExit()
    exitTimerRef.current = setTimeout(() => {
      exitTimerRef.current = null
      setDropActive(false)
      setDropBounds(null)
    }, EXIT_DEBOUNCE_MS)
  }

  function pickFiles() {
    if (disabled) return
    fileInputRef.current?.click()
  }

  function onFilesPicked(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target
    if (input.files?.length) {
      addFiles(Array.from(input.files))
    }
    input.value = ''
  }

  function onPaste(event: ClipboardEvent<HTMLElement>) {
    if (disabled) return
    const files = Array.from(event.clipboardData?.files ?? [])
    if (files.length === 0) return
    event.preventDefault()
    addFiles(files)
  }

  function claimDrag(event: FileDragEvent) {
    if (disabled || !carriesFiles(event.dataTransfer)) return
    event.preventDefault()
    event.stopPropagation()
    cancelExit()
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy'
    if (!windowDrop) setDropBounds(measureBounds(event.currentTarget))
    setDropActive(true)
  }

  function onDragLeave(event: DragEvent<HTMLElement>) {
    const host = event.currentTarget
    const next = event.relatedTarget
    if (next instanceof Node && host.contains(next)) return
    scheduleExit()
  }

  function onDrop(event: FileDragEvent) {
    if (!carriesFiles(event.dataTransfer)) return
    event.preventDefault()
    deactivate()
    if (disabled || !event.dataTransfer) return
    event.stopPropagation()
    const { directories, files, unreadable } = collectDroppedFiles(event.dataTransfer)
    if (directories.length) toast.error(m.feedback_attachments_folderUnsupported())
    if (unreadable) toast.error(m.bots_files_readFailed())
    if (files.length) addFiles(files)
  }

  const handleWindowDrag = useEffectEvent(claimDrag)
  const handleWindowDrop = useEffectEvent(onDrop)
  const resetDrag = useEffectEvent(deactivate)
  const leaveWindow = useEffectEvent((event: globalThis.DragEvent) => {
    if (event.relatedTarget === null) scheduleExit()
  })

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    // The new-feedback modal owns drops on its backdrop too. Replies only
    // accept drops in their composer, so other surfaces keep their handlers.
    if (windowDrop && !disabled) {
      const capture = { capture: true, signal }
      window.addEventListener('dragenter', handleWindowDrag, capture)
      window.addEventListener('dragover', handleWindowDrag, capture)
      window.addEventListener('drop', handleWindowDrop, capture)
    }
    document.addEventListener('dragleave', leaveWindow, { signal })
    document.addEventListener('drop', resetDrag, { signal })
    window.addEventListener('dragend', resetDrag, { signal })
    window.addEventListener('blur', resetDrag, { signal })
    return () => {
      controller.abort()
      if (exitTimerRef.current !== null) clearTimeout(exitTimerRef.current)
    }
  }, [windowDrop, disabled])

  return {
    pickFiles,
    onFilesPicked,
    onPaste,
    dropActive,
    dropBounds,
    dropHandlers: {
      onDragEnter: claimDrag,
      onDragOver: claimDrag,
      onDragLeave,
      onDrop,
    },
  }
}
