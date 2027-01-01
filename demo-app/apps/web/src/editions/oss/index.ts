import type { TargetManifest } from '@memohai/core/targets'
import { baseTargetDomains, baseTargetMoved } from '../base-targets.manifest'
import { createSuspendedRoute } from '../create-suspended-route'
import type { Edition } from '../types'
import { ossAccessPolicy } from './access-policy'

const OssSetupRoute = createSuspendedRoute(() =>
  import('@/pages/auth/SetupPage').then((mod) => ({ default: mod.SetupPage })),
)
const OssOnboardingRoute = createSuspendedRoute(() =>
  import('@/pages/auth/OnboardingPage').then((mod) => ({ default: mod.OnboardingPage })),
)

export const ossTargetManifest: TargetManifest = {
  domains: [
    ...baseTargetDomains,
    {
      prefix: 'workbench',
      hostRoute: '/',
      gate: 'auth',
      kind: 'navigate',
      safety: 'readonly',
      description: 'Primary workbench shell',
    },
    {
      prefix: 'settings.providers',
      hostHash: '#settings/providers',
      params: ['provider'],
      gate: 'auth',
      kind: 'navigate',
      safety: 'readonly',
      description: 'Model and capability providers',
    },
    {
      prefix: 'settings.runtimes',
      hostHash: '#settings/runtimes',
      gate: 'auth',
      kind: 'navigate',
      safety: 'confirm-required',
      description: 'Connected runtimes and computer access',
    },
    {
      prefix: 'settings.supermarket',
      hostHash: '#settings/supermarket',
      params: ['app'],
      gate: 'auth',
      kind: 'navigate',
      safety: 'readonly',
      description: 'App supermarket catalog',
    },
    {
      prefix: 'setup',
      hostRoute: '/setup',
      gate: 'public',
      kind: 'navigate',
      safety: 'readonly',
      description: 'Initial administrator setup flow',
    },
    {
      prefix: 'connect.provider',
      hostRoute: '/connect/provider',
      params: ['provider'],
      gate: 'auth',
      kind: 'open',
      safety: 'confirm-required',
      description: 'Provider connection flow',
    },
  ],
  moved: {
    ...baseTargetMoved,
  },
}

export const ossEdition: Edition = {
  id: 'oss',
  displayName: 'Memoh OSS',
  routes: [
    {
      id: 'oss-setup',
      path: '/setup',
      label: 'Setup',
      access: {
        accessLevel: 'public',
        layout: 'fullscreen',
        exemptUnauthorizedRedirect: true,
      },
      component: OssSetupRoute,
    },
    {
      id: 'oss-onboarding',
      path: '/onboarding',
      label: 'Onboarding',
      access: {
        accessLevel: 'runtime',
        layout: 'fullscreen',
      },
      component: OssOnboardingRoute,
    },
  ],
  legacyRedirects: [],
  accessPolicy: ossAccessPolicy,
  settingsNavItems: [],
  slots: {},
  authProvider: {
    id: 'oss-local-auth',
    supportsEmailCode: false,
    supportsOAuth: false,
    supportsPasswordLogin: true,
    supportsMultiTeam: false,
    supportsPlatformAccount: false,
    supportsTotpMfa: false,
    supportsDeviceSessions: false,
    loginPath: '/login',
  },
  targetManifest: ossTargetManifest,
}
