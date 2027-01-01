import { onlineManager } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { regexes } from 'zod'
import {
  COMMON_BILLING_COUNTRY_CODES,
  COMMON_BILLING_TAX_TYPES,
  hasApiErrorCorrelation,
  resolveCountryDisplayName,
  currentWorkspaceSessionKey,
  isPlatformApiErrorReason,
  useUpdateBillingProfileMutation,
  useUpdateInvoiceBuyerInfoMutation,
  type BillingProfile,
  type UpsertBillingProfileInput,
} from '@/data'
import { useLocale, useMessages } from '@/infra/i18n'
import { form } from '@/shared/settings/form'
import { SettingsForm } from '@/shared/settings/SettingsForm'
import { ErrorCorrelation } from '@/shared/errors'
import { resolveBillingErrorMessage } from '../utils'

export interface BillingProfileDialogProps {
  readonly open: boolean
  readonly onOpenChange: (open: boolean) => void
  readonly mode?: 'workspace' | 'invoice'
  readonly invoiceNo?: string
  readonly teamId: string
  readonly workspace: string
  readonly profileUpdatedAt?: string | null
  readonly invoiceUpdatedAt?: string | null
  readonly initialProfile?: Partial<BillingProfile> | null
  readonly teamDisplayName?: string
}

const PRESET_COUNTRY_SET = new Set<string>(COMMON_BILLING_COUNTRY_CODES)
const PRESET_TAX_SET = new Set<string>(COMMON_BILLING_TAX_TYPES)

interface InitialFormState {
  draft: UpsertBillingProfileInput
  taxTypeSelection: string
  countrySelection: string
  customCountryCode: string
}

function buildInitialFormState(src?: Partial<BillingProfile> | null): InitialFormState {
  const rawTax = (src?.tax_type ?? '').trim().toUpperCase()
  const taxTypeSelection = !rawTax ? 'NONE' : PRESET_TAX_SET.has(rawTax) ? rawTax : 'OTHER'

  const rawCountry = (src?.country_code ?? '').trim().toUpperCase()
  let countrySelection = 'NONE'
  let customCountryCode = ''
  if (rawCountry) {
    if (PRESET_COUNTRY_SET.has(rawCountry)) {
      countrySelection = rawCountry
    } else {
      countrySelection = 'CUSTOM'
      customCountryCode = rawCountry
    }
  }

  return {
    draft: {
      legal_name: src?.legal_name ?? '',
      billing_email: src?.billing_email ?? '',
      tax_type: rawTax,
      tax_id: src?.tax_id ?? '',
      country_code: rawCountry,
      address_line1: src?.address_line1 ?? '',
      address_line2: src?.address_line2 ?? '',
      city: src?.city ?? '',
      region: src?.region ?? '',
      postal_code: src?.postal_code ?? '',
    },
    taxTypeSelection,
    countrySelection,
    customCountryCode,
  }
}

export function BillingProfileDialog(props: BillingProfileDialogProps) {
  return props.open ? <BillingProfileDialogInner {...props} /> : null
}

