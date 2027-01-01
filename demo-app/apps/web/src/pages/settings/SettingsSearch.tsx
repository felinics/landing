import { useState, type ReactNode } from 'react'
import {
  canManageTeamRole,
  useCanManageBilling,
  useAuthConfigQuery,
  useCurrentTeamId,
  useModelsQuery,
  useProvidersQuery,
  useServerCapabilitiesQuery,
  useTeamsQuery,
} from '@/data'
import type { Edition } from '@/editions'
import { useMessages } from '@/infra/i18n'
import { useSettingsPages } from '@/shared/routing'
import { SettingsSearchList } from '@/shared/settings/SettingsSearchList'
import { searchSettings, type SearchResult, type SearchSection } from './settings-search'

interface Props {
  edition: Edition
  sections: readonly SearchSection[]
  onSelect: (result: SearchResult) => void
  mobile?: boolean
  children: ReactNode
}

export function useSettingsSearch(
  edition: Edition,
  sections: readonly SearchSection[],
  query: string,
  mobileOverride?: boolean,
) {
  const m = useMessages()
  const detectedMobile = useSettingsPages()
  const mobile = mobileOverride ?? detectedMobile
  const searching = Boolean(query.trim())
  const { teamId } = useCurrentTeamId()
  const teams = useTeamsQuery({ enabled: searching && sections.some((s) => s.id === 'team') })
  const team = teams.data?.find((item) => item.team_id === teamId)
  const canManageTeam = canManageTeamRole(team?.role)
  const canManageBilling = useCanManageBilling()
  const auth = useAuthConfigQuery()
  const capabilities = useServerCapabilitiesQuery({ enabled: searching })
  const providers = useProvidersQuery({ enabled: searching })
  const models = useModelsQuery({ enabled: searching })

  return searching ? searchSettings(query, m, {
    sections, edition, mobile, canManageTeam,
    canManageBilling,
    passwordLogin: auth.data?.loginMethod === 'password',
    managedTitleModel: capabilities.data?.managedTitleModel === true,
    cloudRuntime: capabilities.data?.cloudRuntime === true,
    providers: providers.data ?? [],
    models: models.data ?? [],
  }) : []
}

export function SettingsSearch({ edition, sections, onSelect, mobile = false, children }: Props) {
  const [query, setQuery] = useState('')
  const results = useSettingsSearch(edition, sections, query, mobile)

  return (
    <SettingsSearchList
      mobile={mobile}
      query={query}
      onQueryChange={setQuery}
      results={results}
      onSelect={onSelect}
    >
      {children}
    </SettingsSearchList>
  )
}
