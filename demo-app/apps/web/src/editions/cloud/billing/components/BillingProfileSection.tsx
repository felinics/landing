import { Badge, Button, InlineLoadingRow, SettingsRow, SettingsSection, TargetScope } from '@memohai/ui'
import { useState } from 'react'
import {
  formatPostalAddressLines,
  hasConfiguredBillingProfile,
  isPlatformApiErrorReason,
  useBillingProfileQuery,
  useCanManageBilling,
  useCurrentTeamId,
  useTeamsQuery,
  useWorkspaceSessionKey,
} from '@/data'
import { useLocale, useMessages } from '@/infra/i18n'
import { ErrorCorrelation } from '@/shared/errors'
import { NativePanel, settings } from '@/shared/settings/native-panel'
import { BillingAccessDenied } from './NativeBilling'
import { BillingProfileDialog } from './BillingProfileDialog'

export interface BillingProfileSectionProps {
  readonly nativeBack?: () => void
  readonly enabled?: boolean
}

export function BillingProfileSection({ nativeBack, enabled = true }: BillingProfileSectionProps) {
  const m = useMessages()
  const { locale } = useLocale()
  const { teamId } = useCurrentTeamId()
  const canEditProfile = useCanManageBilling(teamId)
  const teamsQuery = useTeamsQuery({ enabled: Boolean(teamId) })
  const profileQuery = useBillingProfileQuery({ enabled })

  const workspace = useWorkspaceSessionKey()
  const [editing, setEditing] = useState('')

  const isForbidden =
    isPlatformApiErrorReason(profileQuery.error, 'FINANCE_FORBIDDEN')
    || isPlatformApiErrorReason(profileQuery.error, 'SUBSCRIPTION_FORBIDDEN')

  if (editing && (editing !== workspace || !canEditProfile || isForbidden || !enabled)) setEditing('')
  if (!enabled || isForbidden) {
    return nativeBack ? <BillingAccessDenied back={nativeBack} pageKey="settings.billing.billing-profile" /> : null
  }

  const loadError = profileQuery.error
  const initialLoading = profileQuery.isPending && profileQuery.data === undefined

  const profile = profileQuery.data?.profile ?? null
  const configured = hasConfiguredBillingProfile(profile)

  const matchedTeam = teamsQuery.data?.find((item) => item.team_id === teamId)
  const fallbackWorkspaceName =
    (profileQuery.data?.team_display_name ?? '').trim()
    || matchedTeam?.name?.trim()
    || 'Memoh Workspace'

  const displayLegalName = (profile?.legal_name ?? '').trim() || fallbackWorkspaceName

  const taxBadgeLabel = (() => {
    const id = (profile?.tax_id ?? '').trim()
    if (!id) return ''
    const type = (profile?.tax_type ?? '').trim()
    return type && type !== 'OTHER'
      ? `${type}: ${id}`
      : `${m.billing_billingProfile_taxIdLabel()}: ${id}`
  })()

  const addressSummary = profile
    ? formatPostalAddressLines(
        {
          line1: profile.address_line1,
          line2: profile.address_line2,
          city: profile.city,
          region: profile.region,
          postal_code: profile.postal_code,
          country_code: profile.country_code,
        },
        locale,
      ).join(', ')
    : ''

  const dialog = (
    <BillingProfileDialog
      open={Boolean(editing && editing === workspace && canEditProfile)}
      onOpenChange={(open) => setEditing(open ? workspace : '')}
      teamId={teamId}
      workspace={workspace}
      profileUpdatedAt={profile?.updated_at}
      mode="workspace"
      initialProfile={profile}
      teamDisplayName={fallbackWorkspaceName}
    />
  )
  const editDisabled = !workspace || !profile || profileQuery.isFetching
  if (nativeBack) {
    if (editing && editing === workspace && canEditProfile) return dialog
    return (
      <NativePanel
        name="billing/profile"
        pageTarget="settings.billing.billing-profile"
        title={m.billing_billingProfile_sectionTitle()}
        onBack={nativeBack}
        loading={initialLoading}
        groups={[
          Boolean(loadError) && settings.group(undefined, settings.action('retry', m.common_retry(),
            () => void profileQuery.refetch(), { description: m.billing_billingProfile_loadFailed() })),
          !loadError && !initialLoading && settings.group(undefined,
            configured
              ? settings.info(displayLegalName, [taxBadgeLabel, addressSummary, profile?.billing_email].filter(Boolean).join('\n'))
              : settings.info(fallbackWorkspaceName, m.billing_billingProfile_unconfiguredHint()),
            canEditProfile && settings.action('edit', configured ? m.common_edit() : m.billing_billingProfile_setupAction(),
              () => setEditing(workspace), { tone: 'link', disabled: editDisabled })),
        ]}
      />
    )
  }

  return (
    <TargetScope prefix="settings.billing">
      <SettingsSection
        title={m.billing_billingProfile_sectionTitle()}
        target="billing-profile"
        data-billing-profile-section=""
      >
      {initialLoading ? (
        <InlineLoadingRow surface="card-row" size="md">
          {m.common_loading()}
        </InlineLoadingRow>
      ) : loadError ? (
        <SettingsRow>
          <div className="min-w-0 flex-1 space-y-1">
            <span className="text-[13.5px] text-danger">
              {m.billing_billingProfile_loadFailed()}
            </span>
            <ErrorCorrelation error={loadError} />
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => {
              void profileQuery.refetch()
            }}
          >
            {m.billing_plans_retry()}
          </Button>
        </SettingsRow>
      ) : (
        <SettingsRow
          align={configured ? 'start' : 'center'}
          stack="sm"
          className="max-md:flex-col max-md:items-stretch max-md:gap-2.5"
          label={configured ? (
            <span className="flex flex-wrap items-center gap-2">
              {displayLegalName}
              {taxBadgeLabel && (
                <Badge variant="neutral" size="xs">
                  {taxBadgeLabel}
                </Badge>
              )}
            </span>
          ) : fallbackWorkspaceName}
          description={configured ? (
            (addressSummary || profile?.billing_email) && (
              <>
                {addressSummary && <span className="block">{addressSummary}</span>}
                {profile?.billing_email && <span className="block">{profile.billing_email}</span>}
              </>
            )
          ) : m.billing_billingProfile_unconfiguredHint()}
        >
          {canEditProfile && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              data-billing-profile-edit=""
              className="max-md:h-10 max-md:w-full"
              disabled={editDisabled}
              onClick={() => setEditing(workspace)}
            >
              {configured ? m.common_edit() : m.billing_billingProfile_setupAction()}
            </Button>
          )}
        </SettingsRow>
      )}

      {dialog}
      </SettingsSection>
    </TargetScope>
  )
}
