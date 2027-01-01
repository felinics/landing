import { Button, InlineLoadingRow, SettingsRow, SettingsSection, TargetScope } from '@memohai/ui'
import { useState } from 'react'
import {
  formatCreditMicros,
  formatMoney,
  walletFigures,
  type BillingUsage,
  type TeamWallet,
} from '@/data'
import { useLocale, useMessages } from '@/infra/i18n'
import { formatDate } from '@/shared/format'
import { NativePanel, settings } from '@/shared/settings/native-panel'
import { ErrorCorrelation } from '@/shared/errors'
import { InviteCodeDialog } from './InviteCodeDialog'
import { OveragePolicy } from './OveragePolicy'
import { PromotionalBalanceLine } from './PromotionalBalanceLine'
import { TopUpDialog } from './TopUpDialog'
import { WalletTransactionsDialog, type BalanceDetailsTab } from './WalletTransactionsDialog'

export interface BillingBalanceSectionProps {
  readonly nativeBack?: () => void
  readonly wallet: TeamWallet | null | undefined
  readonly walletInitialLoading: boolean
  readonly walletError: unknown
  readonly usageData?: BillingUsage | null
  readonly usageInitialLoading?: boolean
  readonly usageError?: unknown
  readonly canManageBilling?: boolean
}

export function BillingBalanceSection({
  nativeBack,
  wallet,
  walletInitialLoading,
  walletError,
  usageData = null,
  usageInitialLoading = false,
  usageError,
  canManageBilling = true,
}: BillingBalanceSectionProps) {
  const m = useMessages()
  const { locale } = useLocale()
  const [detail, setDetail] = useState<'overage' | 'redeem' | 'topup'>()
  const [walletDialogOpen, setWalletDialogOpen] = useState(false)
  const [walletDialogTab, setWalletDialogTab] = useState<BalanceDetailsTab>('transactions')
  const emptyValue = '—'

  const figures = walletFigures(wallet)
  const overageUsage = usageData?.overage
  const balanceRowDescription = !wallet
    ? m.billing_walletNotOpened()
    : figures.reserved > 0
      ? m.billing_reservedAmount({ amount: formatMoney(figures.reserved, wallet.currency) })
      : undefined

  function openWalletTab(tab: BalanceDetailsTab) {
    setWalletDialogTab(tab)
    setWalletDialogOpen(true)
  }

  const transactions = (
    <WalletTransactionsDialog
      open={walletDialogOpen}
      onOpenChange={setWalletDialogOpen}
      activeTab={walletDialogTab}
      onActiveTabChange={setWalletDialogTab}
      walletCurrency={wallet?.currency}
      canManageBilling={canManageBilling}
    />
  )

  if (nativeBack) {
    const closeDetail = () => setDetail(undefined)
    if (walletDialogOpen) return transactions
    if (canManageBilling) {
      if (detail === 'overage') return <OveragePolicy nativeBack={closeDetail} />
      if (detail === 'redeem') return <InviteCodeDialog nativeBack={closeDetail} />
      if (detail === 'topup') return <TopUpDialog nativeBack={closeDetail} currency={wallet?.currency} />
    }
    return (
      <NativePanel
        name="billing/balance"
        pageTarget="settings.billing.balance"
        title={m.billing_sections_balance()}
        onBack={nativeBack}
        loading={walletInitialLoading || usageInitialLoading}
        groups={[
          !walletInitialLoading && (walletError
            ? settings.group(undefined, settings.info(m.billing_available(), m.billing_loadFailed()))
            : settings.group(undefined,
                settings.info(m.billing_available(), balanceRowDescription, {
                  value: wallet ? formatMoney(figures.display, wallet.currency) : emptyValue,
                }),
                wallet && figures.debt > 0 && settings.info(m.billing_debtOutstanding({
                  amount: formatMoney(figures.debt, wallet.currency),
                })),
                wallet && figures.promotional > 0 && settings.action('promo', m.billing_promoCredits_viewGrants(),
                  () => openWalletTab('promo'), {
                    tone: 'link',
                    description: [
                      m.billing_promotionalBalance({ amount: formatMoney(figures.promotional, wallet.currency) }),
                      figures.promotionalExpiresAt && m.billing_promotionalExpiry({
                        amount: formatMoney(figures.promotionalExpiring, wallet.currency),
                        date: formatDate(figures.promotionalExpiresAt, { locale }),
                      }),
                    ].filter(Boolean).join(locale === 'en' ? ', ' : locale === 'ja' ? '、' : '，'),
                  }),
                settings.action('transactions', m.billing_walletTransactions_trigger(),
                  () => openWalletTab('transactions'), { tone: 'link' }),
                canManageBilling && settings.action('topup', m.billing_topUp_trigger(), () => setDetail('topup'), { tone: 'primary' }))),
          settings.group(undefined,
            !usageInitialLoading && settings.info(m.billing_usage_overageTitle(), usageError
              ? m.billing_loadFailed() : m.billing_units_creditAmount({ amount: formatCreditMicros(overageUsage?.total_micros) })),
            canManageBilling && settings.action('overage', m.billing_overage_enableLabel(), () => setDetail('overage'),
              { target: 'settings.billing.overage', tone: 'link' })),
          canManageBilling && settings.group(undefined, settings.action('redeem', m.billing_inviteCode_rowLabel(),
            () => setDetail('redeem'), { target: 'settings.billing.redeem-code', tone: 'link' })),
        ]}
      />
    )
  }

  return (
    <TargetScope prefix="settings.billing">
      <SettingsSection
        title={m.billing_sections_balance()}
        target="balance"
        data-billing-balance-section=""
      >
      {walletInitialLoading ? (
        <InlineLoadingRow surface="card-row" size="md">
          {m.common_loading()}
        </InlineLoadingRow>
      ) : walletError ? (
        <SettingsRow>
          <div className="min-w-0 flex-1 space-y-1">
            <span className="text-[13.5px] text-danger">{m.billing_loadFailed()}</span>
            <ErrorCorrelation error={walletError} />
          </div>
        </SettingsRow>
      ) : (
        <SettingsRow stack="sm" className="max-md:flex-col max-md:items-stretch max-md:gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span className="text-[14px] leading-snug font-normal text-ink">{m.billing_available()}</span>
              <span className="text-[14px] leading-snug font-medium text-ink tabular-nums">
                {wallet ? formatMoney(figures.display, wallet.currency) : emptyValue}
              </span>
            </div>
            {balanceRowDescription && (
              <p className="mt-0.5 text-[12.5px] text-ink-3">{balanceRowDescription}</p>
            )}
            {wallet && (
              <PromotionalBalanceLine
                currency={wallet.currency}
                amount={figures.promotional}
                expiresAt={figures.promotionalExpiresAt}
                expiringAmount={figures.promotionalExpiring}
                onViewPromoCredits={() => openWalletTab('promo')}
              />
            )}
            {wallet && figures.debt > 0 && (
              <p className="mt-0.5 text-[12.5px] text-danger">
                {m.billing_debtOutstanding({ amount: formatMoney(figures.debt, wallet.currency) })}
              </p>
            )}
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2 max-md:w-full">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              data-wallet-transactions-trigger=""
              onClick={() => openWalletTab('transactions')}
            >
              {m.billing_walletTransactions_trigger()}
            </Button>
            {canManageBilling && <TopUpDialog currency={wallet?.currency} />}
          </div>
        </SettingsRow>
      )}

      {usageInitialLoading ? (
        <InlineLoadingRow surface="card-row" size="md">
          {m.common_loading()}
        </InlineLoadingRow>
      ) : usageError ? (
        <SettingsRow>
          <div className="min-w-0 flex-1 space-y-1">
            <span className="text-[13.5px] text-danger">{m.billing_loadFailed()}</span>
            <ErrorCorrelation error={usageError} />
          </div>
        </SettingsRow>
      ) : (
        <SettingsRow label={m.billing_usage_overageTitle()}>
          <span className="text-[13.5px] font-medium text-ink tabular-nums">
            {m.billing_units_creditAmount({
              amount: formatCreditMicros(overageUsage?.total_micros),
            })}
          </span>
        </SettingsRow>
      )}

      {canManageBilling && <OveragePolicy target="overage" canManageBilling={canManageBilling} />}

      {canManageBilling && (
        <SettingsRow label={m.billing_inviteCode_rowLabel()} target="redeem-code">
          <InviteCodeDialog />
        </SettingsRow>
      )}

      {transactions}
      </SettingsSection>
    </TargetScope>
  )
}
