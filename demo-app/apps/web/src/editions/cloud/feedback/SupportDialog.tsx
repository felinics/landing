import { useRouterState } from '@tanstack/react-router'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  MobileTopBar,
  MobileTopBarButton,
  Tabs,
  TabsList,
  TabsTrigger,
  TargetScope,
  useIsMobileViewport,
  type UiTargetAttributes,
} from '@memohai/ui'
import { ChevronLeft, X } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState, type Ref } from 'react'
import {
  SUPPORT_BODY_MAX_BYTES,
  SUPPORT_SUBJECT_MAX_LENGTH,
  SUPPORT_TICKET_LIST_LIMIT,
  createIdempotencyKey,
  payloadFingerprint,
  useBotsQuery,
  useCreateSupportTicketMutation,
  useCurrentTeamId,
  useCurrentUserQuery,
  useFeedbackPrefillStore,
  useSupportTicketsQuery,
  useWorkspaceSessionKey,
  type FeedbackPrefill,
  type IdempotencyKey,
} from '@/data'
import { useMessages } from '@/infra/i18n'
import { registerPageLeaveGuard } from '@/infra/page-leave'
import { useMobileBackHandler } from '@/infra/mobile-back-stack'
import { ImageLightboxDialog, useChatRuntimeStore } from '@/modules/chat'
import { useRetainedValue } from '@/shared'
import { toastApiError } from '@/shared/feedback/toast-error'
import {
  normalizeRouteHandle,
  resolveActiveBot,
} from '@/shared/routing'
import { settings, useNativePanel } from '@/shared/settings/native-panel'
import { NativeFeedbackForm, NativeFeedbackPreview, type FeedbackPage } from './NativeFeedback'
import { FeedbackForm } from './FeedbackForm'
import { FeedbackRail } from './FeedbackRail'
import { FeedbackThread } from './FeedbackThread'
import {
  DETAILS_INPUT_ID,
  NO_BOT,
  SUBJECT_INPUT_ID,
  type FeedbackPreview,
  type FollowUpTarget,
} from './types'
import { useDraftAttachments } from './useDraftAttachments'
import { useReplyDraft } from './useReplyDraft'

type FeedbackView = { readonly kind: 'form' } | { readonly kind: 'ticket'; readonly ticketId: string }

interface AppliedPrefillSnapshot {
  readonly subject: string
  readonly body: string
  readonly botId: string | null
}

function clearRevokeTimer(timerRef: { current: ReturnType<typeof setTimeout> | null }) {
  if (timerRef.current !== null) {
    clearTimeout(timerRef.current)
    timerRef.current = null
  }
}

function revokePreviewUrls(
  urlsRef: { current: string[] },
  timerRef: { current: ReturnType<typeof setTimeout> | null },
) {
  clearRevokeTimer(timerRef)
  for (const url of urlsRef.current) {
    URL.revokeObjectURL(url)
  }
  urlsRef.current = []
}

function extractRouteBotHandle(pathname: string): string {
  const match = /^\/@([^/]+)/.exec(pathname)
  return match ? normalizeRouteHandle(match[1]) : ''
}

function focusFormField(hasSubject: boolean) {
  if (typeof document === 'undefined') return
  const targetId = hasSubject ? DETAILS_INPUT_ID : SUBJECT_INPUT_ID
  document.getElementById(targetId)?.focus()
}

export interface SupportDialogProps {
  readonly routeBacked?: boolean
  readonly open: boolean
  readonly onClose: () => void
  readonly targetRef: Ref<HTMLDivElement>
  readonly targetProps: UiTargetAttributes
}

