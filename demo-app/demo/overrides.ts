import type { Plugin } from 'vite'

/**
 * Build-time edits to the vendored app, so `apps/` and `packages/` stay byte-for-byte
 * upstream and a resync is a plain copy. Every anchor must match exactly once: when
 * upstream changes one, the build fails here instead of shipping a demo that sends.
 */
export interface SourceOverride {
  readonly file: string
  readonly anchor: string
  readonly insertAfter: string
}

export const sourceOverrides: readonly SourceOverride[] = [
  {
    // Composer submit: button, Enter and presets. Runs before the draft is cleared.
    file: 'apps/web/src/modules/chat/composer-ui/ChatComposer.tsx',
    anchor: '  async function submitDraft(overrideText?: string) {\n',
    insertAfter: '    if (globalThis.__memohDemo?.blockSend(overrideText ?? draft)) return\n',
  },
  {
    // Buttons inside generated interfaces that would post a follow-up message.
    file: 'apps/web/src/modules/chat/composer-ui/ChatStage.tsx',
    anchor: '  async function handleSendPrompt(prompt: string) {\n',
    insertAfter: '    if (globalThis.__memohDemo?.blockSend(prompt)) return\n',
  },
  {
    // Retrying an answer or saving an edited message.
    file: 'apps/web/src/modules/chat/transcript/ChatTranscript.tsx',
    anchor: '  async function submitTurnAction(turnId: string, nextText?: string) {\n',
    insertAfter: "    if (globalThis.__memohDemo?.blockSend(nextText ?? 'retry')) return\n",
  },
  {
    // Bot settings are a dialog driven by this store value, not by a URL app.ts could intercept.
    file: 'apps/web/src/application/layout/layout.store.ts',
    anchor: '  setBotSettingsSubpage: (botId, subpage) => {\n',
    insertAfter: '    if (subpage && globalThis.__memohDemo?.blockSettings()) return\n',
  },
]

export function applyOverride(code: string, { file, anchor, insertAfter }: SourceOverride): string {
  const matches = code.split(anchor).length - 1
  if (matches !== 1) {
    throw new Error(`Demo override for ${file} expected its anchor once, found ${matches}. Update demo/overrides.ts.`)
  }
  return code.replace(anchor, () => anchor + insertAfter)
}

export function sourceOverridePlugin(): Plugin {
  const applied = new Set<string>()
  return {
    name: 'memoh-demo:source-overrides',
    enforce: 'pre',
    transform(code, id) {
      const path = id.split('?')[0]!.replaceAll('\\', '/')
      const override = sourceOverrides.find(({ file }) => path.endsWith(`/demo-app/${file}`))
      if (!override) return
      applied.add(override.file)
      return { code: applyOverride(code, override), map: null }
    },
    generateBundle() {
      const missing = sourceOverrides.filter(({ file }) => !applied.has(file))
      if (missing.length) {
        throw new Error(`Demo overrides never ran for: ${missing.map(({ file }) => file).join(', ')}`)
      }
    },
  }
}
