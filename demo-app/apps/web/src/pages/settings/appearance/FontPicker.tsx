import {
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  SearchableSelect,
  type SearchableSelectOption,
} from '@memohai/ui'
import { Check } from 'lucide-react'
import { useRef, useState } from 'react'
import { cssCodeFontFamilyValue, cssFontFamilyValue, DEFAULT_UI_FONT_FAMILY } from '@/data'
import { useMessages } from '@/infra/i18n'
import type { useAppearance } from './useAppearance'

type Font = ReturnType<typeof useAppearance>['uiFont']
type FontOption = { label: string; value: string }
type FontWindow = Window & { queryLocalFonts?: () => Promise<readonly { family: string }[]> }

const CUSTOM_VALUE = '__custom__'
const LOADING_VALUE = '__loading__'
const MAX_FONT_LENGTH = 256
const GENERIC_FAMILIES = new Set(['serif', 'sans-serif', 'monospace', 'cursive', 'fantasy', 'system-ui', 'ui-serif', 'ui-sans-serif', 'ui-monospace', 'ui-rounded'])
const commonMono = /mono|menlo|monaco|consolas|courier|fixed|^(source|fira|cascadia) code|^inconsolata$|^lucida console$/i

let cachedFonts: FontOption[] | null = null
let pendingFonts: Promise<FontOption[]> | null = null

function localFontValue(label: string): string | null {
  if (!label || GENERIC_FAMILIES.has(label.toLowerCase()) || /[\\"\p{Cc}]/u.test(label)) return null
  const value = /[,;']/.test(label) ? `"${label}"` : label
  return value.length <= MAX_FONT_LENGTH ? value : null
}

function fetchLocalFonts(): Promise<FontOption[]> {
  if (cachedFonts) return Promise.resolve(cachedFonts)
  if (pendingFonts) return pendingFonts
  const host = window as FontWindow
  if (!host.queryLocalFonts) return Promise.resolve([])
  pendingFonts = host.queryLocalFonts().then(faces => {
    const families = new Map<string, FontOption>()
    for (const face of faces) {
      const label = face.family.trim()
      const key = label.toLowerCase()
      if (!label || label.startsWith('.') || families.has(key) || key === 'inter' || key === 'inter variable' || key === 'misans') continue
      const value = localFontValue(label)
      if (value) families.set(key, { label, value })
    }
    cachedFonts = [...families.values()].sort((a, b) => a.label.localeCompare(b.label))
    return cachedFonts
  }).finally(() => { pendingFonts = null })
  return pendingFonts
}

export function useLocalFonts() {
  const [fonts, setFonts] = useState<FontOption[]>(cachedFonts ?? [])
  const [loading, setLoading] = useState(false)
  function load() {
    if (!cachedFonts && !pendingFonts) setLoading(true)
    void fetchLocalFonts().then(
      result => { setFonts(result); setLoading(false) },
      () => setLoading(false),
    )
  }
  return { fonts, loading, load }
}

function labelFont(code: boolean, value: string): string | undefined {
  if (!value || value === CUSTOM_VALUE || value === LOADING_VALUE) return undefined
  if (code) return cssCodeFontFamilyValue(value)
  return cssFontFamilyValue(value, DEFAULT_UI_FONT_FAMILY)
}

export function FontPicker({ id, font, local }: {
  id: 'ui-font-family' | 'code-font-family'
  font: Font
  local: ReturnType<typeof useLocalFonts>
}) {
  const m = useMessages()
  const input = useRef<HTMLInputElement>(null)
  const [draft, setDraft] = useState<string | null>(null)
  const code = id === 'code-font-family'
  const defaultLabel = code ? `${m.settings_appearance_fontDefault()} (ui-monospace)` : m.settings_appearance_fontDefault()
  const defaults: FontOption[] = code
    ? [{ value: '', label: defaultLabel }]
    : [
        { value: '', label: defaultLabel },
        { value: 'system-ui', label: m.settings_appearance_fontSystem() },
        { value: 'Inter Variable', label: 'Inter' },
        { value: 'MiSans', label: 'MiSans' },
      ]
  const options: SearchableSelectOption[] = [...defaults]
  if (font.value && !options.some(item => item.value === font.value) && !local.fonts.some(item => item.value === font.value)) {
    options.push({ value: font.value, label: font.value })
  }
  options.push({ value: CUSTOM_VALUE, label: m.settings_appearance_customFont() })
  const groupLabel = m.settings_appearance_localFonts()
  if (local.loading) options.push({ value: LOADING_VALUE, label: m.settings_appearance_loadingLocalFonts(), group: 'local', groupLabel, disabled: true })
  const families = code ? [...local.fonts].sort((a, b) => Number(commonMono.test(b.label)) - Number(commonMono.test(a.label))) : local.fonts
  for (const family of families) options.push({ ...family, group: 'local', groupLabel })

  return (
    <>
      <SearchableSelect
        id={id}
        aria-label={font.label}
        variant="quiet"
        className="max-w-[220px]"
        popoverWidth="w-64"
        popoverClassName="flex max-h-[var(--available-height)] flex-col"
        maxListHeight={260}
        searchable
        searchPlaceholder={m.settings_appearance_fontSearch()}
        options={options}
        renderOption={(option, { selected }) => (
          <>
            <span data-font-label="" className="min-w-0 flex-1 truncate" style={{ fontFamily: labelFont(code, option.value) }}>
              {option.label}
            </span>
            {selected && <Check size={14} strokeWidth={1.75} className="shrink-0 text-ink-2" aria-hidden="true" />}
          </>
        )}
        value={font.value}
        renderValue={option => option?.label ?? defaultLabel}
        onValueChange={value => {
          if (value === CUSTOM_VALUE) setDraft(font.value)
          else font.commit(value)
        }}
        onOpen={local.load}
      />
      <Dialog open={draft !== null} onOpenChange={open => { if (!open) setDraft(null) }}>
        <DialogContent initialFocus={input} finalFocus={() => document.getElementById(id)}>
          <DialogHeader>
            <DialogTitle>{font.label}</DialogTitle>
          </DialogHeader>
          <Input
            ref={input}
            aria-label={font.label}
            className="mt-4 w-full font-mono"
            value={draft ?? ''}
            placeholder={font.placeholder}
            maxLength={MAX_FONT_LENGTH}
            onChange={event => setDraft(event.target.value)}
            onKeyDown={event => {
              if (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) return
              if (event.key === 'Enter') {
                event.preventDefault()
                if (draft !== null) font.commit(draft)
                setDraft(null)
              }
            }}
          />
          <DialogFooter>
            <Button variant="ghost" onClick={() => setDraft(null)}>{m.common_cancel()}</Button>
            <Button variant="primary" onClick={() => {
              if (draft !== null) font.commit(draft)
              setDraft(null)
            }}>{m.common_save()}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
