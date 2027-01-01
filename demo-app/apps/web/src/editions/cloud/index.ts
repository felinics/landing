import { preloadDataChart } from '@/embeds/charts'
import { ONBOARDING_GUEST_PATH, ONBOARDING_REPLAY_PATH } from '@/shared/routing/return-to'
import { createPreloadableRoute, createSuspendedRoute } from '../create-suspended-route'
import type { Edition } from '../types'
import { cloudAccessPolicy } from './access-policy'
import { cloudLegacyRedirects } from './legacy-redirects'
import { cloudSlots, preloadSupportDialog } from './slots'
import { cloudTargetManifest } from './targets.manifest'

const CloudPlansRoute = createSuspendedRoute(() =>
  import('./billing/pages/PlansPage').then((mod) => ({ default: mod.PlansPage })),
)
const CloudInviteRoute = createSuspendedRoute(() =>
  import('@/pages/auth/InvitePage').then((mod) => ({ default: mod.InvitePage })),
)
const CloudSetupRoute = createSuspendedRoute(() =>
  import('@/pages/auth/SetupPage').then((mod) => ({ default: mod.SetupPage })),
)
const CloudOnboardingRoute = createSuspendedRoute(() =>
  import('@/pages/auth/OnboardingPage').then((mod) => ({ default: mod.OnboardingPage })),
)
const CloudBillingReturnRoute = createSuspendedRoute(() =>
  import('./billing/pages/BillingReturnPage').then((mod) => ({ default: mod.BillingReturnPage })),
)
const CloudBillingInvoiceRoute = createSuspendedRoute(() =>
  import('./billing/pages/InvoiceDetailPage').then((mod) => ({ default: mod.InvoiceDetailPage })),
)

const onboardingRoute = {
  label: 'Onboarding',
  access: {
    accessLevel: 'runtime',
    layout: 'fullscreen',
    allowTeamIdQuerySwitch: true,
  },
  component: CloudOnboardingRoute,
} as const

const teamMembersSettingsRoute = createPreloadableRoute(() =>
  import('./team/TeamMembersSection').then((mod) => ({ default: mod.TeamMembersSection })),
)
const usageSettingsRoute = createPreloadableRoute(() =>
  import('./billing/usage/UsageSettingsPage').then((mod) => ({ default: mod.UsageSettingsPage })),
)
const usageBillingSettingsRoute = createPreloadableRoute(() =>
  import('./billing/UsageBillingSection').then((mod) => ({ default: mod.UsageBillingSection })),
)

const CloudTeamMembersSettings = teamMembersSettingsRoute.Component
const CloudUsageSettings = usageSettingsRoute.Component
const CloudBillingSettings = usageBillingSettingsRoute.Component

export const cloudEdition: Edition = {
  id: 'cloud',
  displayName: 'Memoh Cloud',
  routes: [
    {
      id: 'cloud-plans',
      path: '/plans',
      label: 'Plans',
      access: {
        accessLevel: 'team',
        layout: 'fullscreen',
        allowTeamIdQuerySwitch: true,
      },
      component: CloudPlansRoute,
    },
    {
      id: 'cloud-invite',
      path: '/invite',
      label: 'Invite',
      access: {
        accessLevel: 'public',
        layout: 'fullscreen',
        exemptUnauthorizedRedirect: true,
      },
      component: CloudInviteRoute,
    },
    {
      id: 'cloud-setup',
      path: '/setup',
      label: 'Setup',
      access: {
        accessLevel: 'auth',
        layout: 'fullscreen',
      },
      component: CloudSetupRoute,
    },
    {
      id: 'cloud-onboarding',
      path: '/onboarding',
      ...onboardingRoute,
    },
    ...(ONBOARDING_REPLAY_PATH
      ? [{ ...onboardingRoute, id: 'cloud-onboarding-replay', path: ONBOARDING_REPLAY_PATH }]
      : []),
    ...(import.meta.env.DEV && ONBOARDING_GUEST_PATH ? [{
      id: 'cloud-onboarding-guest',
      path: ONBOARDING_GUEST_PATH,
      label: 'Onboarding',
      access: { accessLevel: 'public', layout: 'fullscreen' } as const,
      component: createSuspendedRoute(() =>
        import('@/pages/auth/GuestOnboardingPage').then((mod) => ({ default: mod.GuestOnboardingPage })),
      ),
    }] : []),
    {
      id: 'cloud-billing-return',
      path: '/billing/return',
      label: 'Billing Return',
      access: {
        accessLevel: 'team',
        layout: 'fullscreen',
        allowTeamIdQuerySwitch: true,
      },
      component: CloudBillingReturnRoute,
    },
    {
      id: 'cloud-billing-invoice',
      path: '/billing/invoices/$invoiceNo',
      label: 'Billing Invoice',
      access: {
        accessLevel: 'team',
        layout: 'fullscreen',
        allowTeamIdQuerySwitch: true,
      },
      component: CloudBillingInvoiceRoute,
    },
  ],
  legacyRedirects: cloudLegacyRedirects,
  accessPolicy: cloudAccessPolicy,
  settingsNavItems: [
    {
      id: 'team',
      getLabel: (m) => m.v15_settingsNav_teamMembers(),
      group: 'team',
      order: 10,
      component: CloudTeamMembersSettings,
    },
    {
      id: 'usage',
      getLabel: (m) => m.sidebar_usage(),
      group: 'team',
      order: 20,
      component: CloudUsageSettings,
    },
    {
      id: 'billing',
      getLabel: (m) => m.sidebar_billing(),
      group: 'team',
      order: 25,
      component: CloudBillingSettings,
    },
  ],
  preloadSettingsChunks() {
    teamMembersSettingsRoute.preload()
    usageSettingsRoute.preload()
    usageBillingSettingsRoute.preload()
    preloadDataChart()
    preloadSupportDialog()
  },
  slots: cloudSlots,
  authProvider: {
    id: 'cloud-platform-iam',
    supportsEmailCode: true,
    supportsOAuth: true,
    supportsPasswordLogin: true,
    supportsMultiTeam: true,
    supportsPlatformAccount: true,
    supportsTotpMfa: false,
    supportsDeviceSessions: false,
    loginPath: '/login',
  },
  targetManifest: cloudTargetManifest,
}
