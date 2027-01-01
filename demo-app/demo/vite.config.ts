import babel from '@rolldown/plugin-babel'
import tailwindcss from '@tailwindcss/vite'
import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import { webBuildPlugins } from '../apps/web/vite.shared.mjs'
import { sourceOverridePlugin } from './overrides'

const path = (relative: string) => fileURLToPath(new URL(relative, import.meta.url))
const webRoot = path('../apps/web')

// The self-hosted edition needs no team scope, billing or sign-in provider.
process.env.VITE_EDITION = 'oss'

export default defineConfig({
  root: path('.'),
  base: '/memoh-demo/',
  publicDir: false,
  plugins: [
    sourceOverridePlugin(),
    ...webBuildPlugins(webRoot),
    react(),
    babel({ presets: [reactCompilerPreset()] }),
    tailwindcss(),
  ],
  resolve: {
    dedupe: ['react', 'react-dom', 'react/jsx-runtime', 'react/jsx-dev-runtime', 'react/compiler-runtime'],
    alias: { '@': `${webRoot}/src` },
  },
  // Keep prior hashed chunks available to already-open iframes during rebuilds.
  // Clearing this served directory briefly routes the iframe to the host's 404.
  build: { outDir: path('../../public/memoh-demo'), emptyOutDir: false },
  server: { host: '127.0.0.1', port: 5181 },
})
