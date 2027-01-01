import {
  Button,
  CalloutBanner,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  FieldStack,
  Input,
  Spinner,
  useCopyFeedback,
} from '@memohai/ui'
import { useIsMutating, useQueryClient } from '@tanstack/react-query'
import { Check, Copy, Link2Off, RefreshCw } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import {
  currentWorkspaceSessionKey,
  teamInviteFilter,
  useDisableTeamInviteLinkMutation,
  useInviteTeamMemberMutation,
  useRegenerateTeamInviteLinkMutation,
  useTeamInviteLinkQuery,
  workspaceSessionKey,
} from '@/data'
import { getMessages, useLocale, useMessages } from '@/infra/i18n'
import { formatLocalizedApiError, toastApiError } from '@/shared/feedback/toast-error'
import { formatDateTime } from '@/shared/format'
import { NativePanel, settings, useNativePanel } from '@/shared/settings/native-panel'
import { copySensitiveText } from '@/infra/native-mobile'
import { TargetLink, useTargetOrchestrator } from '@/shared/targets'
import { EMAIL_PATTERN, inviteUrlFromToken } from './team-helpers'

export interface InviteMemberDialogProps {
  readonly open: boolean
  readonly onOpenChange: (open: boolean) => void
  readonly teamId: string
  readonly actorId: string
  readonly seatNotice?: string
}

function useInvitation({
  open,
  onOpenChange,
  teamId,
  actorId,
  seatNotice,
}: InviteMemberDialogProps) {
  const m = useMessages()
  const native = useNativePanel()
  const { locale } = useLocale()
  const inviteMember = useInviteTeamMemberMutation()
  const regenerateLink = useRegenerateTeamInviteLinkMutation()
  const disableLink = useDisableTeamInviteLinkMutation()
  const inviteLinkCopy = useCopyFeedback(1500)
  const scope = workspaceSessionKey(actorId, teamId)
  const stillHere = () => scope && currentWorkspaceSessionKey() === scope

  const [email, setEmail] = useState('')
  const queryClient = useQueryClient()
  const inviteFilter = teamInviteFilter(teamId, email)
  const sending = useIsMutating(inviteFilter) > 0
  const link = useTeamInviteLinkQuery(teamId, { enabled: open })
  const inviteLink = link.data
  const inviteLinkBusy = link.fetchStatus !== 'idle' || regenerateLink.isPending || disableLink.isPending
  const workspaceInviteUrl = link.isSuccess && !inviteLinkBusy ? inviteUrlFromToken(inviteLink?.invite_token) : ''

  function handleOpenChange(next: boolean) {
    if (!next) {
      inviteMember.reset()
      setEmail('')
    }
    onOpenChange(next)
  }

  const inviteLinkMetaText = workspaceInviteUrl
    ? m.people_inviteLinkMeta({
        expires: formatDateTime(inviteLink?.expires_at, {
          locale,
          fallback: m.people_never(),
        }),
        count: inviteLink?.usage_count ?? 0,
      })
    : m.people_inviteLinkEmptyMeta()

  async function handleCopyInviteLink() {
    if (!stillHere() || !workspaceInviteUrl || !inviteLink?.expires_at || Date.parse(inviteLink.expires_at) <= Date.now()) return
    const ok = native ? await copySensitiveText(workspaceInviteUrl) : await inviteLinkCopy.copy(workspaceInviteUrl)
    if (!stillHere()) return
    if (ok) {
      toast.success(m.people_inviteLinkCopied())
    } else {
      toast.error(m.people_copyInviteLinkFailed())
    }
  }

  async function handleRegenerateInviteLink() {
    if (!teamId || inviteLinkBusy || !link.isSuccess) return
    try {
      await regenerateLink.mutateAsync({ teamId, actorId })
      if (stillHere()) toast.success(m.people_inviteLinkRegenerated())
    } catch (error) {
      if (!stillHere()) return
      void link.refetch()
      toastApiError(error, getMessages().people_inviteLinkActionFailed(), { prefixFallback: true })
    }
  }

  async function handleDisableInviteLink() {
    if (!teamId || !workspaceInviteUrl || inviteLinkBusy) return
    try {
      await disableLink.mutateAsync({ teamId, actorId })
      if (stillHere()) toast.success(m.common_disabled())
    } catch (error) {
      if (!stillHere()) return
      void link.refetch()
      toastApiError(error, getMessages().people_inviteLinkActionFailed(), { prefixFallback: true })
    }
  }

  async function handleSubmitInvite(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault()
    // A second submit can arrive before the button re-renders.
    if (!teamId || queryClient.isMutating(inviteFilter)) return
    if (seatNotice) {
      toast.error(seatNotice)
      return
    }
    const trimmed = email.trim()
    if (!trimmed) {
      toast.error(m.people_emailRequired())
      return
    }
    if (!EMAIL_PATTERN.test(trimmed)) {
      toast.error(m.people_emailInvalid())
      return
    }

    try {
      // Reset detaches this dialog's close callback, but the sender still gets the result.
      await inviteMember.mutateAsync(
        { teamId, actorId, email: trimmed, preferredLocale: locale },
        { onSuccess: () => handleOpenChange(false) },
      )
      if (stillHere()) toast.success(m.people_inviteSent())
    } catch (error) {
      if (stillHere()) toastApiError(error, m.people_inviteFailed(), { prefixFallback: true })
    }
  }

  return {
    inviteMember, regenerateLink, disableLink, inviteLinkCopy, link, email, setEmail, sending,
    inviteLinkMetaText, inviteLinkBusy, workspaceInviteUrl, handleOpenChange, handleCopyInviteLink,
    handleRegenerateInviteLink, handleDisableInviteLink, handleSubmitInvite,
  }
}