function BillingProfileDialogInner({
  open,
  onOpenChange,
  mode = 'workspace',
  invoiceNo = '',
  teamId,
  workspace,
  profileUpdatedAt,
  invoiceUpdatedAt,
  initialProfile = null,
  teamDisplayName = '',
}: BillingProfileDialogProps) {
  const m = useMessages()
  const { locale } = useLocale()
  // Capture versions with the values shown when the form opened. A background
  // refresh must not silently authorize overwriting a newer version.
  const [original] = useState({ teamId, workspace, profileUpdatedAt, invoiceUpdatedAt })
  const mounted = useRef(false)
  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false }
  }, [])

  const updateWorkspaceMutation = useUpdateBillingProfileMutation()
  const updateInvoiceBuyerMutation = useUpdateInvoiceBuyerInfoMutation()

  const isInvoiceMode = mode === 'invoice'

  const [initial] = useState(() => buildInitialFormState(initialProfile))
  const [draft, setDraft] = useState<UpsertBillingProfileInput>(initial.draft)
  const [taxTypeSelection, setTaxTypeSelection] = useState<string>(initial.taxTypeSelection)
  const [countrySelection, setCountrySelection] = useState<string>(initial.countrySelection)
  const [customCountryCode, setCustomCountryCode] = useState<string>(initial.customCountryCode)
  const [saveAsWorkspaceDefault, setSaveAsWorkspaceDefault] = useState(true)
  const [emailError, setEmailError] = useState('')
  const [countryError, setCountryError] = useState('')
  const [submitError, setSubmitError] = useState('')
  const [submitErrorRaw, setSubmitErrorRaw] = useState<unknown>(null)

  const taxOptions = [
    { value: 'NONE', label: m.billing_billingProfile_taxTypeNone() },
    ...COMMON_BILLING_TAX_TYPES.map((taxCode) => ({
      value: taxCode,
      label: taxCode === 'OTHER' ? m.billing_billingProfile_taxTypeOther() : taxCode,
    })),
  ]

  const countryOptions = [
    { value: 'NONE', label: m.billing_billingProfile_taxTypeNone() },
    ...COMMON_BILLING_COUNTRY_CODES.map((code) => ({
      value: code,
      label: `${resolveCountryDisplayName(code, locale)} (${code})`,
    })),
    { value: 'CUSTOM', label: m.billing_billingProfile_countryCustomOption() },
  ]

  function resolvePayload(): UpsertBillingProfileInput | null {
    setEmailError('')
    setCountryError('')
    setSubmitError('')
    setSubmitErrorRaw(null)

    const email = draft.billing_email.trim()
    // Keep the browser's email rules and the billing requirement for a dotted domain on both hosts.
    if (email && (!regexes.html5Email.test(email) || !email.includes('.', email.indexOf('@')))) {
      setEmailError(m.billing_billingProfile_emailInvalid())
      return null
    }

    let resolvedCountry = ''
    if (countrySelection === 'CUSTOM') {
      resolvedCountry = customCountryCode.trim().toUpperCase()
      if (!/^[A-Z]{2}$/.test(resolvedCountry)) {
        setCountryError(m.billing_billingProfile_countryCodeInvalid())
        return null
      }
    } else if (countrySelection !== 'NONE') {
      resolvedCountry = countrySelection.trim().toUpperCase()
    }

    const taxId = draft.tax_id.trim()
    let resolvedTaxType = taxTypeSelection === 'NONE' ? '' : taxTypeSelection
    if (taxId && !resolvedTaxType) {
      resolvedTaxType = 'OTHER'
    }

    return {
      legal_name: draft.legal_name.trim(),
      billing_email: email,
      tax_type: resolvedTaxType,
      tax_id: taxId,
      country_code: resolvedCountry,
      address_line1: draft.address_line1.trim(),
      address_line2: draft.address_line2.trim(),
      city: draft.city.trim(),
      region: draft.region.trim(),
      postal_code: draft.postal_code.trim(),
    }
  }

  async function handleSubmit() {
    if (workspace !== currentWorkspaceSessionKey()) return
    const payload = resolvePayload()
    if (!payload) return

    if (!onlineManager.isOnline()) {
      setSubmitError(m.common_networkError())
      return
    }
    try {
      if (isInvoiceMode) {
        await updateInvoiceBuyerMutation.mutateAsync({
          ...original,
          invoiceNo,
          input: {
            ...payload,
            save_as_workspace_default: saveAsWorkspaceDefault,
          },
        })
      } else {
        await updateWorkspaceMutation.mutateAsync({ ...original, input: payload })
      }
      if (!mounted.current || workspace !== currentWorkspaceSessionKey()) return
      toast.success(isInvoiceMode ? m.billing_billingProfile_invoiceSavedToast() : m.billing_billingProfile_savedToast())
      onOpenChange(false)
    } catch (err) {
      if (!mounted.current || workspace !== currentWorkspaceSessionKey()) return
      setSubmitErrorRaw(err)
      if (isPlatformApiErrorReason(err, 'BILLING_PROFILE_CHANGED')) {
        setSubmitError(m.billing_billingProfile_changed())
      } else if (isPlatformApiErrorReason(err, 'BILLING_PROFILE_UNCONFIRMED')) {
        setSubmitError(m.billing_billingProfile_unconfirmed())
      } else {
        setSubmitError(resolveBillingErrorMessage(err, m.billing_billingProfile_saveFailed()))
      }
    }
  }

  const input = (key: keyof UpsertBillingProfileInput, label: string, hint?: string) =>
    form.field(key, label, draft[key], value => setDraft(prev => ({ ...prev, [key]: value })), { hint })

  return (
    <SettingsForm
      name="billing/profile/edit"
      open={open}
      onOpenChange={onOpenChange}
      title={isInvoiceMode ? m.billing_billingProfile_invoiceDialogTitle() : m.billing_billingProfile_dialogTitle()}
      description={isInvoiceMode ? m.billing_billingProfile_invoiceDialogDescription() : m.billing_billingProfile_dialogDescription()}
      sections={[
        form.section(
          input('legal_name', m.billing_billingProfile_legalNameLabel(), teamDisplayName || m.billing_billingProfile_legalNamePlaceholder()),
          form.field('billing_email', m.billing_billingProfile_emailLabel(), draft.billing_email, value => {
            setEmailError('')
            setDraft(prev => ({ ...prev, billing_email: value }))
          }, { format: 'email', hint: m.billing_billingProfile_emailPlaceholder(), error: emailError }),
        ),
        form.section(
          form.row('narrow-start',
            form.choice('tax', m.billing_billingProfile_taxTypeLabel(), taxTypeSelection, taxOptions, setTaxTypeSelection),
            input('tax_id', m.billing_billingProfile_taxIdLabel(), m.billing_billingProfile_taxIdPlaceholder()),
          ),
        ),
        form.section(
          form.row('narrow-end',
            form.choice('country', m.billing_billingProfile_countryLabel(), countrySelection, countryOptions, value => {
              setCountryError('')
              setCountrySelection(value)
            }, { hint: m.billing_billingProfile_countryPlaceholder() }),
            countrySelection === 'CUSTOM' && form.field('code', m.billing_billingProfile_countryCodePlaceholder(),
              customCountryCode, value => {
                setCountryError('')
                setCustomCountryCode(value)
              }, { maxLength: 2, hint: 'SE', error: countryError }),
          ),
          input('address_line1', m.billing_billingProfile_addressLine1Label(), m.billing_billingProfile_addressLine1Placeholder()),
          input('address_line2', m.billing_billingProfile_addressLine2Label(), m.billing_billingProfile_addressLine2Placeholder()),
          form.row('equal',
            input('city', m.billing_billingProfile_cityLabel()),
            input('region', m.billing_billingProfile_regionLabel()),
            input('postal_code', m.billing_billingProfile_postalCodeLabel()),
          ),
          isInvoiceMode && form.toggle('default', m.billing_billingProfile_saveAsDefaultLabel(),
            saveAsWorkspaceDefault, setSaveAsWorkspaceDefault),
        ),
      ]}
      submit={{ id: 'save', label: m.common_save(), run: handleSubmit }}
      error={submitError}
      web={{
        size: 'lg',
        dialog: { 'data-billing-profile-dialog': '' },
        submit: { 'data-billing-profile-submit': '' },
        field: id => {
          if (id === 'default') return { 'data-save-workspace-default': '' }
          if (id === 'code') return { 'data-profile-field': 'country_code_custom', inputClassName: 'uppercase' }
          return { 'data-profile-field': id }
        },
        errorDetails: hasApiErrorCorrelation(submitErrorRaw) ? <ErrorCorrelation error={submitErrorRaw} /> : undefined,
      }}
    />
  )
}
