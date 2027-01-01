// @ts-check
import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { paraglideVitePlugin } from '@inlang/paraglide-js'

/** @param {string} webRoot */
export function webBuildPlugins(webRoot) {
  const outdir = resolve(webRoot, 'src/paraglide')
  return [
    {
      name: 'memoh:verify-patched-deps',
      configResolved() {
        execFileSync(process.execPath, [resolve(webRoot, '../../scripts/check-patched-deps.mjs')], { stdio: 'inherit' })
      },
    },
    paraglideVitePlugin({
      project: resolve(webRoot, 'project.inlang'),
      outdir,
      outputStructure: 'locale-modules',
    }),
    {
      name: 'memoh:verify-translations',
      // Paraglide can emit empty modules after a plugin import warning.
      async generateBundle() {
        const { locales } = await import(pathToFileURL(resolve(outdir, 'runtime.js')).href)
        for (const locale of locales) {
          const messages = await import(pathToFileURL(resolve(outdir, 'messages', locale + '.js')).href)
          if (!Object.values(messages).some(value => typeof value === 'function')) {
            throw new Error('Paraglide generated no translations for ' + locale + '. Check the inlang plugins.')
          }
        }
      },
    },
  ]
}
