import { NextStepIcon } from '@memohai/icon/ui'
import { Button, DEFAULT_NEW_BOT_AVATAR, TargetScope } from '@memohai/ui'
import { useRouter } from '@tanstack/react-router'
import { useState } from 'react'
import { readOnboardingSession, updateOnboardingSession } from '@/data'
import { useMessages } from '@/infra/i18n'
import { useMobileBackHandler } from '@/infra/mobile-back-stack'
import { randomCatName } from '@/modules/bots/create/BotIdentityFields'
import { ONBOARDING_GUEST_PATH, ONBOARDING_REPLAY_PATH, buildLoginRedirectPath, usePageSearch } from '@/shared/routing'
import { FirstBotIdentity, FirstBotNameForm } from './FirstBotIdentity'
import { readOnboardingDraft } from './onboarding-draft'
import { OnboardingLayout } from './OnboardingLayout'

// The public, development-only entry edits just a name and an avatar. It
// never mounts workspace queries or gains access to a Bot creation stream.
export function GuestOnboardingPage() {
  const m = useMessages()
  const router = useRouter()
  const path = ONBOARDING_GUEST_PATH ?? ''
  const search = usePageSearch(path)
  const [saved] = useState(() => readOnboardingDraft(readOnboardingSession(path).draft))
  const [draft, setDraft] = useState(() => ({
    botName: saved.botName ?? randomCatName(),
    botAvatar: saved.botAvatar ?? DEFAULT_NEW_BOT_AVATAR,
  }))
  // A copied avatar URL has no accepted name in a fresh browser tab.
  const [named, setNamed] = useState(Boolean(saved.botName?.trim()))
  const step = named && search ? new URLSearchParams(search).get('step') : null
  const stage = step === '3' ? 'sessions' : step === '2' ? 'avatar' : 'name'

  function edit(next: typeof draft) {
    setDraft(next)
    updateOnboardingSession(path, { draft: next })
  }

  function back() {
    router.history.replace(`${path}?step=${stage === 'sessions' ? 2 : 1}`)
    return true
  }

  useMobileBackHandler(back, stage !== 'name')
  if (!path || search === null) return null

  return (
    <TargetScope prefix="onboarding">
      <OnboardingLayout
        className="bg-page"
        syncLanguage={false}
        showPreferences={stage === 'name'}
      >
        <FirstBotIdentity
          onBack={back}
          stage={stage}
          onContinue={() => router.history.replace(`${path}?step=3`)}
          name={draft.botName}
          avatar={draft.botAvatar}
          onAvatarChange={(patch) => {
            edit({ ...draft, botAvatar: { ...draft.botAvatar, ...patch } })
          }}
        >
          {stage === 'sessions' ? (
            <Button
              variant="primary"
              size="lg"
              className="auth-native-cta h-11 w-full"
              trailingIcon={<NextStepIcon size={16} aria-hidden />}
              onClick={() => router.history.replace(buildLoginRedirectPath(`${ONBOARDING_REPLAY_PATH}?step=3&from=guest`))}
            >
              {m.auth_login()}
            </Button>
          ) : stage === 'name' && (
            <FirstBotNameForm
              name={draft.botName}
              onChange={(botName) => edit({ ...draft, botName })}
              onSubmit={(event) => {
                event.preventDefault()
                if (!draft.botName.trim()) return
                edit({ ...draft, botName: draft.botName.trim() })
                setNamed(true)
                router.history.replace(`${path}?step=2`)
              }}
            />
          )}
        </FirstBotIdentity>
      </OnboardingLayout>
    </TargetScope>
  )
}
