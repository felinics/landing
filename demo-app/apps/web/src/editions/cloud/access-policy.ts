import { normalizeTeamRole, resolveBillingReturnTeam, takeInterruptedWorkspace } from '@/data'
import { ONBOARDING_REPLAY_PATH, normalizeLocationHash, sanitizeReturnTo } from '@/shared/routing'
import type {
  AccessGateDecision,
  AccessPolicy,
  AccessPolicyContext,
  AccessTeamSummary,
  TeamRuntimeRouteState,
} from '../types'
import { boundPurchaseTeam } from './billing/checkout-return'

export function isCurrentTeamOwner(
  teams: readonly AccessTeamSummary[],
  currentTeamId: string,
): boolean {
  const current = teams.find((team) => team.team_id === currentTeamId)
  return normalizeTeamRole(current?.role) === 'TEAM_ROLE_OWNER'
}

function isRestartOnboardingQuery(value: string | undefined): boolean {
  if (!value) return false
  const normalized = value.trim().toLowerCase()
  return normalized === '1' || normalized === 'true' || normalized === 'yes'
}

function stripRestartOnboardingParam(pathname: string, search: string, hash: string): string {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search)
  params.delete('restart_onboarding')
  const qs = params.toString()
  return `${pathname}${qs ? `?${qs}` : ''}${normalizeLocationHash(hash)}`
}

async function resolveTeamRuntime(
  teams: readonly AccessTeamSummary[],
  currentTeamId: string,
  setCurrentTeamId: (teamId: string) => void | Promise<void>,
  readRuntimeState: AccessPolicyContext['readRuntimeState'],
): Promise<{ state: TeamRuntimeRouteState; activeTeamId: string }> {
  if (teams.length === 0) {
    return { state: 'no-team', activeTeamId: '' }
  }

  const availableIds = teams.map((team) => team.team_id).filter(Boolean)
  const validCurrentId = availableIds.includes(currentTeamId) ? currentTeamId : ''
  const orderedIds = validCurrentId
    ? [validCurrentId, ...availableIds.filter((id) => id !== validCurrentId)]
    : availableIds

  for (const teamId of orderedIds) {
    const state = await readRuntimeState(teamId)
    if (state === 'unauthorized') {
      return { state: 'unauthorized', activeTeamId: validCurrentId }
    }
    if (state === 'missing') {
      continue
    }
    if (teamId !== currentTeamId) {
      await setCurrentTeamId(teamId)
    }
    return { state, activeTeamId: teamId }
  }

  return { state: 'missing', activeTeamId: validCurrentId }
}

