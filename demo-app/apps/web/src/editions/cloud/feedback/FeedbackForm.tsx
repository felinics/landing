import {
  Button,
  DialogFooter,
  FieldStack,
  FileDropOverlay,
  FormStack,
  Input,
  ScrollArea,
  Textarea,
  useIsMobileViewport,
} from '@memohai/ui'
import { ImagePlus, Paperclip, Plus } from 'lucide-react'
import { useLayoutEffect, useRef, type FormEvent, type KeyboardEvent } from 'react'
import { SUPPORT_MAX_FILES_PER_MESSAGE, SUPPORT_SUBJECT_MAX_LENGTH } from '@/data'
import { useMessages } from '@/infra/i18n'
import { BotSelect, type BotSelectItem } from '@/shared/bot-select'
import { FeedbackAttachmentTray } from './FeedbackAttachmentTray'
import {
  DETAILS_INPUT_ID,
  NO_BOT,
  SUBJECT_INPUT_ID,
  type FeedbackPreview,
  type FollowUpTarget,
} from './types'
import { useAttachmentInput } from './useAttachmentInput'
import type { DraftAttachment } from './useDraftAttachments'

export interface FeedbackFormProps {
  readonly subject: string
  readonly body: string
  readonly onSubjectChange: (value: string) => void
  readonly onBodyChange: (value: string) => void
  readonly botId: string
  readonly onBotIdChange: (botId: string) => void
  readonly bots: readonly BotSelectItem[]
  readonly followUp: FollowUpTarget | null
  readonly onRemoveFollowUp: () => void
  readonly attachments: readonly DraftAttachment[]
  readonly onAddFiles: (files: readonly File[]) => void
  readonly onRemoveFile: (id: string) => void
  readonly onPreview: (preview: FeedbackPreview) => void
  readonly bodyTooLong: boolean
  readonly sending: boolean
  readonly canSend: boolean
  readonly onSubmit: () => void
  readonly onCancel?: () => void
}

