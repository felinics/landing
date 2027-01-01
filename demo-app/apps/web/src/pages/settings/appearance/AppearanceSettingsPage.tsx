import {
  RowLabel,
  Select,
  SegmentedControl,
  SegmentedItem,
  SettingsRow,
  SettingsSection,
  Switch,
  TargetScope,
  useTargetAvailability,
  useUiTarget,
} from '@memohai/ui'
import { useRouterState } from '@tanstack/react-router'
import { ChevronRight, Keyboard, Monitor, Moon, SlidersHorizontal, Sun } from 'lucide-react'
import { useState } from 'react'
import { useMessages } from '@/infra/i18n'
import { isAppearanceAdvancedTarget, parseSettingsHash } from '@/shared/routing'
import { useTargetOrchestrator } from '@/shared/targets'
import { useAppearance } from './useAppearance'
import { AppearanceAdvancedDialog } from './AppearanceAdvancedDialog'
import { FontPicker, useLocalFonts } from './FontPicker'
import { KeyboardShortcutsDialog } from './KeyboardShortcutsDialog'

function AdvancedRow({ onClick }: { onClick: () => void }) {
  const m = useMessages()
  return (
    <SettingsSection>
      <SettingsRow
        inset="left-11"
        leading={<SlidersHorizontal size={17} strokeWidth={1.75} aria-hidden="true" />}
        target="settings.general.advanced"
        label={m.settings_appearance_advanced()}
        onClick={onClick}
      >
        <ChevronRight size={15} strokeWidth={1.65} className="text-ink-3" aria-hidden="true" />
      </SettingsRow>
    </SettingsSection>
  )
}

function DesktopAppearanceActions() {
  const m = useMessages()
  const targetOrchestrator = useTargetOrchestrator()
  const activeTarget = targetOrchestrator?.activeTarget ?? null
  const locationHash = useRouterState({ select: (state) => state.location.hash })
  const locationSearch = useRouterState({ select: (state) => state.location.searchStr })
  const hashRequestsShortcuts = parseSettingsHash(locationHash, locationSearch)?.section === 'keyboard'
  const targetRequestsShortcuts =
    hashRequestsShortcuts
    || activeTarget === 'settings.general.chat-shortcuts'
    || activeTarget === 'settings.general.send-key'
    || Boolean(activeTarget?.startsWith('settings.general.chat-shortcuts.'))

  const [shortcutsOpen, setShortcutsOpen] = useState(() => targetRequestsShortcuts)
  const [prevShortcutsSignal, setPrevShortcutsSignal] = useState<string>(
    () => `${activeTarget ?? ''}|${hashRequestsShortcuts ? '1' : '0'}`,
  )
  const targetRequestsAdvanced = isAppearanceAdvancedTarget(activeTarget)
  const [advancedOpen, setAdvancedOpen] = useState(targetRequestsAdvanced)

  const shortcutsSignal = `${activeTarget ?? ''}|${hashRequestsShortcuts ? '1' : '0'}`
  if (shortcutsSignal !== prevShortcutsSignal) {
    setPrevShortcutsSignal(shortcutsSignal)
    if (targetRequestsAdvanced) setAdvancedOpen(true)
    if (targetRequestsShortcuts) {
      setShortcutsOpen(true)
    }
  }

  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <SettingsSection>
          <SettingsRow
            inset="left-11"
            leading={<Keyboard size={17} strokeWidth={1.75} aria-hidden="true" />}
            target="settings.general.keyboard"
            label={m.settings_keyboard_title()}
            onClick={() => setShortcutsOpen(true)}
          >
            <ChevronRight size={15} strokeWidth={1.65} className="text-ink-3" aria-hidden="true" />
          </SettingsRow>
        </SettingsSection>
        <AdvancedRow onClick={() => setAdvancedOpen(true)} />
      </div>
      <KeyboardShortcutsDialog open={shortcutsOpen} onOpenChange={setShortcutsOpen} />
      <AppearanceAdvancedDialog open={advancedOpen} onOpenChange={setAdvancedOpen} />
    </>
  )
}

const THEME_ICONS = { system: Monitor, light: Sun, dark: Moon }

export function AppearanceSettingsPage({ onOpenAdvanced }: { onOpenAdvanced?: () => void }) {
  const m = useMessages()
  const { ref, targetProps } = useUiTarget<HTMLDivElement>('settings.general', { absolute: true })
  const { language, theme, notifications, uiFont, codeFont } = useAppearance()
  const localFonts = useLocalFonts()
  const hasDesktopShortcuts = !onOpenAdvanced
  useTargetAvailability('settings.general.keyboard', hasDesktopShortcuts)
  useTargetAvailability('settings.general.send-key', hasDesktopShortcuts)
  useTargetAvailability('settings.general.chat-shortcuts', hasDesktopShortcuts)

  return (
    <div ref={ref} {...targetProps} className="flex flex-col gap-6 md:gap-7">
      <TargetScope prefix="settings.general">
        <SettingsSection title={m.settings_appearance_interface()} target="appearance">
          <SettingsRow target="language">
            <RowLabel text={language.label} />
            <Select {...language} className="max-md:max-w-[180px]" />
          </SettingsRow>
          <SettingsRow
            target="theme"
            className="max-md:flex-col max-md:items-stretch max-md:gap-2.5"
          >
            <RowLabel text={theme.label} />
            <SegmentedControl
              label={theme.label}
              size="lg"
              className="max-md:grid max-md:w-full max-md:grid-cols-3"
            >
              {theme.options.map(({ value, label }) => {
                const Icon = THEME_ICONS[value]
                const fullLabel = value === 'system' ? m.settings_themeSystem() : label
                return (
                  <SegmentedItem
                    key={value}
                    active={theme.value === value}
                    aria-label={fullLabel}
                    onClick={() => theme.onValueChange(value)}
                    className="max-md:h-[38px] max-md:w-full max-md:px-2 max-md:text-[13.5px]"
                  >
                    <Icon size={15} strokeWidth={1.65} aria-hidden="true" />
                    <span className="max-md:hidden">{fullLabel}</span>
                    <span className="md:hidden">{label}</span>
                  </SegmentedItem>
                )
              })}
            </SegmentedControl>
          </SettingsRow>
          <SettingsRow
            target="notifications"
            label={notifications.label}
            description={notifications.description}
            className="max-md:gap-4"
          >
            <Switch
              checked={notifications.checked}
              disabled={notifications.disabled}
              aria-label={notifications.label}
              onCheckedChange={(checked) => { void notifications.onCheckedChange(checked) }}
            />
          </SettingsRow>
        </SettingsSection>
        <SettingsSection title={m.settings_appearance_typography()} target="typography">
          <SettingsRow target="ui-font-family" label={uiFont.label}>
            <FontPicker id="ui-font-family" font={uiFont} local={localFonts} />
          </SettingsRow>
          <SettingsRow target="code-font-family" label={codeFont.label}>
            <FontPicker id="code-font-family" font={codeFont} local={localFonts} />
          </SettingsRow>
        </SettingsSection>
      </TargetScope>
      {onOpenAdvanced ? <AdvancedRow onClick={onOpenAdvanced} /> : <DesktopAppearanceActions />}
    </div>
  )
}