export const cloudAccessPolicy: AccessPolicy = {
  async evaluate(ctx: AccessPolicyContext): Promise<AccessGateDecision> {
    const {
      pathname,
      search,
      hash,
      query,
      meta,
      teams,
      setCurrentTeamId,
      teamCreationAllowed,
      readRuntimeState,
      hasOnboardingInProgress,
      ensureOnboarding,
      resetOnboarding,
      returnTo,
    } = ctx

    let activeTeamId = ctx.currentTeamId
    const restart = isRestartOnboardingQuery(query.restart_onboarding)
    // A login without an active runtime may go through provisioning first.
    // Its eventual return URL must not trigger a second onboarding.
    const strippedUrl = restart ? stripRestartOnboardingParam(pathname, search, hash) : undefined
    const fallbackReturnTarget = query.return_to ?? strippedUrl ?? returnTo.captureCurrent()

    if (pathname === '/setup' && query.mode === 'unavailable') return { kind: 'allow' }

    // Bot handles are only unique within a team. Never open a link for a
    // removed or ambiguous membership against the current team's namesake.
    if (meta.allowTeamIdQuerySwitch || meta.layout === 'workbench') {
      const ids = new URLSearchParams(search).getAll('team_id')
      const resume = takeInterruptedWorkspace()
      // Payment providers must establish the order's team independently.
      const resumeHere = resume && !ids.length && pathname !== '/billing/return' && !query.setup_mandate_id
      if (resumeHere) {
        if (resume.sameUser) ids.push(resume.teamId)
        else if (returnTo.captureCurrent()) return { kind: 'redirect', to: '/', replace: true }
      }
      const setupReturn = query.setup_mandate_id && hash.startsWith('#settings/billing')
      if (pathname === '/billing/return' || setupReturn) {
        // A hosted return may omit team_id. Apply the same validated binding
        // here and on the destination, before either picks a default team.
        const team = resolveBillingReturnTeam(search, teams, boundPurchaseTeam(search))
        if (!team) {
          if (pathname === '/billing/return') return { kind: 'allow' }
          return { kind: 'redirect', to: '/billing/return' + search, replace: true }
        }
        if (!ids.length) ids.push(team.team_id)
      }
      if (ids.length > 0) {
        const target = ids[0]!.trim()
        const requested = target && ids.every((id) => id === ids[0])
          ? teams.find((team) => team.team_id === target)
          : undefined
        if (!requested) {
          const params = new URLSearchParams({ mode: 'unavailable' })
          let original = returnTo.captureCurrent()
          // Authentication routes cannot be return targets. Retry through
          // the original task so the gate can start onboarding once visible.
          const retryOnboarding = pathname === '/onboarding' && ids.length === 1 && target
          if (resumeHere || retryOnboarding) {
            const url = new URL(retryOnboarding ? sanitizeReturnTo(query.return_to) : original || '/', 'https://memoh.invalid')
            url.searchParams.set('team_id', target)
            original = url.pathname + url.search + url.hash
          }
          if (original) params.set('return_to', original)
          return { kind: 'redirect', to: '/setup?' + params.toString(), replace: true }
        }
        if (requested.team_id !== activeTeamId) {
          await setCurrentTeamId(requested.team_id)
          activeTeamId = requested.team_id
        }
      }
    }

    // A missing payment team needs a recovery message, not a new workspace.
    if (pathname === '/billing/return' && teams.length === 0) return { kind: 'allow' }

    if (teams.length === 0) {
      const targetMode = teamCreationAllowed ? 'create' : 'no-team'
      if (pathname === '/setup' && query.mode === targetMode) {
        return { kind: 'allow' }
      }
      return {
        kind: 'redirect',
        to: returnTo.buildSetupRedirect(targetMode, fallbackReturnTarget),
        replace: true,
      }
    }

    if (meta.accessLevel === 'team') {
      const hasValidCurrent = teams.some((team) => team.team_id === activeTeamId)
      if (!hasValidCurrent && teams[0]?.team_id) {
        await setCurrentTeamId(teams[0].team_id)
      }
      return { kind: 'allow' }
    }

    const runtimeResult = await resolveTeamRuntime(
      teams,
      activeTeamId,
      setCurrentTeamId,
      readRuntimeState,
    )

    if (runtimeResult.state === 'unauthorized') {
      return {
        kind: 'redirect',
        to: returnTo.buildLoginRedirect(fallbackReturnTarget),
        replace: true,
      }
    }

    if (runtimeResult.state === 'missing' || runtimeResult.state === 'no-team') {
      const targetMode = teamCreationAllowed ? 'create' : 'no-team'
      if (pathname === '/setup' && query.mode === targetMode) {
        return { kind: 'allow' }
      }
      return {
        kind: 'redirect',
        to: returnTo.buildSetupRedirect(targetMode, fallbackReturnTarget),
        replace: true,
      }
    }

    activeTeamId = runtimeResult.activeTeamId
    const owner = isCurrentTeamOwner(teams, activeTeamId)

    if (runtimeResult.state === 'failed' || runtimeResult.state === 'unavailable' || runtimeResult.state === 'unknown') {
      if (pathname === '/setup' && query.mode === 'provisioning') return { kind: 'allow' }
      return {
        kind: 'redirect',
        to: returnTo.buildSetupRedirect('provisioning', fallbackReturnTarget),
        replace: true,
      }
    }

    // Reuse the normal page's runtime wait and creation checks. Only bypass
    // first-visit eligibility, never authentication or membership checks.
    if (pathname === ONBOARDING_REPLAY_PATH) return { kind: 'allow' }

    if (runtimeResult.state === 'provisioning') {
      if (owner) {
        if (pathname === '/onboarding') {
          return { kind: 'allow' }
        }
        return {
          kind: 'redirect',
          to: returnTo.buildOnboardingRedirect(fallbackReturnTarget),
          replace: true,
        }
      }
      if (pathname === '/setup' && query.mode === 'provisioning') {
        return { kind: 'allow' }
      }
      return {
        kind: 'redirect',
        to: returnTo.buildSetupRedirect('provisioning', fallbackReturnTarget),
        replace: true,
      }
    }

    // Runtime is active.
    if (pathname === '/setup') {
      if (query.mode === 'create' && query.intent === 'new' && teamCreationAllowed) {
        return { kind: 'allow' }
      }
      return {
        kind: 'redirect',
        to: returnTo.consume(query.return_to, '/'),
        replace: true,
      }
    }

    if (strippedUrl) {
      if (owner && resetOnboarding) {
        let resetOk = false
        try {
          resetOk = await resetOnboarding()
        } catch {
          resetOk = false
        }
        if (resetOk) {
          return {
            kind: 'redirect',
            to: returnTo.buildOnboardingRedirect(strippedUrl),
            replace: true,
          }
        }
      }
      return {
        kind: 'redirect',
        to: strippedUrl,
        replace: true,
      }
    }

    if (pathname === '/onboarding') {
      if (owner && hasOnboardingInProgress()) {
        return { kind: 'allow' }
      }
      const completed = !owner || await ensureOnboarding()
      if (completed) {
        return {
          kind: 'redirect',
          to: returnTo.consume(query.return_to, '/'),
          replace: true,
        }
      }
      return { kind: 'allow' }
    }

    if (owner && meta.accessLevel === 'runtime') {
      const completed = await ensureOnboarding()
      if (!completed) {
        return {
          kind: 'redirect',
          to: returnTo.buildOnboardingRedirect(returnTo.captureCurrent()),
          replace: true,
        }
      }
    }

    return { kind: 'allow' }
  },
}
