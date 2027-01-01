import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Button,
  FieldStack,
  Input,
  SettingsRow,
  Spinner,
  Switch,
} from '@memohai/ui'
import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import {
  PlatformApiError,
  billingSettingsChanged,
  creditInputToMicros,
  creditMicrosToInput,
  toBillingSettingsInput,
  useBillingSettingsQuery,
  useCanManageBilling,
  useCurrentTeamId,
  useUpdateBillingSettingsMutation,
  type BillingSettings,
} from '@/data'
import { useMessages } from '@/infra/i18n'
import { NativePanel, settings } from '@/shared/settings/native-panel'
import { BillingAccessDenied } from './NativeBilling'
import { toastApiError } from '@/shared/feedback/toast-error'

export interface OveragePolicyProps {
  readonly nativeBack?: () => void
  readonly target?: string
  readonly canManageBilling?: boolean
}

function isValidCapInput(value: string): boolean {
  try {
    creditInputToMicros(value)
    return true
  } catch {
    return false
  }
}

function useOveragePolicy(canManageBilling: boolean) {
  const m = useMessages()
  const { teamId } = useCurrentTeamId()
  const roleCanManage = useCanManageBilling()
  const canAccessOverage = canManageBilling && roleCanManage

  const settingsQuery = useBillingSettingsQuery({ enabled: canAccessOverage })
  const updateMutation = useUpdateBillingSettingsMutation()

  const [enabling, setEnabling] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [capDraft, setCapDraft] = useState('0')
  const [draftTeamId, setDraftTeamId] = useState(teamId)
  const [snapshot, setSnapshot] = useState<BillingSettings | undefined>(undefined)
  const [rejectedRevision, setRejectedRevision] = useState(false)

  const generationRef = useRef(0)
  const teamIdRef = useRef(teamId)
  useEffect(() => {
    teamIdRef.current = teamId
  })

  useEffect(() => {
    return () => {
      generationRef.current += 1
    }
  }, [])

  // Team switch reset during render (no setState-in-effect).
  if (draftTeamId !== teamId) {
    setDraftTeamId(teamId)
    setEnabling(false)
    setSnapshot(undefined)
    setRejectedRevision(false)
    setCapDraft('0')
  }

  useEffect(() => {
    generationRef.current += 1
  }, [teamId])

  const settingsData = settingsQuery.data
  const settingsError = settingsQuery.error
  const isFetching = settingsQuery.isFetching
  const saving = submitting || updateMutation.isPending
  const initialLoading = settingsQuery.isPending && !settingsData
  const settingsReady = Boolean(settingsData) && !settingsError && !isFetching
  const loadFailed = Boolean(settingsError) || (!settingsData && !isFetching)
  // Always reflect the persisted value so a failed toggle never misleads the user.
  const enabled = settingsData?.overage_enabled ?? false

  const capValid = isValidCapInput(capDraft)
  const dirty = snapshot
    ? !capValid || billingSettingsChanged(snapshot, snapshot.overage_enabled ?? false, capDraft)
    : false

  // Sync clean drafts from freshly fetched settings without clobbering unsaved edits or 409 state.
  if (
    settingsReady
    && settingsData
    && !saving
    && !enabling
    && (!snapshot || (!dirty && !rejectedRevision && snapshot.revision !== settingsData.revision))
  ) {
    setSnapshot({ ...settingsData })
    setCapDraft(creditMicrosToInput(settingsData.overage_cap_credit_micros ?? '0'))
    setRejectedRevision(false)
  }

  if (!canAccessOverage) return null

  const conflicted =
    rejectedRevision
    || (Boolean(snapshot) && Boolean(settingsData) && snapshot?.revision !== settingsData?.revision)

  const canEdit =
    canAccessOverage
    && settingsReady
    && Boolean(snapshot)
    && !saving
    && !conflicted
    && draftTeamId === teamId

  const canSave = canEdit && capValid && (enabling ? !enabled : enabled && dirty)
  const unlimited = capValid && creditInputToMicros(capDraft) === '0'

  function resetDrafts(saved?: BillingSettings) {
    if (!saved && !settingsReady) return
    const next = saved ?? settingsData
    if (!next) return
    setEnabling(false)
    setCapDraft(creditMicrosToInput(next.overage_cap_credit_micros ?? '0'))
    setDraftTeamId(teamId)
    setSnapshot({ ...next })
    setRejectedRevision(false)
  }

  async function handleRetry() {
    try {
      await settingsQuery.refetch()
    } catch {
      // Displayed by loadFailed
    }
  }

  async function persist(nextEnabled: boolean, cap: string) {
    if (!canEdit || !snapshot) return
    const capturedTeamId = draftTeamId
    const editGeneration = generationRef.current
    const input = toBillingSettingsInput(nextEnabled, cap, snapshot.revision)
    setSubmitting(true)
    try {
      const saved = await updateMutation.mutateAsync({
        teamId: capturedTeamId,
        settings: input,
      })
      if (editGeneration !== generationRef.current || capturedTeamId !== teamIdRef.current) return
      resetDrafts(saved)
      toast.success(m.billing_overage_saved())
    } catch (error) {
      if (editGeneration !== generationRef.current || capturedTeamId !== teamIdRef.current) return
      if (error instanceof PlatformApiError && error.status === 409) {
        setRejectedRevision(true)
        return
      }
      toastApiError(error, m.common_saveFailed())
    } finally {
      setSubmitting(false)
      if (editGeneration !== generationRef.current) {
        resetDrafts()
      }
    }
  }

  async function handleToggle(value: boolean) {
    if (!canEdit || !snapshot || value === enabled) return
    const savedCap = creditMicrosToInput(snapshot.overage_cap_credit_micros ?? '0')
    if (!value) {
      await persist(false, savedCap)
      return
    }
    // Confirm the cap and enable in one revision. Never briefly switch on an uncapped policy.
    setCapDraft(savedCap === '0' ? '' : savedCap)
    setEnabling(true)
  }

  async function handleSubmit(event?: FormEvent) {
    event?.preventDefault()
    if (canSave) await persist(true, capDraft)
  }

  return {
    m, capDraft, setCapDraft, snapshot, enabled, enabling, dirty, unlimited, capValid,
    canEdit, canSave, conflicted, settingsReady, initialLoading, isFetching, saving, loadFailed,
    handleSubmit, handleRetry, handleToggle, resetDrafts,
  }
}

