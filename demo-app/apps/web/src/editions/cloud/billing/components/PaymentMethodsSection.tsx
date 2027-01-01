import {
  ConfirmDialog,
  Badge,
  Button,
  IconButton,
  InlineLoadingRow,
  SectionAction,
  SettingsRow,
  SettingsSection,
  TargetScope,
} from '@memohai/ui'
import { Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import {
  currentWorkspaceSessionKey,
  formatInstrumentShortExpiry,
  formatInstrumentTitle,
  isPlatformApiErrorReason,
  isUsablePaymentInstrument,
  resolveInstrumentBrandKey,
  resolveInstrumentOriginSuffix,
  resolveInstrumentUnavailableReason,
  useChangePaymentMethodMutation,
  useCurrentTeamId,
  usePaymentMethodsQuery,
  usePaymentOptionsQuery,
  UserFacingError,
  useWorkspaceSessionKey,
  type PaymentInstrument,
  type Subscription,
} from '@/data'
import { useMessages } from '@/infra/i18n'
import { useRetainedValue } from '@/shared'
import { ErrorCorrelation } from '@/shared/errors'
import { NativePanel, settings } from '@/shared/settings/native-panel'
import { BillingAccessDenied } from './NativeBilling'
import { buildApiErrorToastOptions, formatLocalizedApiError, toastApiError } from '@/shared/feedback/toast-error'
import { createMemohPayT } from '../i18n-bridge'
import { PaymentBrandBadge } from '../payment'
import { PaymentMethodSetupDialog } from './PaymentMethodSetupDialog'

export interface PaymentMethodsSectionProps {
  readonly nativeBack?: () => void
  readonly enabled?: boolean
  readonly pastDueSubscription?: Subscription | null
  readonly setupDialogOpen?: boolean
  readonly onSetupDialogOpenChange?: (open: boolean) => void
  readonly onUpdated?: () => void
}

export function PaymentMethodsSection({
  nativeBack,
  enabled = true,
  pastDueSubscription = null,
  setupDialogOpen: controlledSetupOpen,
  onSetupDialogOpenChange,
  onUpdated,
}: PaymentMethodsSectionProps) {
  const m = useMessages()
  const memohPayT = createMemohPayT(m)
  const { teamId } = useCurrentTeamId()
  const methodsQuery = usePaymentMethodsQuery({ enabled })
  const optionsQuery = usePaymentOptionsQuery(0, { enabled })
  const workspace = useWorkspaceSessionKey()
  const change = useChangePaymentMethodMutation()
  const settingDefaultId = change.isPending && change.variables.action === 'default'
    ? change.variables.method.payment_instrument_id : undefined

  const [uncontrolledSetupOpen, setUncontrolledSetupOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<PaymentInstrument | null>(null)
  const retainedDeleteTarget = useRetainedValue(deleteTarget)

  const setupDialogOpen = controlledSetupOpen ?? uncontrolledSetupOpen
  function setSetupDialogOpen(next: boolean) {
    if (onSetupDialogOpenChange) {
      onSetupDialogOpenChange(next)
    } else {
      setUncontrolledSetupOpen(next)
    }
  }

  const isForbidden =
    isPlatformApiErrorReason(methodsQuery.error, 'FINANCE_FORBIDDEN')
    || isPlatformApiErrorReason(methodsQuery.error, 'SUBSCRIPTION_FORBIDDEN')

  if (!enabled || isForbidden) {
    return nativeBack ? <BillingAccessDenied back={nativeBack} pageKey="settings.billing.payment" /> : null
  }

  const loadError = methodsQuery.error
  const methods = methodsQuery.data ?? []
  const providers = optionsQuery.data?.providers ?? []
  const initialLoading = methodsQuery.isPending && methodsQuery.data === undefined

  function methodTitle(method: PaymentInstrument): string {
    return formatInstrumentTitle(method, m.billing_paymentMethods_cardFallback())
  }

  function canSetDefault(method: PaymentInstrument): boolean {
    return !method.is_team_default && isUsablePaymentInstrument(method, providers)
  }

  function expiryText(method: PaymentInstrument): string {
    const expiry = formatInstrumentShortExpiry(method)
    return expiry ? m.billing_pay_cardExpiryShort({ expiry }) : ''
  }

  function methodSubtitle(method: PaymentInstrument): string {
    const exp = expiryText(method)
    const origin = resolveInstrumentOriginSuffix(method, methods, providers, memohPayT)
    if (resolveInstrumentUnavailableReason(method) === 'provider-disabled') {
      return [exp, m.billing_pay_unavailableProviderDisabled(), origin]
        .filter(Boolean)
        .join(', ')
    }
    return [exp, origin].filter(Boolean).join(', ')
  }

  function handleSetupSaved() {
    void methodsQuery.refetch()
    onUpdated?.()
  }

  async function handleChange(method: PaymentInstrument | null, action: 'default' | 'delete') {
    if (!method || change.isPending || (action === 'default' && !canSetDefault(method))) return
    try {
      await change.mutateAsync({ teamId, workspace, method, action })
      if (workspace !== currentWorkspaceSessionKey()) return
      toast.success(action === 'default'
        ? m.billing_paymentMethods_defaultUpdated()
        : m.billing_paymentMethods_deletedToast())
      onUpdated?.()
    } catch (err) {
      if (workspace !== currentWorkspaceSessionKey()) return
      if (err instanceof UserFacingError && err.cause) {
        const details = formatLocalizedApiError(err.cause)
        toast.error(err.message, buildApiErrorToastOptions(details, {
          toastOptions: { description: details.message || undefined },
        }))
      } else {
        toastApiError(err, action === 'default'
          ? m.billing_paymentMethods_setDefaultFailed()
          : m.billing_paymentMethods_deleteFailed())
      }
    } finally {
      if (action === 'delete') setDeleteTarget(null)
    }
  }

  const setup = (
    <PaymentMethodSetupDialog
      open={setupDialogOpen}
      onOpenChange={setSetupDialogOpen}
      pastDueSubscription={pastDueSubscription}
      onSaved={handleSetupSaved}
    />
  )
  const removal = (
    <ConfirmDialog
      open={Boolean(deleteTarget)}
      onOpenChange={(next) => {
        if (!next && !change.isPending) {
          setDeleteTarget(null)
        }
      }}
      title={m.billing_paymentMethods_deleteTitle()}
      description={retainedDeleteTarget
      ? m.billing_paymentMethods_deleteDescription({
          method: methodTitle(retainedDeleteTarget),
        })
      : ''}
      cancelLabel={m.common_cancel()}
      confirmLabel={m.common_remove()}
      cancelDisabled={change.isPending}
      loading={change.isPending}
      onConfirm={() => {
        void handleChange(deleteTarget, 'delete')
      }}
    />
  )

  if (nativeBack) {
    if (setupDialogOpen) return setup
    return (
      <>
        <NativePanel
          name="billing/payment"
          pageTarget="settings.billing.payment"
          title={m.billing_sections_paymentMethods()}
          onBack={nativeBack}
          loading={initialLoading || change.isPending}
          groups={[
            Boolean(loadError) && settings.group(undefined,
              settings.action('retry', m.common_retry(), () => void methodsQuery.refetch(),
                { description: m.billing_paymentMethods_loadFailed() })),
            !loadError && !initialLoading && !methods.length && settings.group(undefined,
              settings.info(m.billing_paymentMethods_emptyTitle(), m.billing_paymentMethods_emptyDescription())),
            ...(!loadError ? methods.map(method => {
              const id = method.payment_instrument_id
              const status = resolveInstrumentUnavailableReason(method) === 'provider-disabled'
                ? m.billing_pay_providerDisabledBadge()
                : !isUsablePaymentInstrument(method, providers) ? m.billing_paymentMethods_inactiveBadge() : ''
              return settings.group(undefined,
                settings.info(methodTitle(method), [methodSubtitle(method), status].filter(Boolean).join(', '),
                  { value: method.is_team_default ? m.billing_paymentMethods_defaultBadge() : undefined }),
                Boolean(id) && canSetDefault(method) && settings.action(`default:${id}`, m.billing_paymentMethods_setDefault(),
                  () => void handleChange(method, 'default'), { disabled: change.isPending }),
                Boolean(id) && settings.action(`delete:${id}`, m.common_remove(), () => setDeleteTarget(method),
                  { tone: 'danger', disabled: change.isPending }))
            }) : []),
            !initialLoading && (!loadError || methods.length > 0) && settings.group(undefined,
              settings.action('add', m.billing_paymentMethods_add(), () => setSetupDialogOpen(true),
                { tone: 'primary', disabled: change.isPending })),
          ]}
        />
        {removal}
      </>
    )
  }

  return (
    <TargetScope prefix="settings.billing">
      <SettingsSection
        title={m.billing_sections_paymentMethods()}
        target="payment"
        action={
          methods.length > 0 ? (
            <SectionAction disabled={change.isPending} onClick={() => setSetupDialogOpen(true)}>
              <Plus size={12.5} strokeWidth={1.75} aria-hidden="true" />
              <span>{m.billing_paymentMethods_add()}</span>
            </SectionAction>
          ) : undefined
        }
      >
      {initialLoading ? (
        <InlineLoadingRow surface="card-row" size="md">
          {m.common_loading()}
        </InlineLoadingRow>
      ) : loadError ? (
        <SettingsRow>
          <div className="min-w-0 flex-1 space-y-1">
            <span className="text-[13.5px] text-danger">
              {m.billing_paymentMethods_loadFailed()}
            </span>
            <ErrorCorrelation error={loadError} />
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => {
              void methodsQuery.refetch()
            }}
          >
            {m.billing_plans_retry()}
          </Button>
        </SettingsRow>
      ) : methods.length === 0 ? (
        <SettingsRow
          align="center"
          stack="sm"
          label={m.billing_paymentMethods_emptyTitle()}
          description={m.billing_paymentMethods_emptyDescription()}
          className="max-md:flex-col max-md:items-stretch max-md:gap-2.5"
        >
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="max-md:h-10 max-md:w-full"
            onClick={() => setSetupDialogOpen(true)}
          >
            {m.billing_paymentMethods_add()}
          </Button>
        </SettingsRow>
      ) : (
        methods.map((method) => {
          const id = method.payment_instrument_id ?? ''
          const subtitle = methodSubtitle(method)
          const unavailableReason = resolveInstrumentUnavailableReason(method)
          const usable = isUsablePaymentInstrument(method, providers)
          return (
            <SettingsRow
              key={id}
              align="center"
              className="max-md:flex-col max-md:items-stretch max-md:gap-2.5"
              leading={<PaymentBrandBadge kind="card" brand={resolveInstrumentBrandKey(method)} />}
              label={
                <span className="flex flex-wrap items-center gap-2">
                  {methodTitle(method)}
                  {method.is_team_default && (
                    <Badge variant="neutral" size="xs">
                      {m.billing_paymentMethods_defaultBadge()}
                    </Badge>
                  )}
                  {unavailableReason === 'provider-disabled' ? (
                    <Badge variant="warning" size="xs">
                      {m.billing_pay_providerDisabledBadge()}
                    </Badge>
                  ) : !usable ? (
                    <Badge variant="danger" size="xs">
                      {m.billing_paymentMethods_inactiveBadge()}
                    </Badge>
                  ) : null}
                </span>
              }
              description={subtitle && <span className="tabular-nums">{subtitle}</span>}
            >
              <div className="flex shrink-0 items-center gap-1.5 max-md:w-full max-md:justify-end">
                {canSetDefault(method) && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={change.isPending}
                    loading={settingDefaultId === id}
                    onClick={() => {
                      void handleChange(method, 'default')
                    }}
                  >
                    {m.billing_paymentMethods_setDefault()}
                  </Button>
                )}
                <IconButton
                  label={m.common_remove()}
                  size="sm"
                  disabled={change.isPending}
                  onClick={() => setDeleteTarget(method)}
                  className="max-md:size-9"
                >
                  <Trash2 size={14} aria-hidden="true" />
                </IconButton>
              </div>
            </SettingsRow>
          )
        })
      )}

      {setup}

      {removal}
      </SettingsSection>
    </TargetScope>
  )
}
