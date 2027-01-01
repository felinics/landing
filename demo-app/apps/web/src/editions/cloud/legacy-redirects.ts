import { normalizeLocationHash, normalizeLocationSearch } from '@/shared/routing'
import type { LegacyRedirectLocation, LegacyRedirectRule } from '../types'

function normalizePath(pathname: string): string {
  const lower = pathname.toLowerCase()
  return lower.length > 1 ? lower.replace(/\/+$/, '') || '/' : lower
}

function appendSearchAndHash(targetPath: string, location: LegacyRedirectLocation): string {
  const search = normalizeLocationSearch(location.search)
  const hash = normalizeLocationHash(location.hash)
  return `${targetPath}${search}${hash}`
}

function buildSetupModeRedirect(
  mode: 'no-team' | 'create' | 'provisioning',
  location: LegacyRedirectLocation,
): string {
  const rawSearch = normalizeLocationSearch(location.search)
  const existing = new URLSearchParams(rawSearch.startsWith('?') ? rawSearch.slice(1) : rawSearch)
  const params = new URLSearchParams({ mode })
  for (const [key, value] of existing.entries()) {
    if (key !== 'mode') {
      params.append(key, value)
    }
  }
  const hash = normalizeLocationHash(location.hash)
  return `/setup?${params.toString()}${hash}`
}

export const cloudLegacyRedirects: readonly LegacyRedirectRule[] = [
  {
    id: 'cloud-billing-return',
    match(location) {
      if (normalizePath(location.pathname) === '/settings/billing/return') {
        return appendSearchAndHash('/billing/return', location)
      }
      return null
    },
  },
  {
    id: 'cloud-billing-invoice',
    match(location) {
      const match = /^\/settings\/billing\/invoices\/([^/]+)\/?$/i.exec(location.pathname)
      if (!match) return null
      return appendSearchAndHash(`/billing/invoices/${match[1]}`, location)
    },
  },
  {
    id: 'cloud-invite-accept',
    match(location) {
      if (normalizePath(location.pathname) === '/invite/accept') {
        return appendSearchAndHash('/invite', location)
      }
      return null
    },
  },
  {
    id: 'cloud-no-team',
    match(location) {
      if (normalizePath(location.pathname) === '/no-team') {
        return buildSetupModeRedirect('no-team', location)
      }
      return null
    },
  },
  {
    id: 'cloud-create-team',
    match(location) {
      if (normalizePath(location.pathname) === '/create-team') {
        return buildSetupModeRedirect('create', location)
      }
      return null
    },
  },
  {
    id: 'cloud-team-provisioning',
    match(location) {
      if (normalizePath(location.pathname) === '/team-provisioning') {
        return buildSetupModeRedirect('provisioning', location)
      }
      return null
    },
  },
]
