import type { Stripe, StripeElements, StripePaymentElement } from '@stripe/stripe-js'
import { Button, CalloutBanner, InlineLoadingRow } from '@memohai/ui'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import {
  BILLING_CHECKOUT_RETURN_PATH,
  buildAirwallexDropInOptions,
  initAirwallexPayments,
  loadStripeClient,
  normalizeMountKind,
  resolveCheckoutPathUrl,
  resolvePaymentDeclineMessage,
  type ClientCheckoutDescriptor,
  type PaymentCheckoutResult,
} from '@/data'
import { getMessages, useLocale, useMessages, type Messages } from '@/infra/i18n'
import { useSettingsWebContent } from '@/shared/settings/native-panel'
import { useTheme } from '@/shared/theme'
import { createPaymentDeclineT } from '../i18n-bridge'
import { stripeAppearance, stripeLocale } from './checkout-appearance'

interface DestroyableElement {
  unmount?: () => void
  destroy?: () => void
}

export interface PaymentCheckoutMountProps {
  readonly descriptor: ClientCheckoutDescriptor
  readonly submitting: boolean
  readonly onSubmittingChange: (submitting: boolean) => void
  readonly formattedAmount?: string
  readonly submitLabel?: string
  readonly cancelLabel?: string
  readonly showCancel?: boolean
  readonly returnPath?: string
  readonly savePaymentMethod?: boolean
  readonly onSucceeded?: (payload: PaymentCheckoutResult) => void
  readonly onFailed?: (error: Error) => void
  readonly onCancelled?: () => void
}

function resolveStripeSdkErrorText(err: { code?: string; decline_code?: string }, m: Messages): string {
  const rawCode = (err.decline_code || err.code || '').trim()
  return rawCode
    ? resolvePaymentDeclineMessage(rawCode, createPaymentDeclineT(m))
    : m.billing_checkout_failed()
}

function disposeDestroyableElement(element: DestroyableElement | null | undefined): void {
  if (!element) return
  try {
    element.unmount?.()
  } catch {
    // Ignore unmount race
  }
  try {
    element.destroy?.()
  } catch {
    // Ignore destroy race
  }
}

export function PaymentCheckoutMount(props: PaymentCheckoutMountProps) {
  useSettingsWebContent()
  const { locale } = useLocale()
  const { isDark } = useTheme()
  const { descriptor, savePaymentMethod = false } = props
  // Provider elements take their theme when created, so a theme switch remounts them.
  const mountKey = [
    normalizeMountKind(descriptor),
    descriptor.provider_code ?? '',
    descriptor.intent_id ?? '',
    descriptor.customer_id ?? '',
    descriptor.consent_id ?? '',
    descriptor.client_secret ?? '',
    descriptor.publishable_key ?? '',
    descriptor.env ?? '',
    descriptor.currency ?? '',
    descriptor.country_code ?? '',
    locale,
    isDark ? 'dark' : 'light',
    savePaymentMethod ? 'save' : 'once',
  ].join('|')

  return <PaymentCheckoutMountInner key={mountKey} sessionKey={mountKey} isDark={isDark} {...props} />
}

interface PaymentCheckoutMountInnerProps extends PaymentCheckoutMountProps {
  readonly sessionKey: string
  readonly isDark: boolean
}