export function OveragePolicy({ nativeBack, target, canManageBilling = true }: OveragePolicyProps) {
  const capId = useId()
  const policy = useOveragePolicy(canManageBilling)
  if (!policy) {
    return nativeBack ? <BillingAccessDenied back={nativeBack} pageKey="settings.billing.overage" /> : null
  }
  const {
    m, capDraft, setCapDraft, snapshot, enabled, enabling, dirty, unlimited, capValid,
    canEdit, canSave, conflicted, settingsReady, initialLoading, isFetching, saving, loadFailed,
    handleSubmit, handleRetry, handleToggle, resetDrafts,
  } = policy

  if (nativeBack) {
    const confirming = enabling && !enabled && !conflicted
    const save = confirming
      ? unlimited ? m.billing_overage_enableUnlimited() : m.billing_overage_enable()
      : unlimited ? m.billing_overage_removeLimit() : m.common_save()
    const back = () => {
      if (saving) return
      if (confirming) resetDrafts(snapshot)
      else nativeBack()
    }
    return (
      <NativePanel
        name={confirming ? 'billing/overage/confirm' : 'billing/overage'}
        title={confirming ? m.billing_overage_enableLabel() : m.billing_overage_title()}
        onBack={back}
        loading={initialLoading || isFetching || saving}
        groups={[
          !initialLoading && settings.group(undefined,
            loadFailed ? settings.action('retry', m.common_retry(), handleRetry,
              { description: m.billing_overage_loadFailed(), disabled: isFetching })
              : confirming ? settings.info(m.billing_overage_confirmDescription())
              : settings.toggle('enabled', m.billing_overage_enableLabel(), enabled, handleToggle,
                  { description: m.billing_overage_enableHint(), disabled: !canEdit })),
          conflicted && settings.group(undefined, settings.action('reload', m.billing_overage_reloadLatest(),
            () => resetDrafts(), { description: m.billing_overage_conflict(), disabled: !settingsReady || saving })),
          (enabled || confirming) && settings.group(undefined,
            settings.field('cap', m.billing_overage_capLabel(), capDraft, setCapDraft, {
              format: 'number', disabled: !canEdit,
              description: !capValid && (!confirming || capDraft) ? m.billing_overage_capInvalid() : m.billing_overage_capHint(),
            })),
        ]}
        footer={[
          (confirming || (enabled && dirty)) && {
            id: `save:${JSON.stringify([snapshot?.revision, capDraft])}`, label: save,
            tone: 'primary', run: handleSubmit, disabled: !canSave,
          },
          (confirming || (enabled && dirty)) && { id: 'cancel', label: m.common_cancel(), disabled: saving || !settingsReady,
            run: () => resetDrafts(confirming ? snapshot : undefined) },
        ]}
      />
    )
  }

  const capInput = (
    <Input
      id={capId}
      value={capDraft}
      onChange={(e) => setCapDraft(e.target.value)}
      type="text"
      inputMode="decimal"
      size="sm"
      invalid={!capValid && (!enabling || !!capDraft)}
      aria-label={m.billing_overage_capLabel()}
      disabled={!canEdit}
    />
  )

  return (
    <>
      <SettingsRow
        target={target}
        label={m.billing_overage_enableLabel()}
        description={loadFailed ? (
          <span role="alert" className="text-danger">{m.billing_overage_loadFailed()}</span>
        ) : m.billing_overage_enableHint()}
      >
        {initialLoading ? (
          <Spinner size="sm" aria-label={m.common_loading()} />
        ) : loadFailed ? (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            loading={isFetching}
            onClick={() => {
              void handleRetry()
            }}
          >
            {m.common_retry()}
          </Button>
        ) : (
          <div className="flex items-center gap-2">
            {saving && <Spinner size="sm" aria-label={m.common_loading()} />}
            <Switch
              checked={enabled}
              label={m.billing_overage_enableLabel()}
              aria-busy={saving || undefined}
              disabled={!canEdit}
              onCheckedChange={(val) => {
                void handleToggle(val)
              }}
            />
          </div>
        )}
      </SettingsRow>

      <AlertDialog
        open={enabling && !enabled && !conflicted}
        onOpenChange={(open) => {
          if (!open && !saving) resetDrafts(snapshot)
        }}
      >
        <AlertDialogContent>
          <form onSubmit={(event) => { void handleSubmit(event) }}>
            <AlertDialogHeader>
              <AlertDialogTitle>{m.billing_overage_enableLabel()}</AlertDialogTitle>
              <AlertDialogDescription>{m.billing_overage_confirmDescription()}</AlertDialogDescription>
            </AlertDialogHeader>
            <FieldStack
              className="mt-4"
              label={m.billing_overage_capLabel()}
              htmlFor={capId}
              help={m.billing_overage_capHint()}
              error={capDraft && !capValid ? m.billing_overage_capInvalid() : undefined}
            >
              {capInput}
            </FieldStack>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={saving}>{m.common_cancel()}</AlertDialogCancel>
              <Button type="submit" disabled={!canSave} loading={saving}>
                {unlimited ? m.billing_overage_enableUnlimited() : m.billing_overage_enable()}
              </Button>
            </AlertDialogFooter>
          </form>
        </AlertDialogContent>
      </AlertDialog>

      {conflicted && (
        <SettingsRow stack="sm">
          <div className="min-w-0 flex-1">
            <p role="alert" className="text-[12.5px] text-danger">
              {m.billing_overage_conflict()}
            </p>
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={!settingsReady || saving}
            onClick={() => resetDrafts()}
          >
            {m.billing_overage_reloadLatest()}
          </Button>
        </SettingsRow>
      )}

      {enabled && (
        <SettingsRow
          label={m.billing_overage_capLabel()}
          description={m.billing_overage_capHint()}
          stack="sm"
          className="max-md:flex-col max-md:items-stretch max-md:gap-2.5"
        >
          <form
            className="flex w-full flex-wrap items-start gap-2 md:w-auto"
            onSubmit={(event) => {
              void handleSubmit(event)
            }}
          >
            <FieldStack
              className="w-full md:w-44"
              error={!capValid ? m.billing_overage_capInvalid() : undefined}
            >
              {capInput}
            </FieldStack>

            {dirty && (
              <div className="flex w-full items-center gap-2 md:w-auto">
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  className="max-md:h-10 max-md:flex-1"
                  disabled={!canSave}
                  loading={saving}
                >
                  {unlimited ? m.billing_overage_removeLimit() : m.common_save()}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="max-md:h-10 max-md:flex-1"
                  disabled={!settingsReady || saving}
                  onClick={() => resetDrafts()}
                >
                  {m.common_cancel()}
                </Button>
              </div>
            )}
          </form>
        </SettingsRow>
      )}
    </>
  )
}
