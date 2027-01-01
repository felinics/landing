import { useId, useRef, useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import {
  Badge,
  useTargetAvailability,
  Button,
  ConfirmPopover,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  FieldStack,
  FormStack,
  Input,
  SettingsRow,
  Switch,
} from '@memohai/ui'
import {
  apiErrorStatus,
  currentWorkspaceSessionKey,
  isApiErrorCode,
  parseMemohError,
  useUpdateWorkspaceEgressMutation,
  useWorkspaceEgressQuery,
  useWorkspaceSessionKey,
  UserFacingError,
  type WorkspaceEgressProxy,
  type WorkspaceProxyChange,
} from '@/data'
import { type Messages, useMessages } from '@/infra/i18n'
import { ErrorCorrelation } from '@/shared/errors'
import { lookupErrorMessage } from '@/shared/i18n/error-messages'

interface Props {
  readonly target: string
  readonly botId: string
  readonly teamId: string
  readonly containerId: string
  readonly disabled: boolean
}

function unavailable(error: unknown) {
  const status = apiErrorStatus(error)
  return status === 401 || status === 403 || status === 404 || status === 501
    || isApiErrorCode(error, 'workspace_egress_proxy.unsupported') || isApiErrorCode(error, 'workspace_not_found')
}

function proxyError(error: unknown, fallback: string, m: Messages) {
  // A provider's raw message may echo input. Only show catalog text.
  return lookupErrorMessage(parseMemohError(error)?.code, undefined, undefined, m) ?? fallback
}

function proxyState(proxy: WorkspaceEgressProxy, m: Messages) {
  if (proxy.fault) return m.workspaceEgressProxy_states_fault()
  if (proxy.state === 'applied') return m.workspaceEgressProxy_states_applied()
  if (proxy.state === 'next_start') return m.workspaceEgressProxy_states_next_start()
  return m.workspaceEgressProxy_states_applying()
}

export function WorkspaceEgressRow(props: Props) {
  const scope = useWorkspaceSessionKey()
  if (!scope) return null
  return <ScopedProxyRow key={JSON.stringify([scope, props.botId, props.containerId])} {...props} scope={scope} />
}

function ScopedProxyRow({ disabled, target: rowTarget, ...target }: Props & { scope: string }) {
  const m = useMessages()
  const [draft, setDraft] = useState<WorkspaceEgressProxy | null>(null)
  const [startedAt, setStartedAt] = useState(Date.now)
  const query = useWorkspaceEgressQuery(target, Boolean(draft), startedAt)
  const update = useUpdateWorkspaceEgressMutation()
  const proxy = query.data
  const busy = update.isPending
  const supported = !unavailable(query.error)
  useTargetAvailability('bot.container.proxy', query.isPending ? undefined : supported)
  if (!supported || query.isPending) return null

  const faults = {
    unreachable: m.workspaceEgressProxy_faults_unreachable,
    authentication_failed: m.workspaceEgressProxy_faults_authentication_failed,
    tls_verification_failed: m.workspaceEgressProxy_faults_tls_verification_failed,
    handshake_failed: m.workspaceEgressProxy_faults_handshake_failed,
  }
  const problem = query.isError
    ? proxyError(query.error, m.workspaceEgressProxy_loadFailed(), m)
    : proxy?.fault ? faults[proxy.fault]() : undefined

  function close() {
    setDraft(null)
    update.reset()
  }

  return (
    <>
      <SettingsRow
        target={rowTarget}
        label={
          <span className="flex flex-wrap items-center gap-2">
            <span>{m.workspaceEgressProxy_title()}</span>
            {proxy?.configured && !query.isError && (
              <Badge size="sm" variant={proxy.fault ? 'danger' : proxy.state === 'applied' ? 'ok' : 'neutral'}>
                {proxyState(proxy, m)}
              </Badge>
            )}
          </span>
        }
        description={problem}
      >
        {query.isError ? (
          <Button type="button" variant="secondary" size="xs" loading={query.isFetching} onClick={() => void query.refetch()}>
            {m.common_retry()}
          </Button>
        ) : (
          <Button
            type="button"
            variant="secondary"
            size="xs"
            className="max-md:h-9 max-md:px-3"
            disabled={disabled || !target.containerId || !proxy || query.isFetching}
            onClick={() => setDraft(proxy ?? null)}
          >
            {proxy?.configured ? m.common_edit() : m.workspaceEgressProxy_configure()}
          </Button>
        )}
      </SettingsRow>
      <Dialog open={Boolean(draft)} onOpenChange={(open) => { if (!open && !busy) close() }}>
        <DialogContent size="md" showClose={!busy}>
          <DialogHeader className="pr-8">
            <DialogTitle>{m.workspaceEgressProxy_title()}</DialogTitle>
          </DialogHeader>
          {draft && (
            <ProxyForm
              previous={draft}
              disabled={disabled}
              busy={busy}
              error={update.error}
              onClose={close}
              onSubmit={async (change, connected) => {
                try {
                  const result = await update.mutateAsync({ ...target, previous: draft, change, connected })
                  if (!connected() || currentWorkspaceSessionKey() !== target.scope) return
                  setStartedAt(Date.now())
                  close()
                  toast.success(result.configured ? m.workspaceEgressProxy_saved() : m.workspaceEgressProxy_cleared())
                } catch (error) {
                  if (!connected() || currentWorkspaceSessionKey() !== target.scope) return
                  if (error instanceof UserFacingError || unavailable(error) || isApiErrorCode(error, 'workspace.state_changed')) {
                    close()
                    toast.error(error instanceof UserFacingError ? error.message : m.errors_workspace_state_changed())
                  }
                }
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}

interface ProxyFormProps {
  readonly previous: WorkspaceEgressProxy
  readonly disabled: boolean
  readonly busy: boolean
  readonly error: unknown
  readonly onClose: () => void
  readonly onSubmit: (change: () => WorkspaceProxyChange, connected: () => boolean) => Promise<void>
}

function ProxyForm({ previous, disabled, busy, error, onClose, onSubmit }: ProxyFormProps) {
  const m = useMessages()
  const id = useId()
  const password = useRef<HTMLInputElement>(null)
  const sending = useRef(false)
  const [address, setAddress] = useState(previous.address ?? '')
  const [username, setUsername] = useState(previous.username ?? '')
  const [tls, setTls] = useState(previous.tls ?? false)
  const [serverName, setServerName] = useState(previous.tls_server_name ?? '')
  const [invalid, setInvalid] = useState<'address' | 'pair'>()
  const [clearing, setClearing] = useState(false)
  const locked = busy || disabled

  async function submit(remove: boolean) {
    if (locked || sending.current) return
    if (!remove) {
      const port = /^(?:\[[^\]\s]+\]|[^:/@\s]+):(\d{1,5})$/.exec(address.trim())?.[1]
      if (!port || Number(port) < 1 || Number(port) > 65535) {
        setInvalid('address')
        return
      }
      if (Boolean(username.trim()) !== Boolean(password.current?.value)) {
        setInvalid('pair')
        return
      }
    }
    setInvalid(undefined)
    sending.current = true
    setClearing(remove)
    const connected = () => Boolean(password.current?.isConnected)
    try {
      await onSubmit(() => {
        if (!connected()) return
        if (remove) return 'clear'
        return {
          address: address.trim(),
          username: username.trim() || undefined,
          password: password.current?.value || undefined,
          tls,
          tls_server_name: tls ? serverName.trim() || undefined : undefined,
        }
      }, connected)
    } finally {
      sending.current = false
    }
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void submit(false)
  }

  return (
    <form className="flex min-h-0 flex-col" onSubmit={save} autoComplete="off">
      <DialogBody>
        <FormStack>
          <FieldStack
            label={m.workspaceEgressProxy_address()}
            htmlFor={id + '-address'}
            error={invalid === 'address' && (address.trim() ? m.workspaceEgressProxy_addressFormat() : m.workspaceEgressProxy_addressRequired())}
          >
            <Input
              id={id + '-address'}
              value={address}
              onValueChange={(value) => { setAddress(value); setInvalid(undefined) }}
              invalid={invalid === 'address'}
              disabled={locked}
              placeholder="proxy.example.com:1080"
              autoComplete="off"
              spellCheck={false}
            />
          </FieldStack>
          <FieldStack label={m.workspaceEgressProxy_username()} htmlFor={id + '-user'}>
            <Input
              id={id + '-user'}
              value={username}
              onValueChange={(value) => { setUsername(value); setInvalid(undefined) }}
              invalid={invalid === 'pair'}
              disabled={locked}
              autoComplete="off"
              spellCheck={false}
            />
          </FieldStack>
          <FieldStack label={m.workspaceEgressProxy_password()} htmlFor={id + '-password'} error={invalid === 'pair' && m.workspaceEgressProxy_credentialsPair()}>
            <Input
              ref={password}
              id={id + '-password'}
              type="password"
              placeholder={previous.username ? m.workspaceEgressProxy_passwordReenter() : undefined}
              onValueChange={() => setInvalid(undefined)}
              invalid={invalid === 'pair'}
              disabled={locked}
              autoComplete="new-password"
            />
          </FieldStack>
          <SettingsRow first label={<label htmlFor={id + '-tls'}>{m.workspaceEgressProxy_tls()}</label>}>
            <Switch id={id + '-tls'} checked={tls} onCheckedChange={setTls} disabled={locked} />
          </SettingsRow>
          {tls && (
            <FieldStack label={m.workspaceEgressProxy_tlsServerName()} htmlFor={id + '-name'}>
              <Input id={id + '-name'} value={serverName} onValueChange={setServerName} disabled={locked} autoComplete="off" spellCheck={false} />
            </FieldStack>
          )}
          {error != null && (
            <div role="alert" className="text-[13px] text-danger">
              {proxyError(error, m.workspaceEgressProxy_retryHelp(), m)}
              <ErrorCorrelation error={error} compact />
            </div>
          )}
        </FormStack>
      </DialogBody>
      <DialogFooter className="flex-wrap">
        {previous.configured && (
          <ConfirmPopover
            title={m.workspaceEgressProxy_clearTitle()}
            description={m.workspaceEgressProxy_clearMessage()}
            confirmLabel={m.workspaceEgressProxy_clear()}
            cancelLabel={m.common_cancel()}
            destructive
            disabled={locked}
            loading={clearing && busy}
            onConfirm={() => submit(true)}
            trigger={
              <Button type="button" variant="ghost" size="sm" className="mr-auto text-danger" disabled={locked}>
                {m.workspaceEgressProxy_clear()}
              </Button>
            }
          />
        )}
        <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={onClose}>{m.common_cancel()}</Button>
        <Button type="submit" aria-label={m.common_save()} variant="primary" size="sm" disabled={locked} loading={!clearing && busy}>{m.common_save()}</Button>
      </DialogFooter>
    </form>
  )
}