function PaymentCheckoutMountInner({
  sessionKey,
  isDark,
  descriptor,
  submitting,
  onSubmittingChange: setSubmitting,
  submitLabel = '',
  cancelLabel = '',
  showCancel = false,
  returnPath = BILLING_CHECKOUT_RETURN_PATH,
  savePaymentMethod = false,
  onSucceeded,
  onFailed,
  onCancelled,
}: PaymentCheckoutMountInnerProps) {
  const m = useMessages()
  const { locale } = useLocale()

  const airwallexContainerRef = useRef<HTMLDivElement | null>(null)
  const stripeContainerRef = useRef<HTMLDivElement | null>(null)
  const activeAirwallexElementRef = useRef<DestroyableElement | null>(null)
  const activeStripeRef = useRef<Stripe | null>(null)
  const activeStripeElementsRef = useRef<StripeElements | null>(null)
  const activeStripePaymentElementRef = useRef<StripePaymentElement | null>(null)
  const mountGenerationRef = useRef(0)

  const latestRef = useRef({ descriptor, onSucceeded, onFailed, onCancelled })
  useEffect(() => {
    latestRef.current = { descriptor, onSucceeded, onFailed, onCancelled }
  })

  const mountKind = normalizeMountKind(descriptor)
  const isStripeElement =
    mountKind === 'STRIPE_PAYMENT_ELEMENT' || mountKind === 'STRIPE_SETUP_ELEMENT'
  const isSupportedMount = mountKind === 'AIRWALLEX_DROPIN' || isStripeElement

  const [initializing, setInitializing] = useState(isSupportedMount)
  const [elementReady, setElementReady] = useState(false)
  const [errorText, setErrorText] = useState(() =>
    isSupportedMount ? '' : m.billing_checkout_failed(),
  )
  const effectiveSubmitLabel =
    submitLabel
    || (mountKind === 'STRIPE_SETUP_ELEMENT'
      ? m.billing_paymentMethods_saveMethod()
      : m.billing_checkout_payNow())

  function cleanupMountedElements() {
    if (activeAirwallexElementRef.current) {
      disposeDestroyableElement(activeAirwallexElementRef.current)
      activeAirwallexElementRef.current = null
    }
    if (activeStripePaymentElementRef.current) {
      disposeDestroyableElement(activeStripePaymentElementRef.current)
      activeStripePaymentElementRef.current = null
    }
    activeStripeElementsRef.current = null
    activeStripeRef.current = null
  }

  useEffect(() => {
    mountGenerationRef.current += 1
    const gen = mountGenerationRef.current
    cleanupMountedElements()

    const currentDescriptor = latestRef.current.descriptor
    const currentMountKind = normalizeMountKind(currentDescriptor)

    function failWith(codeOrMessage: string) {
      const err = new Error(codeOrMessage)
      setErrorText(getMessages().billing_checkout_failed())
      setInitializing(false)
      setElementReady(false)
      latestRef.current.onFailed?.(err)
    }

    async function mountAirwallex() {
      const clientSecret = (currentDescriptor.client_secret ?? '').trim()
      const intentId = (currentDescriptor.intent_id ?? '').trim()
      const customerId = (currentDescriptor.customer_id ?? '').trim()

      if (!clientSecret || (!intentId && !customerId)) {
        await Promise.resolve()
        if (gen !== mountGenerationRef.current) return
        failWith('INVALID_AIRWALLEX_CHECKOUT_DESCRIPTOR')
        return
      }

      try {
        const sdk = await import('@airwallex/components-sdk')
        if (gen !== mountGenerationRef.current) return

        await initAirwallexPayments({
          env: currentDescriptor.env,
          locale,
        })
        if (gen !== mountGenerationRef.current) return

        const container = airwallexContainerRef.current
        if (!container || gen !== mountGenerationRef.current) return

        const element = await sdk.createElement('dropIn', {
          ...buildAirwallexDropInOptions(currentDescriptor, { savePaymentMethod }),
          appearance: { mode: isDark ? 'dark' : 'light' },
        })
        if (gen !== mountGenerationRef.current) {
          disposeDestroyableElement(element)
          return
        }
        if (!element) {
          failWith('AIRWALLEX_ELEMENT_CREATE_FAILED')
          return
        }

        const mountedContainer = airwallexContainerRef.current
        if (!mountedContainer) {
          disposeDestroyableElement(element)
          return
        }

        activeAirwallexElementRef.current = element
        element.mount(mountedContainer)

        element.on('ready', () => {
          if (gen !== mountGenerationRef.current) return
          setInitializing(false)
          setElementReady(true)
        })
        element.on('success', (eventData: unknown) => {
          if (gen !== mountGenerationRef.current) return
          // A terminal SDK event can be followed by duplicate success or cancel
          // events before React unmounts the element.
          mountGenerationRef.current += 1
          const detail = (
            eventData as
              | { detail?: { intent?: { id?: string }; consent?: { id?: string } } }
              | undefined
          )?.detail
          latestRef.current.onSucceeded?.({
            mountKind: 'AIRWALLEX_DROPIN',
            providerCode: currentDescriptor.provider_code,
            intentId: detail?.intent?.id || intentId || undefined,
            consentId: detail?.consent?.id || currentDescriptor.consent_id || undefined,
          })
        })
        element.on('cancel', () => {
          if (gen !== mountGenerationRef.current) return
          mountGenerationRef.current += 1
          latestRef.current.onCancelled?.()
        })
        element.on('error', (eventData: unknown) => {
          if (gen !== mountGenerationRef.current) return
          setInitializing(false)
          const detailError = (
            eventData as
              | { detail?: { error?: { code?: string; message?: string } } }
              | undefined
          )?.detail?.error
          const rawCode = detailError?.code?.trim()
          setErrorText(
            rawCode
              ? resolvePaymentDeclineMessage(rawCode, createPaymentDeclineT())
              : getMessages().billing_checkout_failed(),
          )
          latestRef.current.onFailed?.(new Error(rawCode || 'AIRWALLEX_ELEMENT_ERROR'))
        })
      } catch (error) {
        if (gen !== mountGenerationRef.current) return
        failWith(error instanceof Error ? error.message : 'AIRWALLEX_SDK_LOAD_FAILED')
      }
    }

    async function mountStripe() {
      const publishableKey = (currentDescriptor.publishable_key ?? '').trim()
      const clientSecret = (currentDescriptor.client_secret ?? '').trim()
      if (!publishableKey || !clientSecret) {
        await Promise.resolve()
        if (gen !== mountGenerationRef.current) return
        failWith('INVALID_STRIPE_CHECKOUT_DESCRIPTOR')
        return
      }

      try {
        const stripe = await loadStripeClient(publishableKey)
        if (gen !== mountGenerationRef.current) return
        if (!stripe) {
          failWith('STRIPE_JS_UNAVAILABLE')
          return
        }

        const container = stripeContainerRef.current
        if (!container || gen !== mountGenerationRef.current) return

        const elements = stripe.elements({
          clientSecret,
          appearance: stripeAppearance(container, isDark),
          locale: stripeLocale(locale),
        })
        const paymentElement = elements.create('payment')
        if (gen !== mountGenerationRef.current) {
          disposeDestroyableElement(paymentElement)
          return
        }
        activeStripeRef.current = stripe
        activeStripeElementsRef.current = elements
        activeStripePaymentElementRef.current = paymentElement

        paymentElement.on('ready', () => {
          if (gen !== mountGenerationRef.current) return
          setInitializing(false)
          setElementReady(true)
        })
        paymentElement.on('loaderror', (event) => {
          if (gen !== mountGenerationRef.current) return
          failWith(event.error?.code || 'STRIPE_ELEMENT_LOAD_ERROR')
        })

        paymentElement.mount(container)
      } catch (error) {
        if (gen !== mountGenerationRef.current) return
        failWith(error instanceof Error ? error.message : 'STRIPE_SDK_LOAD_FAILED')
      }
    }

    switch (currentMountKind) {
      case 'AIRWALLEX_DROPIN':
        void mountAirwallex()
        break
      case 'STRIPE_PAYMENT_ELEMENT':
      case 'STRIPE_SETUP_ELEMENT':
        void mountStripe()
        break
      default:
        latestRef.current.onFailed?.(
          new Error(`UNSUPPORTED_CHECKOUT_MOUNT_KIND:${currentMountKind || 'EMPTY'}`),
        )
    }

    return () => {
      mountGenerationRef.current += 1
      cleanupMountedElements()
      setSubmitting(false)
    }
  }, [sessionKey, locale, isDark, savePaymentMethod, setSubmitting])

  async function submitStripeElement(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const stripe = activeStripeRef.current
    const elements = activeStripeElementsRef.current
    if (!stripe || !elements || submitting || !elementReady) return
    setSubmitting(true)
    setErrorText('')
    const gen = mountGenerationRef.current
    try {
      const submitCheck = await elements.submit()
      if (gen !== mountGenerationRef.current) return
      if (submitCheck.error) {
        setErrorText(
          resolveStripeSdkErrorText(submitCheck.error as { code?: string; decline_code?: string }, m),
        )
        latestRef.current.onFailed?.(new Error(submitCheck.error.code || 'STRIPE_SUBMIT_INVALID'))
        return
      }

      const returnUrl = resolveCheckoutPathUrl(returnPath)
      if (mountKind === 'STRIPE_SETUP_ELEMENT') {
        const result = await stripe.confirmSetup({
          elements,
          confirmParams: { return_url: returnUrl },
          redirect: 'if_required',
        })
        if (gen !== mountGenerationRef.current) return
        if (result.error) {
          const sdkErr = result.error as { code?: string; decline_code?: string }
          setErrorText(resolveStripeSdkErrorText(sdkErr, m))
          latestRef.current.onFailed?.(
            new Error(sdkErr.decline_code || sdkErr.code || 'STRIPE_CONFIRM_SETUP_FAILED'),
          )
          return
        }
        latestRef.current.onSucceeded?.({
          mountKind: 'STRIPE_SETUP_ELEMENT',
          providerCode: descriptor.provider_code,
          consentId: result.setupIntent?.id || descriptor.consent_id || undefined,
        })
        return
      }

      const result = await stripe.confirmPayment({
        elements,
        confirmParams: { return_url: returnUrl },
        redirect: 'if_required',
      })
      if (gen !== mountGenerationRef.current) return
      if (result.error) {
        const sdkErr = result.error as { code?: string; decline_code?: string }
        setErrorText(resolveStripeSdkErrorText(sdkErr, m))
        latestRef.current.onFailed?.(
          new Error(sdkErr.decline_code || sdkErr.code || 'STRIPE_CONFIRM_PAYMENT_FAILED'),
        )
        return
      }
      latestRef.current.onSucceeded?.({
        mountKind: 'STRIPE_PAYMENT_ELEMENT',
        providerCode: descriptor.provider_code,
        intentId: result.paymentIntent?.id || descriptor.intent_id || undefined,
      })
    } catch (error) {
      if (gen !== mountGenerationRef.current) return
      setErrorText(m.billing_checkout_failed())
      latestRef.current.onFailed?.(
        error instanceof Error ? error : new Error('STRIPE_CONFIRM_ERROR'),
      )
    } finally {
      if (gen === mountGenerationRef.current) setSubmitting(false)
    }
  }

  return (
    <div
      className="space-y-4"
      data-payment-checkout-mount=""
      data-mount-kind={mountKind}
    >
      {initializing && (
        <div className="py-3">
          <InlineLoadingRow>{m.common_loading()}</InlineLoadingRow>
        </div>
      )}

      {errorText && <CalloutBanner tone="danger" description={errorText} />}

      {mountKind === 'AIRWALLEX_DROPIN' ? (
        <div
          ref={airwallexContainerRef}
          data-airwallex-container=""
          className="min-h-24 w-full"
        />
      ) : isStripeElement ? (
        <form className="space-y-4" onSubmit={(event) => void submitStripeElement(event)}>
          <div
            ref={stripeContainerRef}
            data-stripe-container=""
            className="min-h-24 w-full"
          />
          <div className="flex items-center justify-end gap-2">
            {showCancel && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={submitting}
                onClick={() => latestRef.current.onCancelled?.()}
              >
                {cancelLabel || m.common_cancel()}
              </Button>
            )}
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={!elementReady || submitting}
              loading={submitting}
            >
              {effectiveSubmitLabel}
            </Button>
          </div>
        </form>
      ) : null}
    </div>
  )
}
