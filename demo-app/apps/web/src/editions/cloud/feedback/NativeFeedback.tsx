import { marked } from 'marked'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import {
  SUPPORT_MAX_FILE_BYTES,
  SUPPORT_MAX_FILES_PER_MESSAGE,
  SUPPORT_SUBJECT_MAX_LENGTH,
  fetchSupportAttachment,
  type SupportAttachment,
} from '@/data'
import { getBrowserHost } from '@/infra/browser-host'
import { getMessages, useMessages } from '@/infra/i18n'
import { pickSettingsFiles, saveSettingsFile } from '@/infra/native-documents'
import { toastApiError } from '@/shared/feedback/toast-error'
import { classifyMarkdownLink } from '@/shared/markdown/markdown-links'
import { previewImage } from '@/shared/settings/image-preview'
import { NativePanel, settings, type NativePanelProps } from '@/shared/settings/native-panel'
import type { FeedbackFormProps } from './FeedbackForm'
import { NO_BOT, type FeedbackPreview, type FeedbackPreviewItem } from './types'

export interface FeedbackPage extends NativePanelProps {
  preview?: ReactNode
}

// Only support messages use Markdown. Read the same link tokens as Streamdown
// so a URL in a code sample, image or HTML tag doesn't become a separate action.
export function supportLinks(id: string, source: string) {
  const links = new Map<string, string>()
  marked.walkTokens(marked.lexer(source), token => {
    if (token.type !== 'link') return
    const target = classifyMarkdownLink(token.href, token.text)
    if (target?.kind !== 'external') return
    const url = new URL(target.href.startsWith('//') ? `https:${target.href}` : target.href)
    if (!url.username && !url.password) links.set(url.href, token.text || url.host)
  })
  return Array.from(links, ([href, label]) => settings.action(`link:${id}:${href}`, label, () => {
    void getBrowserHost().openExternal(href).catch(() => toast.error(getMessages().common_somethingWentWrong()))
  }, { tone: 'link', description: label === href ? undefined : new URL(href).host }))
}

export function useAttachmentAction(
  teamId: string | undefined,
  onPreview: (preview: FeedbackPreview) => void,
) {
  const m = useMessages()
  const current = useRef<AbortController | null>(null)
  // The preview belongs to the dialog, but its request belongs to this ticket.
  useEffect(() => () => current.current?.abort(), [teamId])
  return (attachment: SupportAttachment) => {
    const name = attachment.filename?.trim() || m.feedback_attachments_untitled()
    const image = attachment.content_type?.startsWith('image/')
    const label = image ? m.feedback_attachments_preview({ name }) : m.feedback_attachments_download({ name })
    return settings.action(`attachment:${attachment.attachment_id}`, label, async () => {
      current.current?.abort()
      const controller = new AbortController()
      current.current = controller
      try {
        const blob = await fetchSupportAttachment(attachment.attachment_id, teamId, controller.signal)
        if (controller.signal.aborted) return
        if (image) onPreview({ items: [{ src: '', blob, name, downloadable: true }], index: 0 })
        else await saveSettingsFile(name, blob)
      } catch (error) {
        if (!controller.signal.aborted) toastApiError(error, m.feedback_attachments_downloadFailed())
      } finally {
        if (current.current === controller) current.current = null
      }
    }, { tone: 'link' })
  }
}

export function NativeFeedbackPreview({ item, close }: { item: FeedbackPreviewItem; close: () => void }) {
  const m = useMessages()
  const [preview, setPreview] = useState<string>()
  useEffect(() => {
    let live = true
    if (!item.blob) return
    void previewImage(item.blob).then(
      data => { if (live) setPreview(data) },
      () => { if (live) setPreview('') },
    )
    return () => { live = false }
  }, [item.blob])
  const blob = item.blob
  return (
    <NativePanel
      name="feedback/preview"
      title={item.name}
      onBack={close}
      loading={Boolean(blob) && preview === undefined}
      groups={[
        settings.group(undefined,
          preview ? settings.image(item.name, preview) : (!blob || preview === '') && settings.info(m.common_loadFailed()),
          item.downloadable && blob && settings.action('download', m.feedback_attachments_download({ name: item.name }),
            () => void saveSettingsFile(item.name, blob).catch(error => toastApiError(error, m.feedback_attachments_downloadFailed())))),
      ]}
    />
  )
}

