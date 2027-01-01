import { useMessages } from '@/infra/i18n'
import { NativePanel, settings } from '@/shared/settings/native-panel'
import type { usePaymentMethodSetupFlow } from './usePaymentMethodSetupFlow'

export interface CheckoutReturnActions {
  check: () => void
  close: () => void
}

// The browser can leave the original Android activity alive. Resuming it proves
// neither payment nor cancellation. Only the existing settlement flow decides.
export function NativeCheckoutReturn({ check, close, setupLabel }: CheckoutReturnActions & { setupLabel?: string }) {
  const m = useMessages()
  return (
    <NativePanel
      name="billing/checkout/return"
      title={m.billing_pay_brandTitle()}
      onBack={close}
      groups={[settings.group(undefined, settings.info(
        setupLabel ? m.billing_pay_finishSetup() : m.billing_pay_finishCheckout(),
      ))]}
      footer={[
        { id: 'verify', label: setupLabel || m.billing_topUp_return_checkAgain(), run: check, tone: 'primary' },
        { id: 'backToBilling', label: m.common_back(), run: close },
      ]}
    />
  )
}

export function NativeSetupReturn({ flow, close }: {
  flow: ReturnType<typeof usePaymentMethodSetupFlow>
  close: () => void
}) {
  return (
    <NativeCheckoutReturn
      setupLabel={flow.step === 'retry-action' ? undefined : flow.mountSubmitLabel}
      check={flow.onMountSucceeded}
      close={() => {
        flow.reset()
        close()
      }}
    />
  )
}
