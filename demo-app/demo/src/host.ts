import { createNoopHostBridge, parseSafeHttpUrl, type HostBridge } from '@memohai/core/host'

/** Presents the desktop app on wide screens and the phone layout on narrow ones. */
export function createDemoHost(desktop: boolean): HostBridge {
  return {
    ...createNoopHostBridge({
      edition: 'oss',
      hostKind: desktop ? 'desktop' : 'browser',
      apiBaseUrl: '/api',
      platformApiBaseUrl: '/api/v1',
      publicOrigin: window.location.origin,
      wsAuthMode: 'cookie',
      requiresTeamScope: false,
      osFamily: desktop ? 'mac' : 'unknown',
      capabilities: { nativeWindowChrome: desktop },
    }),
    openExternal: async (url) => {
      window.open(parseSafeHttpUrl(url), '_blank', 'noopener,noreferrer')
    },
    // Remote icons would be the only third-party requests in the demo.
    loadRemoteIcon: async () => { throw new Error('Remote icons are not loaded in the demo') },
  }
}
