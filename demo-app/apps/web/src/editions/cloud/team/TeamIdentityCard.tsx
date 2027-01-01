import {
  IconButton,
  InlineInput,
  SettingsRow,
  SettingsSection,
  Skeleton,
  TargetScope,
} from '@memohai/ui'
import { Check, Pencil, X } from 'lucide-react'
import { useRef, useState } from 'react'
import type { TeamSummary } from '@/data'
import { useMessages } from '@/infra/i18n'

export interface TeamIdentityCardProps {
  readonly team: TeamSummary | undefined
  readonly loading: boolean
  readonly isOwner: boolean
  readonly roleLabel: string
  readonly savingName: boolean
  readonly onSaveName: (nextName: string) => Promise<boolean>
}

export function TeamIdentityCard({
  team,
  loading,
  isOwner,
  roleLabel,
  savingName,
  onSaveName,
}: TeamIdentityCardProps) {
  const m = useMessages()
  const [editor, setEditor] = useState<{ value: string; attempt: number } | null>(null)
  const nameInputRef = useRef<HTMLInputElement>(null)

  if (loading) {
    return (
      <SettingsSection>
        <SettingsRow summary>
          <div className="min-w-0 flex-1 space-y-1.5">
            <Skeleton className="h-4 w-36 rounded-md" />
            <Skeleton className="h-3.5 w-20 rounded-md" />
          </div>
        </SettingsRow>
      </SettingsSection>
    )
  }

  if (!team) {
    return <p className="px-2 text-[13.5px] text-ink-3">{m.teamSettings_noTeam()}</p>
  }

  const readonly = !isOwner || savingName
  const teamName = team.name ?? ''

  function handleStartEdit() {
    if (readonly || !team) return
    setEditor({ value: teamName, attempt: 0 })
  }

  async function handleCommitName(nextValue: string) {
    if (!editor || savingName) return
    const saved = await onSaveName(nextValue)
    // InlineInput settles even on immediate validation errors. Remount it so
    // the failed value remains editable and Enter can commit another attempt.
    setEditor(saved ? null : { value: nextValue, attempt: editor.attempt + 1 })
  }

  function handleCancelEdit() {
    setEditor(null)
  }

  return (
    <TargetScope prefix="settings.people">
      <SettingsSection target="identity">
        <SettingsRow summary>
          <div className="min-w-0 flex-1">
            <div className="flex h-8 items-center gap-1.5 max-md:h-10">
              {editor && !readonly ? (
                <>
                  <InlineInput
                    key={editor.attempt}
                    ref={nameInputRef}
                    defaultValue={editor.value}
                    allowEmpty
                    aria-label={m.teamSettings_name()}
                    variant="field"
                    placeholder={m.teamSettings_name()}
                    className="max-w-[16rem] max-md:max-w-none"
                    onCommit={handleCommitName}
                    onCancel={handleCancelEdit}
                  />
                  <IconButton
                    label={m.common_confirm()}
                    size="sm"
                    tip={false}
                    className="max-md:size-9"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => nameInputRef.current?.blur()}
                  >
                    <Check size={14} strokeWidth={1.75} aria-hidden="true" />
                  </IconButton>
                  <IconButton
                    label={m.common_cancel()}
                    size="sm"
                    quiet
                    tip={false}
                    className="max-md:size-9"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={handleCancelEdit}
                  >
                    <X size={14} strokeWidth={1.75} aria-hidden="true" />
                  </IconButton>
                </>
              ) : (
                <>
                  <span className="truncate text-[14.5px] font-medium text-ink">
                    {teamName || roleLabel}
                  </span>
                  {!readonly && (
                    <IconButton
                      label={m.common_edit()}
                      size="sm"
                      quiet
                      tip={false}
                      onClick={handleStartEdit}
                      className="shrink-0 opacity-0 transition-opacity group-hover/row:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100 max-md:size-9"
                    >
                      <Pencil size={13.5} strokeWidth={1.65} aria-hidden="true" />
                    </IconButton>
                  )}
                </>
              )}
            </div>

            <div className="mt-0.5 truncate text-[12.5px] text-ink-3">{roleLabel}</div>
          </div>
        </SettingsRow>
      </SettingsSection>
    </TargetScope>
  )
}
