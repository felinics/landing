import {
  Badge,
  Button,
  SettingsRow,
  SettingsSection,
  TargetScope,
  useTargetAvailability,
} from '@memohai/ui'
import { useState } from 'react'
import {
  useAuthConfigQuery,
  useMfaStatusQuery,
  useSetupTotpMutation,
  type SetupTotpResult,
} from '@/data'
import { useMessages } from '@/infra/i18n'
import { toastApiError } from '@/shared/feedback/toast-error'
import { PasswordDialog } from './PasswordDialog'
import { DisableTotpDialog, TotpSetupDialog } from './TotpSetupDialog'

export interface SecuritySectionProps {
  readonly supportsPlatformAccount: boolean
  readonly supportsTotpMfa: boolean
}

export function SecuritySection({
  supportsPlatformAccount,
  supportsTotpMfa,
}: SecuritySectionProps) {
  if (supportsPlatformAccount) {
    return <PlatformSecuritySection supportsTotpMfa={supportsTotpMfa} />
  }

  return (
    <SecuritySectionContent
      supportsPlatformAccount={false}
      supportsTotpMfa={supportsTotpMfa}
      showChangePassword
    />
  )
}

export function usePlatformPasswordEnabled() {
  return useAuthConfigQuery().data?.loginMethod === 'password'
}

function PlatformSecuritySection({
  supportsTotpMfa,
}: {
  readonly supportsTotpMfa: boolean
}) {
  const authConfigQuery = useAuthConfigQuery()
  const showChangePassword = authConfigQuery.data?.loginMethod === 'password'
  const passwordAvailable = authConfigQuery.isPending ? undefined : showChangePassword
  useTargetAvailability('settings.account.password', passwordAvailable)
  useTargetAvailability('settings.account.security', supportsTotpMfa ? true : passwordAvailable)

  return (
    <SecuritySectionContent
      supportsPlatformAccount
      supportsTotpMfa={supportsTotpMfa}
      showChangePassword={showChangePassword}
    />
  )
}

function SecuritySectionContent({
  supportsPlatformAccount,
  supportsTotpMfa,
  showChangePassword,
}: {
  readonly supportsPlatformAccount: boolean
  readonly supportsTotpMfa: boolean
  readonly showChangePassword: boolean
}) {
  const m = useMessages()
  const mfaQuery = useMfaStatusQuery({ enabled: supportsTotpMfa })
  const setupTotpMutation = useSetupTotpMutation()

  const [passwordOpen, setPasswordOpen] = useState(false)
  const [totpSetup, setTotpSetup] = useState<SetupTotpResult | null>(null)
  const [setupOpen, setSetupOpen] = useState(false)
  const [disableOpen, setDisableOpen] = useState(false)

  if (!showChangePassword && !supportsTotpMfa) {
    return null
  }

  async function handleStartTotpSetup() {
    if (setupTotpMutation.isPending) return
    try {
      const result = await setupTotpMutation.mutateAsync()
      setTotpSetup(result)
      setSetupOpen(true)
    } catch (error) {
      toastApiError(error, m.common_requestFailed())
    }
  }

  const mfaEnabled = Boolean(mfaQuery.data?.totp_enabled)
  const recoveryCodesRemaining = mfaQuery.data?.recovery_codes_remaining ?? 0

  return (
    <>
      <TargetScope prefix="settings.account">
        <SettingsSection title={m.settings_security()} target="security">
          {showChangePassword && (
            <SettingsRow
              label={m.settings_changePassword()}
              target="password"
              className="max-md:flex-wrap max-md:gap-2.5"
            >
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setPasswordOpen(true)}
              >
                {m.settings_changePassword()}
              </Button>
            </SettingsRow>
          )}

          {supportsTotpMfa && (
            <SettingsRow
              target="mfa"
              label={m.auth_unified_mfaTitle()}
              description={
                mfaEnabled
                  ? m.settings_mfa_recoveryCodesRemaining({ count: recoveryCodesRemaining })
                  : m.auth_unified_mfaSubtitle()
              }
              stack="sm"
              className="max-md:flex-col max-md:items-stretch max-md:gap-2.5"
            >
              {mfaEnabled ? (
                <div className="flex items-center gap-2">
                  <Badge variant="ok" size="xs">
                    {m.common_enabled()}
                  </Badge>
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    onClick={() => setDisableOpen(true)}
                  >
                    {m.bots_channels_actionDisable()}
                  </Button>
                </div>
              ) : (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  loading={setupTotpMutation.isPending}
                  onClick={() => void handleStartTotpSetup()}
                >
                  {m.common_enable()}
                </Button>
              )}
            </SettingsRow>
          )}
        </SettingsSection>
      </TargetScope>

      {showChangePassword && (
        <PasswordDialog
          open={passwordOpen}
          onOpenChange={setPasswordOpen}
          supportsPlatformAccount={supportsPlatformAccount}
        />
      )}

      {supportsTotpMfa && (
        <>
          <TotpSetupDialog
            open={setupOpen}
            onOpenChange={setSetupOpen}
            setup={totpSetup}
          />

          <DisableTotpDialog open={disableOpen} onOpenChange={setDisableOpen} />
        </>
      )}
    </>
  )
}
