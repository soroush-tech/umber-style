import { defineNuxtConfig } from 'nuxt/config'

// Built twice for the tests (`build.mjs`): as it is, and with `UMBER_PLAIN` set, with no compile step and no
// theme script.
const isPlain = process.env.UMBER_PLAIN !== undefined

export default defineNuxtConfig({
  compatibilityDate: '2026-12-01',
  devtools: { enabled: false },
  telemetry: false,
  modules: ['@umber-style/nuxt'],
  umber: {
    setup: '~/umber.ts',
    themeScript: isPlain ? false : { names: ['light', 'dark'], defaultTheme: 'light' },
    compile: !isPlain,
  },
  app: { head: { htmlAttrs: { lang: 'en' } } },
  buildDir: isPlain ? '.nuxt-plain' : '.nuxt',
  nitro: { output: { dir: isPlain ? '.output-plain' : '.output' } },
  // The workspace packages export TypeScript source, which the build of the server has to compile.
  build: { transpile: [/@umber-style\//, /@umber-fixtures\//] },
  // Streaming, which Nuxt keeps behind a flag, is on, also by the rule of a route: the module turns it off.
  experimental: { ssrStreaming: true },
  routeRules: {
    '/streamed': { streaming: true },
    '/static': { prerender: true },
  },
})
