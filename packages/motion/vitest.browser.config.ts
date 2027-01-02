import { playwright } from '@vitest/browser-playwright'
import { defineConfig } from 'vitest/config'
import type { BrowserCommand } from 'vitest/node'

// Whether the page asks for less motion, as the setting of the system does.
const emulateMotion: BrowserCommand<[value: 'reduce' | 'no-preference']> = async (
  { frame, page },
  value
) => {
  await page.emulateMedia({ reducedMotion: value })
  // Firefox gives the setting to the frame of the test a moment later.
  const tests = await frame()
  await tests.waitForFunction(
    (query) => matchMedia(query).matches,
    `(prefers-reduced-motion: ${value})`
  )
}

// Real-browser tier: only *.browser.test.* files, run headless in each engine: Chromium, Firefox and WebKit. It is a config of its own,
// so `pnpm test` and `pnpm test:coverage` stay jsdom-only and need no browser download.
export default defineConfig({
  test: {
    name: 'browser',
    globals: true,
    include: ['src/**/*.browser.test.{ts,tsx}'],
    // Vitest's default API port can land in a Windows excluded port range (listen EACCES).
    api: { port: 51325 },
    browser: {
      enabled: true,
      headless: true,
      provider: playwright(),
      instances: [{ browser: 'chromium' }, { browser: 'firefox' }, { browser: 'webkit' }],
      commands: { emulateMotion },
    },
  },
})
