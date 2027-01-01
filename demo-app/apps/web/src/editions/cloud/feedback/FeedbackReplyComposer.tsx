import { Button, FileDropOverlay, IconButton, Textarea } from '@memohai/ui'
import { ArrowUp, ImagePlus, Plus } from 'lucide-react'
import { useRef, type FormEvent, type KeyboardEvent, type MouseEvent } from 'react'
import { SUPPORT_MAX_FILES_PER_MESSAGE } from '@/data'
import { useMessages } from '@/infra/i18n'
import { settings } from '@/shared/settings/native-panel'
import { FeedbackEditor, type FeedbackPage } from './NativeFeedback'
import { FeedbackAttachmentTray } from './FeedbackAttachmentTray'
import { REPLY_INPUT_ID, type FeedbackPreview } from './types'
import { useAttachmentInput } from './useAttachmentInput'
import type { ReplyDraft } from './useReplyDraft'

const INTERACTIVE_SELECTOR =
  'button, a, input, textarea, [role="button"], [contenteditable="true"]'

export interface FeedbackReplyComposerProps {
  readonly nativePage?: FeedbackPage
  readonly draft: ReplyDraft
  readonly onSent: () => void
  readonly onPreview: (preview: FeedbackPreview) => void
}

export function FeedbackReplyComposer({
  draft,
  onSent,
  onPreview,
  nativePage,
}: FeedbackReplyComposerProps) {
  const m = useMessages()
  const { value, sending, canSend, onChange, attachments } = draft
  const fileInputRef = useRef<HTMLInputElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const full = attachments.items.length >= SUPPORT_MAX_FILES_PER_MESSAGE

  const { pickFiles, onFilesPicked, onPaste, dropActive, dropBounds, dropHandlers } =
    useAttachmentInput(fileInputRef, attachments.add, { disabled: sending })

  function handleBlankClick(event: MouseEvent<HTMLDivElement>) {
    if (event.target instanceof Element && event.target.closest(INTERACTIVE_SELECTOR)) {
      return
    }
    textareaRef.current?.focus()
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.nativeEvent.isComposing || event.keyCode === 229) return
    if (
      event.key !== 'Enter' ||
      event.shiftKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey
    ) {
      return
    }
    event.preventDefault()
    void handleSend()
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void handleSend()
  }

  async function handleSend() {
    if (await draft.send()) onSent()
  }

  if (nativePage) {
    return (
      <FeedbackEditor
        page={{
          ...nativePage,
          groups: [
            ...nativePage.groups,
            settings.group(undefined, settings.field('reply', m.feedback_thread_replyLabel(), value, onChange, {
              format: 'multiline', hint: m.feedback_thread_replyPlaceholder(), disabled: sending,
            })),
          ],
        }}
        label={m.feedback_thread_send()}
        attachments={attachments.items}
        onAddFiles={attachments.add}
        onRemoveFile={attachments.remove}
        onPreview={onPreview}
        sending={sending}
        canSend={canSend}
        onSubmit={handleSend}
      />
    )
  }

  return (
    <form noValidate onSubmit={handleSubmit} {...dropHandlers}>
      <div
        role="group"
        aria-label={m.feedback_thread_replyLabel()}
        onClick={handleBlankClick}
        className="flex cursor-text flex-col gap-1.5 rounded-2xl border border-line bg-surface p-2 focus-within:border-line-strong"
      >
        {attachments.items.length > 0 && (
          <FeedbackAttachmentTray
            items={attachments.items}
            disabled={sending}
            onRemove={attachments.remove}
            onPreview={onPreview}
            className="px-1 pt-0.5"
          />
        )}

        <Textarea
          variant="composer"
          autoResize
          id={REPLY_INPUT_ID}
          ref={textareaRef}
          rows={1}
          value={value}
          disabled={sending}
          placeholder={m.feedback_thread_replyPlaceholder()}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={handleKeyDown}
          onPaste={onPaste}
          className="max-h-40 min-h-9 w-full px-2 pt-1 pb-0.5 text-[13.5px] leading-relaxed max-md:px-2.5 max-md:text-[16px]"
        />

        <div className="flex items-center justify-between gap-2">
          <IconButton
            size="sm"
            quiet
            className="max-md:size-9"
            label={m.feedback_attachments_add()}
            disabled={full || sending}
            onClick={pickFiles}
          >
            <Plus size={16} strokeWidth={1.75} aria-hidden="true" />
          </IconButton>

          <Button
            type="submit"
            variant={canSend || sending ? 'primary' : 'secondary'}
            size="xs"
            disabled={!canSend}
            loading={sending}
            aria-label={m.feedback_thread_send()}
            className="size-7 rounded-full p-0 max-md:size-9"
          >
            {!sending && <ArrowUp size={15} strokeWidth={2.25} aria-hidden="true" />}
          </Button>
        </div>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        multiple
        className="hidden"
        onChange={onFilesPicked}
      />

      <FileDropOverlay
        active={dropActive}
        bounds={dropBounds}
        icon={<ImagePlus size={34} strokeWidth={1.5} aria-hidden="true" />}
        label={m.feedback_attachments_dropHere()}
      />
    </form>
  )
}