export function FeedbackForm({
  subject,
  body,
  onSubjectChange,
  onBodyChange,
  botId,
  onBotIdChange,
  bots,
  followUp,
  onRemoveFollowUp,
  attachments,
  onAddFiles,
  onRemoveFile,
  onPreview,
  bodyTooLong,
  sending,
  canSend,
  onSubmit,
  onCancel,
  windowDrop,
}: FeedbackFormProps & { windowDrop: boolean }) {
  const m = useMessages()
  const isMobile = useIsMobileViewport()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const trayRef = useRef<HTMLDivElement>(null)
  const hasAttachments = attachments.length > 0
  const full = attachments.length >= SUPPORT_MAX_FILES_PER_MESSAGE

  const { pickFiles, onFilesPicked, onPaste, dropActive } =
    useAttachmentInput(fileInputRef, onAddFiles, { disabled: sending, windowDrop })

  // Keep the last row and the add button above the pinned footer on short viewports.
  useLayoutEffect(() => {
    if (attachments.length) trayRef.current?.scrollIntoView({ block: 'nearest' })
  }, [attachments.length])

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    onSubmit()
  }

  function isImeComposing(event: KeyboardEvent<HTMLElement>): boolean {
    return event.nativeEvent.isComposing || event.keyCode === 229 || event.nativeEvent.keyCode === 229
  }

  function handleSubjectKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter' && isImeComposing(event)) {
      event.preventDefault()
    }
  }

  function handleTextareaKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (isImeComposing(event)) return
    if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
      event.preventDefault()
      onSubmit()
    }
  }

  const attachmentField = (
    <FieldStack
      label={m.feedback_form_attachments()}
      labelTrailing={
        <span className="text-[12px] leading-none text-ink-3 tabular-nums">
          {attachments.length}/{SUPPORT_MAX_FILES_PER_MESSAGE}
        </span>
      }
    >
      <div ref={trayRef} className="flex scroll-mb-2 flex-wrap items-center gap-2">
        <FeedbackAttachmentTray
          variant="form"
          items={attachments}
          disabled={sending}
          onRemove={onRemoveFile}
          onPreview={onPreview}
        />
        {!full && (
          <Button
            type="button"
            variant="secondary"
            shape="rounded"
            disabled={sending}
            onClick={pickFiles}
            aria-label={hasAttachments ? m.feedback_form_addFiles() : undefined}
            className={hasAttachments
              ? 'size-14 p-0 text-ink-2 hover:text-ink'
              : 'h-auto min-h-20 w-full px-4 py-3 text-[14px] font-normal whitespace-normal text-ink-2 hover:text-ink'}
          >
            {hasAttachments ? (
              <Plus size={18} strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <>
                <Paperclip size={18} strokeWidth={1.75} className="shrink-0" aria-hidden="true" />
                {isMobile ? m.feedback_form_addFiles() : m.feedback_form_dropHint()}
              </>
            )}
          </Button>
        )}
      </div>
    </FieldStack>
  )

  return (
    <form
      noValidate
      onSubmit={handleSubmit}
      onPaste={onPaste}
      className="flex min-h-0 flex-1 flex-col"
    >
      {isMobile ? (
        <ScrollArea overscroll="y" className="min-h-0 flex-1" viewportClassName="px-4 pt-4 pb-6">
          <FormStack>
            {followUp && (
              <FieldStack label={m.feedback_form_followUpOf()}>
                <div className="flex min-h-11 min-w-0 items-center justify-between gap-2 rounded-xl border border-card-border bg-rail px-3 py-2 text-[13.5px] text-ink">
                  <span className="min-w-0 truncate">
                    #{followUp.number} {followUp.subject}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-9 shrink-0"
                    disabled={sending}
                    onClick={onRemoveFollowUp}
                  >
                    {m.feedback_form_unlink()}
                  </Button>
                </div>
              </FieldStack>
            )}

            <FieldStack label={m.feedback_form_bot()}>
              <BotSelect
                value={botId}
                onValueChange={onBotIdChange}
                bots={bots}
                showStatus={false}
                allLabel={m.feedback_form_noBot()}
                allValue={NO_BOT}
                disabled={sending}
                size="md"
                className="w-full"
              />
            </FieldStack>

            <FieldStack label={m.feedback_form_subject()} htmlFor={SUBJECT_INPUT_ID}>
              <Input
                id={SUBJECT_INPUT_ID}
                value={subject}
                maxLength={SUPPORT_SUBJECT_MAX_LENGTH}
                autoComplete="off"
                placeholder={m.feedback_form_subjectPlaceholder()}
                disabled={sending}
                onChange={(event) => onSubjectChange(event.target.value)}
                onKeyDown={handleSubjectKeyDown}
              />
            </FieldStack>

            <FieldStack
              label={m.feedback_form_details()}
              htmlFor={DETAILS_INPUT_ID}
              error={bodyTooLong ? m.feedback_form_detailsTooLong() : undefined}
            >
              <Textarea
                id={DETAILS_INPUT_ID}
                value={body}
                invalid={bodyTooLong}
                disabled={sending}
                placeholder={m.feedback_form_detailsPlaceholder()}
                className="min-h-32 max-h-60"
                onChange={(event) => onBodyChange(event.target.value)}
                onKeyDown={handleTextareaKeyDown}
              />
            </FieldStack>

            {attachmentField}
          </FormStack>
        </ScrollArea>
      ) : (
        <ScrollArea
          overscroll="y"
          className="-mx-5 mt-4 min-h-0 flex-1"
          viewportClassName="px-5 pt-0.5 pb-2"
          contentClassName="h-full"
        >
          <FormStack className="flex h-full flex-col">
            {followUp && (
              <FieldStack label={m.feedback_form_followUpOf()}>
                <div className="flex min-w-0 items-center justify-between gap-2 rounded-xl border border-card-border bg-rail px-3 py-2 text-[13px] text-ink">
                  <span className="min-w-0 truncate">
                    #{followUp.number} {followUp.subject}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    className="shrink-0"
                    disabled={sending}
                    onClick={onRemoveFollowUp}
                  >
                    {m.feedback_form_unlink()}
                  </Button>
                </div>
              </FieldStack>
            )}

            <FieldStack label={m.feedback_form_bot()}>
              <BotSelect
                value={botId}
                onValueChange={onBotIdChange}
                bots={bots}
                showStatus={false}
                allLabel={m.feedback_form_noBot()}
                allValue={NO_BOT}
                disabled={sending}
                className="w-full"
              />
            </FieldStack>

            <FieldStack label={m.feedback_form_subject()} htmlFor={SUBJECT_INPUT_ID}>
              <Input
                id={SUBJECT_INPUT_ID}
                value={subject}
                maxLength={SUPPORT_SUBJECT_MAX_LENGTH}
                autoComplete="off"
                placeholder={m.feedback_form_subjectPlaceholder()}
                disabled={sending}
                onChange={(event) => onSubjectChange(event.target.value)}
                onKeyDown={handleSubjectKeyDown}
              />
            </FieldStack>

            <FieldStack
              label={m.feedback_form_details()}
              className="flex flex-1 flex-col"
              htmlFor={DETAILS_INPUT_ID}
              error={bodyTooLong ? m.feedback_form_detailsTooLong() : undefined}
            >
              <Textarea
                id={DETAILS_INPUT_ID}
                value={body}
                invalid={bodyTooLong}
                disabled={sending}
                placeholder={m.feedback_form_detailsPlaceholder()}
                className="min-h-20 max-h-56 grow"
                onChange={(event) => onBodyChange(event.target.value)}
                onKeyDown={handleTextareaKeyDown}
              />
            </FieldStack>

            {attachmentField}
          </FormStack>
        </ScrollArea>
      )}

      {isMobile ? (
        <div className="shrink-0 border-t border-line bg-modal px-4 pt-3 pb-[calc(var(--safe-bottom)+12px)]">
          <Button
            type="submit"
            variant="primary"
            size="lg"
            className="h-12 w-full rounded-xl text-[15.5px] font-medium"
            loading={sending}
            disabled={!canSend}
          >
            {m.feedback_form_send()}
          </Button>
        </div>
      ) : (
        <DialogFooter className="shrink-0">
          {onCancel && (
            <Button type="button" variant="secondary" size="sm" onClick={onCancel}>
              {m.common_cancel()}
            </Button>
          )}
          <Button type="submit" variant="primary" size="sm" loading={sending} disabled={!canSend}>
            {m.feedback_form_send()}
          </Button>
        </DialogFooter>
      )}

      <input
        ref={fileInputRef}
        type="file"
        multiple
        className="hidden"
        onChange={onFilesPicked}
      />

      <FileDropOverlay
        active={windowDrop && dropActive}
        icon={<ImagePlus size={34} strokeWidth={1.5} aria-hidden="true" />}
        label={m.feedback_attachments_dropHere()}
      />
    </form>
  )
}