type FilesProps = Pick<FeedbackFormProps, 'attachments' | 'onAddFiles' | 'onRemoveFile' | 'onPreview' | 'sending' | 'canSend' | 'onSubmit'>

export function FeedbackEditor({ page, attachments, onAddFiles, onRemoveFile, onPreview, sending, canSend, onSubmit, label }:
  FilesProps & { page: FeedbackPage; label: string }) {
  const m = useMessages()
  const [picking, setPicking] = useState(false)
  const remaining = SUPPORT_MAX_FILES_PER_MESSAGE - attachments.length
  async function pick() {
    if (picking || sending || remaining <= 0) return
    setPicking(true)
    try {
      const { files, tooLarge, overflow } = await pickSettingsFiles({ limit: remaining, maxBytes: SUPPORT_MAX_FILE_BYTES })
      if (tooLarge.length) toast.error(m.feedback_attachments_tooLarge({ count: tooLarge.length, names: tooLarge.join(', ') }))
      if (overflow) toast.error(m.feedback_attachments_tooMany({ max: String(SUPPORT_MAX_FILES_PER_MESSAGE) }))
      if (files.length) onAddFiles(files)
    } catch {
      toast.error(m.bots_files_readFailed())
    } finally {
      setPicking(false)
    }
  }
  // Keep the reply controller mounted, including its unsent attachment list.
  if (page.preview) return page.preview
  return (
    <NativePanel
      {...page}
      loading={page.loading || sending || picking}
      groups={[
        ...page.groups,
        settings.group(m.feedback_form_attachments(),
          ...attachments.flatMap(({ id, file, previewUrl }) => [
            previewUrl
              ? settings.action(`preview:${id}`, file.name, () =>
                  onPreview({ items: [{ src: previewUrl, blob: file, name: file.name }], index: 0 }), { tone: 'link' })
              : settings.info(file.name),
            settings.action(`remove:${id}`, m.feedback_attachments_remove({ name: file.name }),
              () => onRemoveFile(id), { tone: 'danger', disabled: sending }),
          ]),
          settings.action('pick', m.feedback_form_addFiles(), pick, {
            disabled: sending || picking || remaining <= 0,
            description: m.feedback_form_privacyNotice(),
          })),
      ]}
      footer={[
        { id: 'send', label, run: onSubmit, tone: 'primary', disabled: !canSend || picking },
        ...page.footer ?? [],
      ]}
    />
  )
}

export function NativeFeedbackForm({ page, ...form }: FeedbackFormProps & { page: FeedbackPage }) {
  const m = useMessages()
  const disabled = form.sending
  return (
    <FeedbackEditor
      {...form}
      label={m.feedback_form_send()}
      page={{
        ...page,
        groups: [
          ...page.groups,
          settings.group(undefined,
            form.followUp && settings.action('unlink', m.feedback_form_unlink(), form.onRemoveFollowUp, {
              description: `#${form.followUp.number} ${form.followUp.subject}`, disabled,
            }),
            settings.choice('bot', m.feedback_form_bot(), form.botId, [
              { label: m.feedback_form_noBot(), value: NO_BOT },
              ...form.bots.flatMap(bot => bot.id ? [{ label: bot.display_name?.trim() || bot.id, value: bot.id }] : []),
            ], form.onBotIdChange, { disabled }),
            settings.field('subject', m.feedback_form_subject(), form.subject, form.onSubjectChange, {
              hint: m.feedback_form_subjectPlaceholder(), maxLength: SUPPORT_SUBJECT_MAX_LENGTH, disabled,
            }),
            settings.field('details', m.feedback_form_details(), form.body, form.onBodyChange, {
              format: 'multiline', hint: m.feedback_form_detailsPlaceholder(), disabled,
              description: form.bodyTooLong ? m.feedback_form_detailsTooLong() : undefined,
            })),
        ],
      }}
    />
  )
}
