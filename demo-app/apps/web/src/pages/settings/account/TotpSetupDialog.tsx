import {
  Button,
  Checkbox,
  Collapse,
  CopyField,
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  FieldStack,
  InputOTP,
  SecretInput,
  useCopyFeedback,
} from '@memohai/ui'
import { Check, ChevronDown, ChevronRight, Copy, Download, KeyRound } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import {
  useDisableTotpMutation,
  useVerifyTotpMutation,
  type SetupTotpResult,
} from '@/data'
import { downloadTextFile } from '@/infra/browser-host'
import { useMessages } from '@/infra/i18n'
import { toastApiError } from '@/shared/feedback/toast-error'
import { QrCodeSvg } from '@/shared/qr-code'

export interface TotpSetupDialogProps {
  readonly open: boolean
  readonly onOpenChange: (open: boolean) => void
  readonly setup: SetupTotpResult | null
}

function TotpRecoveryCodesStep({
  recoveryCodes,
  savedConfirmed,
  onSavedConfirmedChange,
  onDone,
}: {
  readonly recoveryCodes: readonly string[]
  readonly savedConfirmed: boolean
  readonly onSavedConfirmedChange: (checked: boolean) => void
  readonly onDone: () => void
}) {
  const m = useMessages()
  const copyAllFeedback = useCopyFeedback(1600)

  async function handleCopyAllCodes() {
    if (recoveryCodes.length === 0) return
    const ok = await copyAllFeedback.copy(recoveryCodes.join('\n'))
    if (ok) {
      toast.success(m.common_copied())
    } else {
      toast.error(m.common_copyFailed())
    }
  }

  function handleDownloadCodes() {
    if (recoveryCodes.length === 0) return
    const content = [
      'Memoh Two-Factor Authentication Recovery Codes',
      '==============================================',
      '',
      ...recoveryCodes,
      '',
    ].join('\n')
    downloadTextFile('memoh-recovery-codes.txt', content)
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>{m.auth_unified_mfaTitle()}</DialogTitle>
        <DialogDescription>{m.settings_mfa_recoveryCodesDescription()}</DialogDescription>
      </DialogHeader>

      <DialogBody className="space-y-4">
        <div className="grid grid-cols-2 gap-2 rounded-inset border border-inset-border bg-inset p-3.5 font-mono text-[12.5px] text-ink select-text">
          {recoveryCodes.map((entry) => (
            <span key={entry} className="truncate">
              {entry}
            </span>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            leadingIcon={
              copyAllFeedback.copied ? (
                <Check size={13.5} strokeWidth={1.8} className="text-status-ok" aria-hidden="true" />
              ) : (
                <Copy size={13.5} strokeWidth={1.65} aria-hidden="true" />
              )
            }
            onClick={() => void handleCopyAllCodes()}
          >
            {copyAllFeedback.copied ? m.common_copied() : m.common_copy()}
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            leadingIcon={<Download size={13.5} strokeWidth={1.65} aria-hidden="true" />}
            onClick={handleDownloadCodes}
          >
            {m.bots_files_download()} (.txt)
          </Button>
        </div>

        <Checkbox
          checked={savedConfirmed}
          onCheckedChange={onSavedConfirmedChange}
          label={m.settings_mfa_recoveryCodesSavedConfirm()}
        />
      </DialogBody>

      <DialogFooter>
        <Button
          type="button"
          variant="primary"
          size="sm"
          disabled={!savedConfirmed}
          onClick={onDone}
        >
          {m.computerAccess_done()}
        </Button>
      </DialogFooter>
    </>
  )
}

export function TotpSetupDialog({ open, onOpenChange, setup }: TotpSetupDialogProps) {
  const m = useMessages()
  const verifyTotpMutation = useVerifyTotpMutation()

  const [step, setStep] = useState<'scan' | 'recovery'>('scan')
  const [code, setCode] = useState('')
  const [showManualKey, setShowManualKey] = useState(false)
  const [savedConfirmed, setSavedConfirmed] = useState(false)

  const [prevOpen, setPrevOpen] = useState(open)
  if (open !== prevOpen) {
    setPrevOpen(open)
    if (open) {
      setStep('scan')
      setCode('')
      setShowManualKey(false)
      setSavedConfirmed(false)
    }
  }

  const recoveryCodes = setup?.recovery_codes ?? []

  async function handleVerify(codeValue: string) {
    const trimmed = codeValue.trim()
    if (trimmed.length < 6 || verifyTotpMutation.isPending) return
    try {
      await verifyTotpMutation.mutateAsync(trimmed)
      toast.success(m.common_toast_success())
      if (recoveryCodes.length > 0) {
        setStep('recovery')
      } else {
        onOpenChange(false)
      }
    } catch (error) {
      toastApiError(error, m.auth_unified_invalidMfa())
    }
  }

  function handleDialogOpenChange(nextOpen: boolean) {
    if (!nextOpen && step === 'recovery' && !savedConfirmed) {
      return
    }
    if (!nextOpen && verifyTotpMutation.isPending) {
      return
    }
    onOpenChange(nextOpen)
  }

  return (
    <Dialog open={open} onOpenChange={handleDialogOpenChange}>
      <DialogContent size="md" showClose={step === 'scan'}>
        {step === 'scan' ? (
          <>
            <DialogHeader className="pr-8">
              <DialogTitle>{m.auth_unified_mfaTitle()}</DialogTitle>
              <DialogDescription>{m.auth_unified_mfaSubtitle()}</DialogDescription>
            </DialogHeader>

            <DialogBody className="space-y-4">
              {setup?.totp_url && (
                <div className="flex justify-center pt-1">
                  <QrCodeSvg
                    value={setup.totp_url}
                    size={200}
                    alt={m.auth_unified_mfaTitle()}
                  />
                </div>
              )}

              {setup?.totp_secret && (
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => setShowManualKey((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-ink-2 outline-none hover:text-ink"
                  >
                    {showManualKey ? (
                      <ChevronDown size={13.5} strokeWidth={1.75} aria-hidden="true" />
                    ) : (
                      <ChevronRight size={13.5} strokeWidth={1.75} aria-hidden="true" />
                    )}
                    <KeyRound size={13} strokeWidth={1.65} aria-hidden="true" />
                    <span>{showManualKey ? m.common_hide() : m.common_show()}</span>
                  </button>

                  <Collapse open={showManualKey}>
                    <CopyField
                      value={setup.totp_secret}
                      copyLabel={m.common_copy()}
                      copiedLabel={m.common_copied()}
                      onCopy={() => toast.success(m.common_copied())}
                    />
                  </Collapse>
                </div>
              )}

              <div className="flex flex-col items-center gap-2 pt-1">
                <InputOTP
                  length={6}
                  separatorAfter={3}
                  value={code}
                  disabled={verifyTotpMutation.isPending}
                  onValueChange={setCode}
                  onComplete={(completed) => {
                    void handleVerify(completed)
                  }}
                />
              </div>
            </DialogBody>

            <DialogFooter>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={verifyTotpMutation.isPending}
                onClick={() => onOpenChange(false)}
              >
                {m.common_cancel()}
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                loading={verifyTotpMutation.isPending}
                disabled={code.trim().length < 6}
                onClick={() => void handleVerify(code)}
              >
                {m.auth_unified_verify()}
              </Button>
            </DialogFooter>
          </>
        ) : (
          <TotpRecoveryCodesStep
            recoveryCodes={recoveryCodes}
            savedConfirmed={savedConfirmed}
            onSavedConfirmedChange={setSavedConfirmed}
            onDone={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

export interface DisableTotpDialogProps {
  readonly open: boolean
  readonly onOpenChange: (open: boolean) => void
}

export function DisableTotpDialog({ open, onOpenChange }: DisableTotpDialogProps) {
  const m = useMessages()
  const disableTotpMutation = useDisableTotpMutation()
  const [password, setPassword] = useState('')

  const [prevOpen, setPrevOpen] = useState(open)
  if (open !== prevOpen) {
    setPrevOpen(open)
    if (!open) {
      setPassword('')
    }
  }

  async function handleConfirmDisable() {
    if (!password || disableTotpMutation.isPending) return
    try {
      await disableTotpMutation.mutateAsync(password)
      toast.success(m.common_toast_success())
      onOpenChange(false)
    } catch (error) {
      toastApiError(error, m.common_requestFailed())
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => !disableTotpMutation.isPending && onOpenChange(next)}
    >
      <DialogContent size="sm" showClose>
        <form
          onSubmit={(event) => {
            event.preventDefault()
            void handleConfirmDisable()
          }}
        >
          <DialogHeader className="pr-8">
            <DialogTitle>{m.auth_unified_mfaTitle()}</DialogTitle>
            <DialogDescription>{m.auth_passwordLogin_passwordTitle()}</DialogDescription>
          </DialogHeader>

          <div className="mt-4">
            <FieldStack label={m.settings_currentPassword()} htmlFor="disable-totp-password">
              <SecretInput
                id="disable-totp-password"
                value={password}
                onChange={setPassword}
                showLabel={m.common_showPassword()}
                hideLabel={m.common_hidePassword()}
              />
            </FieldStack>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={disableTotpMutation.isPending}
              onClick={() => onOpenChange(false)}
            >
              {m.common_cancel()}
            </Button>
            <Button
              type="submit"
              variant="danger"
              size="sm"
              loading={disableTotpMutation.isPending}
              disabled={!password}
            >
              {m.bots_channels_actionDisable()}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
