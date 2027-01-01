import { useState } from 'react'
import { toast } from 'sonner'
import {
  SUPPORT_BODY_MAX_BYTES,
  createIdempotencyKey,
  payloadFingerprint,
  useAppendSupportMessageMutation,
  useWorkspaceSessionKey,
  type IdempotencyKey,
} from '@/data'
import { useMessages } from '@/infra/i18n'
import { toastApiError } from '@/shared/feedback/toast-error'
import { useDraftAttachments } from './useDraftAttachments'

interface Reply {
  readonly value: string
  readonly sending: boolean
  readonly requestKey?: IdempotencyKey
}

// The support dialog owns drafts for its workspace. Switching tickets unmounts
// the editor, but must not discard files or unlock an in-flight reply.
export function useReplyDraft(ticketId: string, teamId?: string) {
  const m = useMessages()
  const scope = useWorkspaceSessionKey()
  const attachments = useDraftAttachments(ticketId)
  const appendMessage = useAppendSupportMessageMutation()
  const [drafts, setDrafts] = useState<Record<string, Reply>>({})
  const { value = '', sending = false, requestKey } = drafts[ticketId] ?? {}
  const canSend = !sending && (value.trim().length > 0 || attachments.items.length > 0)
  const hasDraft = attachments.hasAny || Object.values(drafts).some((reply) => reply.value.trim() !== '')

  function update(reply: Reply) {
    setDrafts((prev) => ({ ...prev, [ticketId]: reply }))
  }

  function onChange(text: string) {
    update({ value: text, sending: false, requestKey })
  }

  async function send() {
    if (!ticketId || !canSend) return false
    const text = value.trim()
    if (new TextEncoder().encode(text).length > SUPPORT_BODY_MAX_BYTES) {
      toast.error(m.feedback_thread_tooLong())
      return false
    }
    const files = attachments.files
    const key = requestKey ?? createIdempotencyKey()
    const requestId = key.forPayload(payloadFingerprint({ ticket: ticketId, body: text }, files))

    update({ value, sending: true, requestKey: key })
    try {
      await appendMessage.mutateAsync({ scope, teamId, ticketId, requestId, body: text, files })
      update({ value: '', sending: false })
      attachments.clear()
      return true
    } catch (error) {
      update({ value, sending: false, requestKey: key })
      toastApiError(error, m.feedback_thread_sendFailed())
      return false
    }
  }

  return { value, attachments, sending, canSend, hasDraft, onChange, send }
}

export type ReplyDraft = ReturnType<typeof useReplyDraft>
