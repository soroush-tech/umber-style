// @vitest-environment node
// readme:config start
// vite.config.ts
import { umber } from '@umber-style/vite-react'

export default {
  plugins: [umber({ setup: 'src/setup.ts' })],
}
// readme:config end

// readme:setup start
// src/setup.ts, the first import of src/main.tsx
import { configure } from '@umber-style/react'
import { compiled } from '@umber-style/vite-react/runtime'

// With `serverTheme` for an app that has a theme.
configure({ prefix: 'app', plugins: [compiled()] })
// readme:setup end

import { getEngine } from '@umber-style/react'

// Read before the tests, which each start with no configuration.
const { cache } = getEngine()

it('gives a plugin that runs in a build only', () => {
  expect(umber({ setup: 'src/setup.ts' })).toMatchObject({
    name: 'umber-style:react',
    apply: 'build',
  })
})

it('configures the default style with the plugin of the run time', () => {
  expect(cache.fingerprint).toContain(';g=compiled')
  expect(cache.prefix).toBe('app')
})
