import { cloudEdition } from './cloud'
import { ossEdition } from './oss'
import type { Edition } from './types'

export type {
  Edition,
  EditionAuthProvider,
  EditionRouteDefinition,
  EditionSettingsNavItem,
  EditionSlotMap,
  UserAccountMenuItem,
} from './types'

const EDITION_REGISTRY: Record<Edition['id'], Edition> = {
  cloud: cloudEdition,
  oss: ossEdition,
}

function resolveBuildEdition(): Edition {
  const configured = import.meta.env.VITE_EDITION?.trim().toLowerCase()
  if (configured === 'oss') return EDITION_REGISTRY.oss
  return EDITION_REGISTRY.cloud
}

export const activeEdition: Edition = resolveBuildEdition()
