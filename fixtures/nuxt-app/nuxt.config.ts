import { umber } from '@umber-style/vite-vue'
import { leftOut } from './vite/leftOut'
import { defineNuxtConfig } from 'nuxt/config'

export default defineNuxtConfig({
  compatibilityDate: '2026-12-01',
  devtools: { enabled: false },
  telemetry: false,
  features: { inlineStyles: false },
  // The workspace packages export TypeScript source, which the build of the server has to compile.
  build: { transpile: [/@umber-style\//, /@umber-fixtures\//] },
  // Streaming, which Nuxt keeps behind a flag, is on for one page: what it does to the styles is a test.
  experimental: { ssrStreaming: true },
  routeRules: {
    '/**': { streaming: false },
    '/streamed': { streaming: true },
    '/static': { prerender: true },
  },
  // The compiler follows the entries of the build to the set-up file, and those of Nuxt are in its package.
  vite: { plugins: [umber({ packages: ['nuxt'] }), leftOut()] },
})