export function InviteMemberDialog(props: InviteMemberDialogProps) {
  const m = useMessages()
  const native = useNativePanel()
  const targets = useTargetOrchestrator()
  const { open, seatNotice } = props
  const {
    inviteMember, regenerateLink, disableLink, inviteLinkCopy, link, email, setEmail, sending,
    inviteLinkMetaText, inviteLinkBusy, workspaceInviteUrl, handleOpenChange, handleCopyInviteLink,
    handleRegenerateInviteLink, handleDisableInviteLink, handleSubmitInvite,
  } = useInvitation(props)

  if (native) {
    return (
      <NativePanel
        name="team/invite"
        title={m.people_inviteMember()}
        onBack={() => { if (!inviteMember.isPending) handleOpenChange(false) }}
        loading={inviteLinkBusy || sending}
        groups={[
          settings.group(undefined,
            settings.info(m.people_inviteDescription()),
            settings.field('email', m.people_email(), email, setEmail, {
              format: 'email', hint: m.people_emailPlaceholder(), description: seatNotice,
              disabled: inviteMember.isPending || Boolean(seatNotice),
            }),
            Boolean(seatNotice) && targets && settings.action('plans', m.targets_actions_viewPlans(), () => {
              handleOpenChange(false)
              targets.invokeTarget({ target: 'plans' })
            }, { tone: 'link' }),
            settings.action('invite', m.people_sendInvite(), () => handleSubmitInvite(),
              { tone: 'primary', disabled: sending || Boolean(seatNotice) })),
          settings.group(m.people_inviteLinkTitle(),
            settings.info(m.people_inviteLinkDescription(), link.isError
              ? formatLocalizedApiError(link.error, m.common_loadFailed(), { m }).message : inviteLinkMetaText),
            link.isError && settings.action('retry', m.common_retry(), () => void link.refetch()),
            Boolean(workspaceInviteUrl) && settings.action('copy', m.people_copyInviteLink(), handleCopyInviteLink,
              { disabled: inviteLinkBusy }),
            settings.action('create', workspaceInviteUrl ? m.people_regenerateInviteLink() : m.common_create(),
              handleRegenerateInviteLink, { disabled: inviteLinkBusy || !link.isSuccess }),
            Boolean(workspaceInviteUrl) && settings.action('disable', m.bots_channels_actionDisable(), handleDisableInviteLink,
              { disabled: inviteLinkBusy, tone: 'danger' })),
        ]}
      />
    )
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent size="md">
        <form onSubmit={handleSubmitInvite} noValidate>
          <DialogHeader>
            <DialogTitle>{m.people_inviteMember()}</DialogTitle>
            <DialogDescription>{m.people_inviteDescription()}</DialogDescription>
          </DialogHeader>

          <div className="mt-4 flex flex-col gap-4">
            <div className="space-y-3 rounded-xl border border-line p-3.5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 space-y-0.5">
                  <p className="text-[13.5px] font-medium text-ink">
                    {m.people_inviteLinkTitle()}
                  </p>
                  <p className="text-[12px] leading-relaxed text-ink-3">
                    {m.people_inviteLinkDescription()}
                  </p>
                </div>
                {link.isFetching && !regenerateLink.isPending && !disableLink.isPending && <Spinner size="sm" className="mt-0.5 text-ink-3" />}
              </div>

              {link.isError ? (
                <CalloutBanner
                  tone="danger"
                  description={formatLocalizedApiError(link.error, m.common_loadFailed(), { m }).message}
                  action={
                    <Button type="button" variant="secondary" size="xs" onClick={() => void link.refetch()}>
                      {m.common_retry()}
                    </Button>
                  }
                />
              ) : (
                <Input
                  readOnly
                  value={workspaceInviteUrl}
                  placeholder={
                    regenerateLink.isPending ? m.people_inviteLinkGenerating() : m.people_noInviteLink()
                  }
                  className="font-mono"
                  aria-label={m.people_inviteLinkTitle()}
                />
              )}

              <div className="grid gap-2 sm:grid-cols-3">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  shape="rounded"
                  disabled={!workspaceInviteUrl || inviteLinkBusy}
                  leadingIcon={
                    inviteLinkCopy.copied ? (
                      <Check size={14} strokeWidth={1.85} className="text-status-ok" aria-hidden="true" />
                    ) : (
                      <Copy size={14} strokeWidth={1.65} aria-hidden="true" />
                    )
                  }
                  onClick={() => void handleCopyInviteLink()}
                >
                  {inviteLinkCopy.copied ? m.common_copied() : m.people_copyInviteLink()}
                </Button>

                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  shape="rounded"
                  disabled={inviteLinkBusy || !link.isSuccess}
                  loading={regenerateLink.isPending}
                  leadingIcon={<RefreshCw size={14} strokeWidth={1.65} aria-hidden="true" />}
                  onClick={() => void handleRegenerateInviteLink()}
                >
                  {workspaceInviteUrl ? m.people_regenerateInviteLink() : m.common_create()}
                </Button>

                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  shape="rounded"
                  disabled={!workspaceInviteUrl || inviteLinkBusy}
                  loading={disableLink.isPending}
                  leadingIcon={<Link2Off size={14} strokeWidth={1.65} aria-hidden="true" />}
                  onClick={() => void handleDisableInviteLink()}
                >
                  {m.bots_channels_actionDisable()}
                </Button>
              </div>

              {!link.isError && <p className="text-[12px] text-ink-3">{inviteLinkMetaText}</p>}
            </div>

            <FieldStack
              label={m.people_email()}
              htmlFor="people-invite-email"
              error={
                seatNotice ? (
                  <>
                    {seatNotice}{' '}
                    <TargetLink
                      targetKey="plans"
                      onBeforeNavigate={() => handleOpenChange(false)}
                    >
                      {m.targets_actions_viewPlans()}
                    </TargetLink>
                  </>
                ) : undefined
              }
            >
              <Input
                id="people-invite-email"
                type="email"
                autoComplete="email"
                value={email}
                placeholder={m.people_emailPlaceholder()}
                disabled={inviteMember.isPending || Boolean(seatNotice)}
                onChange={(event) => setEmail(event.target.value)}
              />
            </FieldStack>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={inviteMember.isPending}
              onClick={() => handleOpenChange(false)}
            >
              {m.common_cancel()}
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              loading={sending}
              disabled={sending || Boolean(seatNotice)}
            >
              {m.people_sendInvite()}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