export function SupportDialog({
  routeBacked = false,
  open: isOpen,
  onClose: handleClose,
  targetRef,
  targetProps,
}: SupportDialogProps) {
  const native = useNativePanel()
  const m = useMessages()
  const scope = useWorkspaceSessionKey()
  const isMobile = useIsMobileViewport()
  const pathname = useRouterState({ select: (state) => state.location.pathname })

  const storePendingTicketId = useFeedbackPrefillStore((state) => state.pendingTicketId)

  const { teamId } = useCurrentTeamId()
  const activeChatBotId = useChatRuntimeStore((state) => state.activeBotId)
  const userQuery = useCurrentUserQuery()
  const botsQuery = useBotsQuery({ teamId, enabled: Boolean(teamId) })
  const ticketsQuery = useSupportTicketsQuery({
    teamId,
    enabled: isOpen && Boolean(teamId),
    refetchInterval: isOpen ? 60_000 : false,
    refetchIntervalInBackground: false,
  })
  const createTicket = useCreateSupportTicketMutation()

  const bots = botsQuery.data?.items ?? []
  const tickets = ticketsQuery.data ?? []
  const listFailed = !ticketsQuery.data && Boolean(ticketsQuery.error)
  const hasRail = tickets.length > 0 || listFailed
  const selfUserId = userQuery.data?.id ?? ''

  const [initialPrefill] = useState(() =>
    teamId ? useFeedbackPrefillStore.getState().prefill : null,
  )
  const [initialPendingTicketId] = useState(() =>
    teamId ? useFeedbackPrefillStore.getState().pendingTicketId : null,
  )

  const [view, setView] = useState<FeedbackView>(() =>
    initialPendingTicketId ? { kind: 'ticket', ticketId: initialPendingTicketId } : { kind: 'form' },
  )
  const [pane, setPane] = useState<'list' | 'detail'>('detail')
  const [subject, setSubject] = useState(
    () => initialPrefill?.subject?.slice(0, SUPPORT_SUBJECT_MAX_LENGTH) ?? '',
  )
  const [body, setBody] = useState(() => initialPrefill?.body ?? '')
  const [pickedBotId, setPickedBotId] = useState<string | null>(
    () => initialPrefill?.botId?.trim() || null,
  )
  const [appliedPrefill, setAppliedPrefill] = useState<AppliedPrefillSnapshot | null>(() => {
    if (!initialPrefill) return null
    const nextSubject = initialPrefill.subject?.slice(0, SUPPORT_SUBJECT_MAX_LENGTH) ?? ''
    const nextBody = initialPrefill.body ?? ''
    const nextBotId = initialPrefill.botId?.trim() || null
    return nextSubject || nextBody ? { subject: nextSubject, body: nextBody, botId: nextBotId } : null
  })
  const [followUp, setFollowUp] = useState<FollowUpTarget | null>(null)
  const replyDraft = useReplyDraft(view.kind === 'ticket' ? view.ticketId : '', teamId)
  const [preview, setPreview] = useState<FeedbackPreview | null>(null)

  const attachments = useDraftAttachments()
  const requestKeyRef = useRef<IdempotencyKey | null>(null)
  const ownedPreviewUrlsRef = useRef<string[]>([])
  const revokePreviewTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const focusFormTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const untouchedPrefill =
    appliedPrefill !== null &&
    subject === appliedPrefill.subject &&
    body === appliedPrefill.body &&
    pickedBotId === appliedPrefill.botId &&
    attachments.items.length === 0 &&
    followUp === null

  const hasDraft = (!untouchedPrefill && Boolean(
    subject.trim() || body.trim() || attachments.items.length || followUp,
  )) || replyDraft.hasDraft

  useEffect(() => {
    if (!hasDraft) return
    useFeedbackPrefillStore.setState({ hasDraft: true })
    const unregister = registerPageLeaveGuard(() => true)
    return () => {
      unregister()
      useFeedbackPrefillStore.setState({ hasDraft: false })
    }
  }, [hasDraft])

  const [prevStorePendingTicketId, setPrevStorePendingTicketId] = useState<string | null>(
    initialPendingTicketId,
  )
  const [pendingTargetTicketId, setPendingTargetTicketId] = useState<string | null>(null)
  const [prevOpen, setPrevOpen] = useState(isOpen)

  let nextPendingTargetTicketId = pendingTargetTicketId
  if (storePendingTicketId !== prevStorePendingTicketId) {
    setPrevStorePendingTicketId(storePendingTicketId)
    if (storePendingTicketId && teamId) {
      setView({ kind: 'ticket', ticketId: storePendingTicketId })
      setPane('detail')
      nextPendingTargetTicketId = isOpen ? null : storePendingTicketId
      setPendingTargetTicketId(nextPendingTargetTicketId)
    }
  }

  if (isOpen !== prevOpen) {
    setPrevOpen(isOpen)
    if (!isOpen && untouchedPrefill) {
      setSubject('')
      setBody('')
      setPickedBotId(null)
      setAppliedPrefill(null)
    }
    if (isOpen) {
      if (storePendingTicketId || nextPendingTargetTicketId) {
        if (nextPendingTargetTicketId !== null) {
          setPendingTargetTicketId(null)
        }
      } else {
        setView({ kind: 'form' })
        setPane('detail')
      }
    } else if (preview !== null) {
      setPreview(null)
    }
  }

  const draftSnapshotRef = useRef({
    subject,
    body,
    hasAttachments: attachments.items.length > 0,
    hasFollowUp: followUp !== null,
    hasPickedBot: pickedBotId !== null,
  })
  useLayoutEffect(() => {
    draftSnapshotRef.current = {
      subject,
      body,
      hasAttachments: attachments.items.length > 0,
      hasFollowUp: followUp !== null,
      hasPickedBot: pickedBotId !== null,
    }
  })

  useEffect(() => {
    return () => {
      revokePreviewUrls(ownedPreviewUrlsRef, revokePreviewTimerRef)
      if (focusFormTimerRef.current !== null) {
        clearTimeout(focusFormTimerRef.current)
        focusFormTimerRef.current = null
      }
    }
  }, [])

  useEffect(() => {
    if (!teamId || !storePendingTicketId) return
    useFeedbackPrefillStore.getState().setPendingTicketId(null)
  }, [storePendingTicketId, teamId])

  useEffect(() => {
    if (!teamId) return
    let active = true

    const applyIncomingPrefill = (incoming: FeedbackPrefill) => {
      const snap = draftSnapshotRef.current
      const hadUserDraft = Boolean(
        snap.subject.trim() ||
        snap.body.trim() ||
        snap.hasAttachments ||
        snap.hasFollowUp ||
        snap.hasPickedBot,
      )
      const nextSubject =
        !snap.subject.trim() && incoming.subject
          ? incoming.subject.slice(0, SUPPORT_SUBJECT_MAX_LENGTH)
          : undefined
      const nextBody = !snap.body.trim() && incoming.body ? incoming.body : undefined

      if (nextSubject !== undefined) {
        setSubject(nextSubject)
      }
      if (nextBody !== undefined) {
        setBody(nextBody)
      }
      const nextBotId = incoming.botId?.trim() && !snap.hasPickedBot ? incoming.botId.trim() : null
      if (nextBotId) {
        setPickedBotId(nextBotId)
      }
      if (!hadUserDraft && (nextSubject !== undefined || nextBody !== undefined)) {
        setAppliedPrefill({
          subject: nextSubject ?? snap.subject,
          body: nextBody ?? snap.body,
          botId: nextBotId,
        })
      }
      setView({ kind: 'form' })
      setPane('detail')
    }

    const store = useFeedbackPrefillStore.getState()
    if (store.prefill) {
      const consumed = store.consumePrefill()
      if (consumed && consumed !== initialPrefill) {
        queueMicrotask(() => {
          if (active) applyIncomingPrefill(consumed)
        })
      }
    }

    const unsubscribe = useFeedbackPrefillStore.subscribe((state) => {
      if (state.prefill) {
        const next = state.consumePrefill()
        if (next) applyIncomingPrefill(next)
      }
    })

    return () => {
      active = false
      unsubscribe()
    }
  }, [initialPrefill, teamId])

  useEffect(() => {
    if (!preview || preview.items.length <= 1) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'ArrowLeft') {
        event.preventDefault()
        setPreview((current) =>
          current
            ? {
                ...current,
                index: (current.index - 1 + current.items.length) % current.items.length,
              }
            : null,
        )
      } else if (event.key === 'ArrowRight') {
        event.preventDefault()
        setPreview((current) =>
          current
            ? {
                ...current,
                index: (current.index + 1) % current.items.length,
              }
            : null,
        )
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [preview])

  function openPreview(next: FeedbackPreview) {
    revokePreviewUrls(ownedPreviewUrlsRef, revokePreviewTimerRef)
    const ownedUrls: string[] = []
    const items = next.items.map((item) => {
      if (!item.blob) return item
      const ownedSrc = URL.createObjectURL(item.blob)
      ownedUrls.push(ownedSrc)
      return { ...item, src: ownedSrc }
    })
    ownedPreviewUrlsRef.current = ownedUrls
    setPreview({ items, index: next.index })
  }

  function closePreview() {
    setPreview(null)
    clearRevokeTimer(revokePreviewTimerRef)
    if (ownedPreviewUrlsRef.current.length > 0) {
      revokePreviewTimerRef.current = setTimeout(() => {
        revokePreviewTimerRef.current = null
        revokePreviewUrls(ownedPreviewUrlsRef, revokePreviewTimerRef)
      }, 250)
    }
  }

  const routeHandle = extractRouteBotHandle(pathname)
  const routeBot = routeHandle ? resolveActiveBot(bots, routeHandle) : null
  const candidateDefaultBotId = routeBot?.id ?? activeChatBotId ?? ''
  const defaultBotId =
    candidateDefaultBotId && bots.some((bot) => bot.id === candidateDefaultBotId)
      ? candidateDefaultBotId
      : NO_BOT
  const effectiveBotId =
    pickedBotId !== null
      ? pickedBotId === NO_BOT || bots.some((bot) => bot.id === pickedBotId)
        ? pickedBotId
        : defaultBotId
      : defaultBotId

  const trimmedSubject = subject.trim()
  const trimmedBody = body.trim()
  const bodyTooLong = new TextEncoder().encode(trimmedBody).length > SUPPORT_BODY_MAX_BYTES
  const canSend =
    !createTicket.isPending &&
    trimmedSubject.length > 0 &&
    !bodyTooLong &&
    (trimmedBody.length > 0 || attachments.items.length > 0)

  function withBotLine(rawBody: string): string {
    if (effectiveBotId === NO_BOT) return rawBody
    const bot = bots.find((item) => item.id === effectiveBotId)
    if (!bot?.id) return rawBody
    const label = bot.display_name || bot.name || bot.id
    const line = `Bot: ${label} (${bot.id})`
    return rawBody ? `${rawBody}\n\n---\n${line}` : line
  }

  function resetDraft() {
    setAppliedPrefill(null)
    setSubject('')
    setBody('')
    attachments.clear()
    setFollowUp(null)
    setPickedBotId(null)
  }

  function scheduleFormFocus(hasSubject: boolean) {
    if (focusFormTimerRef.current !== null) {
      clearTimeout(focusFormTimerRef.current)
    }
    focusFormTimerRef.current = setTimeout(() => {
      focusFormTimerRef.current = null
      focusFormField(hasSubject)
    }, 0)
  }

  function showForm() {
    setView({ kind: 'form' })
    setPane('detail')
  }

  function openNewFeedback() {
    showForm()
    scheduleFormFocus(Boolean(subject.trim()))
  }

  function openTicket(ticketId: string) {
    setView({ kind: 'ticket', ticketId })
    setPane('detail')
  }

  function handleBackToList() {
    const previousTicketId = view.kind === 'ticket' ? view.ticketId : null
    setPane('list')
    if (typeof document !== 'undefined') {
      requestAnimationFrame(() => {
        const row = previousTicketId
          ? document.querySelector<HTMLElement>(`[data-ticket-id="${CSS.escape(previousTicketId)}"]`)
          : null
        const fallbackTab = document.querySelector<HTMLElement>(
          '[data-feedback-panel] [role="tab"][aria-selected="true"]',
        )
        ;(row ?? fallbackTab)?.focus()
      })
    }
  }

  function handleStartFollowUp(target: FollowUpTarget) {
    setAppliedPrefill(null)
    setFollowUp(target)
    const nextHasSubject = Boolean(subject.trim() || target.subject)
    if (!subject.trim()) {
      setSubject(target.subject.slice(0, SUPPORT_SUBJECT_MAX_LENGTH))
    }
    setView({ kind: 'form' })
    setPane('detail')
    scheduleFormFocus(nextHasSubject)
  }

  async function handleSubmitForm() {
    if (!canSend) return
    const nextSubject = trimmedSubject
    const nextBody = withBotLine(trimmedBody)
    const files = attachments.files
    const followUpOfTicketId = followUp?.ticketId
    if (!requestKeyRef.current) {
      requestKeyRef.current = createIdempotencyKey()
    }
    const requestId = requestKeyRef.current.forPayload(
      payloadFingerprint({ subject: nextSubject, body: nextBody, followUpOfTicketId }, files),
    )

    try {
      const result = await createTicket.mutateAsync({
        scope,
        teamId,
        requestId,
        subject: nextSubject,
        body: nextBody,
        followUpOfTicketId,
        files,
      })
      requestKeyRef.current.reset()
      const createdTicketId = result.ticket?.ticket_id
      resetDraft()
      if (createdTicketId) {
        openTicket(createdTicketId)
      }
    } catch (error) {
      toastApiError(error, m.feedback_form_sendFailed())
    }
  }

  const screen: 'form' | 'list' | 'ticket' =
    !hasRail || (pane === 'detail' && view.kind === 'form')
      ? 'form'
      : pane === 'list'
        ? 'list'
        : 'ticket'

  const historyCount =
    tickets.length >= SUPPORT_TICKET_LIST_LIMIT
      ? `${SUPPORT_TICKET_LIST_LIMIT}+`
      : String(tickets.length)

  const activePreviewItem = preview ? (preview.items[preview.index] ?? null) : null

  useMobileBackHandler(
    (source) => {
      if (!isOpen) return false
      if (activePreviewItem) {
        closePreview()
        return true
      }
      if (hasRail && screen === 'ticket') {
        handleBackToList()
        return true
      }
      if (source === 'browser' && routeBacked) return 'history'
      handleClose()
      return true
    },
    isMobile && isOpen,
    35,
  )
  const displayPreview = useRetainedValue(preview)
  const displayPreviewItem = useRetainedValue(activePreviewItem)
  const previewTitle =
    displayPreview && displayPreview.items.length > 1 && displayPreviewItem
      ? `${displayPreviewItem.name} (${displayPreview.index + 1}/${displayPreview.items.length})`
      : (displayPreviewItem?.name ?? '')

  const form = {
    subject,
    body,
    onSubjectChange: setSubject,
    onBodyChange: setBody,
    botId: effectiveBotId,
    onBotIdChange: setPickedBotId,
    bots,
    followUp,
    onRemoveFollowUp: () => setFollowUp(null),
    attachments: attachments.items,
    onAddFiles: attachments.add,
    onRemoveFile: attachments.remove,
    onPreview: openPreview,
    bodyTooLong,
    sending: createTicket.isPending,
    canSend,
    onSubmit: () => void handleSubmitForm(),
    onCancel: handleClose,
  }

  if (native) {
    if (!isOpen) return null
    const page: FeedbackPage = {
      // Form and history are tabs. Only the ticket and preview push a child page.
      name: 'feedback',
      pageTarget: 'settings.feedback',
      title: m.feedback_title(),
      onBack: screen === 'ticket' ? handleBackToList : handleClose,
      preview: activePreviewItem && (
        <NativeFeedbackPreview key={activePreviewItem.src} item={activePreviewItem} close={closePreview} />
      ),
      groups: [
        hasRail && screen !== 'ticket' && settings.group(undefined, settings.choice(
          'section', m.feedback_title(), screen, [
            { label: m.feedback_newFeedback(), value: 'form' },
            { label: ticketsQuery.data ? m.feedback_historyCount({ count: historyCount }) : m.feedback_historyEntry(), value: 'list' },
          ], next => next === 'form' ? showForm() : setPane('list'), { tabs: true })),
      ],
    }
    if (screen === 'list') {
      return (
        <FeedbackRail
          nativePage={page}
          tickets={tickets}
          loading={!ticketsQuery.data && ticketsQuery.isLoading}
          failed={listFailed}
          selfUserId={selfUserId}
          onSelect={openTicket}
          onRetry={() => void ticketsQuery.refetch()}
        />
      )
    }
    if (screen === 'ticket' && view.kind === 'ticket') {
      return (
        <FeedbackThread
          key={view.ticketId}
          nativePage={page}
          ticketId={view.ticketId}
          teamId={teamId}
          selfUserId={selfUserId}
          replyDraft={replyDraft}
          onFollowUp={handleStartFollowUp}
          onOpenTicket={openTicket}
          onPreview={openPreview}
        />
      )
    }
    return <NativeFeedbackForm {...form} page={page} />
  }

  return (
    <TargetScope prefix="settings.feedback">
      <Dialog
        open={isOpen}
        onOpenChange={(nextOpen, eventDetails) => {
          if (
            !nextOpen
            && eventDetails?.reason === 'escape-key'
            && typeof document !== 'undefined'
            && document.documentElement.dataset.mobileBackTransientDismiss === 'true'
          ) {
            eventDetails.cancel()
            return
          }
          if (!nextOpen) handleClose()
        }}
      >
        <DialogContent
          ref={targetRef}
          {...targetProps}
          mobilePresentation="fullscreen"
          size="md"
          showClose={!isMobile}
          data-feedback-panel=""
          data-mobile-back-managed={isMobile ? 'true' : undefined}
          initialFocus={
            screen === 'form'
              ? () => {
                  if (typeof document === 'undefined') return true
                  const id = subject.trim() ? DETAILS_INPUT_ID : SUBJECT_INPUT_ID
                  return document.getElementById(id) ?? true
                }
              : undefined
          }
          className="overflow-hidden md:h-140"
        >
          {isMobile ? (
            <>
              {hasRail && screen === 'ticket' ? (
                <MobileTopBar
                  surface="modal"
                  onBack={handleBackToList}
                  backLabel={m.feedback_historyEntry()}
                  renderTitle={(titleClass) => (
                    <DialogTitle className={titleClass}>{m.feedback_title()}</DialogTitle>
                  )}
                />
              ) : (
                <MobileTopBar
                  surface="modal"
                  leading={
                    <MobileTopBarButton label={m.common_close()} onClick={handleClose}>
                      <X size={20} strokeWidth={1.85} aria-hidden="true" />
                    </MobileTopBarButton>
                  }
                  renderTitle={(titleClass) => (
                    <DialogTitle className={titleClass}>{m.feedback_title()}</DialogTitle>
                  )}
                />
              )}

              {hasRail && screen !== 'ticket' && (
                <div className="shrink-0 border-b border-line bg-modal px-4 py-2">
                  <Tabs
                    value={screen === 'list' ? 'list' : 'form'}
                    onValueChange={(nextTab) => {
                      if (nextTab === 'form') {
                        openNewFeedback()
                      } else if (nextTab === 'list') {
                        setPane('list')
                      }
                    }}
                  >
                    <TabsList variant="pill" className="grid w-full grid-cols-2 p-1">
                      <TabsTrigger value="form" className="h-9 text-[13.5px]">
                        {m.feedback_newFeedback()}
                      </TabsTrigger>
                      <TabsTrigger value="list" className="h-9 text-[13.5px]">
                        {ticketsQuery.data
                          ? m.feedback_historyCount({ count: historyCount })
                          : m.feedback_historyEntry()}
                      </TabsTrigger>
                    </TabsList>
                  </Tabs>
                </div>
              )}
            </>
          ) : (
            <DialogHeader className="-mt-2 min-h-8 justify-center">
              {hasRail ? (
                <>
                  <DialogTitle className="sr-only">{m.feedback_title()}</DialogTitle>
                  {screen === 'ticket' ? (
                    <button
                      type="button"
                      onClick={handleBackToList}
                      className="flex h-8 min-w-0 items-center gap-1.5 text-[14px] font-medium text-ink-3 outline-none transition-colors hover:text-ink focus-visible:rounded-xs focus-visible:ring-2 focus-visible:ring-accent"
                    >
                      <ChevronLeft size={16} strokeWidth={1.75} className="shrink-0" aria-hidden="true" />
                      <span className="truncate">{m.feedback_historyEntry()}</span>
                    </button>
                  ) : (
                    <Tabs
                      value={screen === 'list' ? 'list' : 'form'}
                      onValueChange={(nextTab) => {
                        if (nextTab === 'form') {
                          showForm()
                        } else if (nextTab === 'list') {
                          setPane('list')
                        }
                      }}
                      className="min-w-0"
                    >
                      <TabsList
                        variant="underline"
                        aria-label={m.feedback_title()}
                        className="w-fit border-transparent"
                      >
                        <TabsTrigger value="form" className="h-8 px-0">
                          {m.feedback_newFeedback()}
                        </TabsTrigger>
                        <TabsTrigger value="list" className="h-8 px-0">
                          {ticketsQuery.data
                            ? m.feedback_historyCount({ count: historyCount })
                            : m.feedback_historyEntry()}
                        </TabsTrigger>
                      </TabsList>
                    </Tabs>
                  )}
                </>
              ) : (
                <DialogTitle>{m.feedback_title()}</DialogTitle>
              )}
            </DialogHeader>
          )}

          <DialogDescription className="sr-only">{m.feedback_description()}</DialogDescription>

          {screen === 'list' ? (
            <div className={isMobile ? 'flex min-h-0 flex-1 flex-col' : 'mt-4 flex min-h-0 flex-1 flex-col'}>
              <FeedbackRail
                tickets={tickets}
                loading={!ticketsQuery.data && ticketsQuery.isLoading}
                failed={listFailed}
                selfUserId={selfUserId}
                onSelect={openTicket}
                onRetry={() => void ticketsQuery.refetch()}
                className="min-h-0 flex-1"
              />
            </div>
          ) : screen === 'ticket' && view.kind === 'ticket' ? (
            <div
              className={
                isMobile
                  ? 'flex min-h-0 flex-1 flex-col px-4 pt-3 pb-[calc(var(--safe-bottom)+12px)]'
                  : 'mt-4 flex min-h-0 flex-1 flex-col'
              }
            >
              <FeedbackThread
                key={view.ticketId}
                ticketId={view.ticketId}
                teamId={teamId}
                selfUserId={selfUserId}
                replyDraft={replyDraft}
                onFollowUp={handleStartFollowUp}
                onOpenTicket={openTicket}
                onPreview={openPreview}
              />
            </div>
          ) : (
            <FeedbackForm {...form} windowDrop={isOpen && !activePreviewItem} />
          )}

          <ImageLightboxDialog
            open={Boolean(activePreviewItem)}
            onOpenChange={(nextOpen) => {
              if (!nextOpen) closePreview()
            }}
            src={displayPreviewItem?.src}
            title={previewTitle}
            downloadName={displayPreviewItem?.downloadable ? displayPreviewItem.name : undefined}
          />
        </DialogContent>
      </Dialog>
    </TargetScope>
  )
}
