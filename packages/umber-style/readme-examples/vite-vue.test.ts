// @vitest-environment node
// readme:config start
// vite.config.ts
import { umber } from '@umber-style/vite-vue'
import vue from '@vitejs/plugin-vue'

export default {
  plugins: [vue(), umber()],
}
// readme:config end

// readme:setup start
// src/setup.ts, the first import of src/main.ts
import { configure } from '@umber-style/vue'
import { compiled } from '@umber-style/vite-vue/runtime'

// With `serverTheme` for an app that has a theme.
configure({ prefix: 'app', plugins: [compiled()] })
// readme:setup end

import { getEngine } from '@umber-style/vue'

// Read before the tests, which each start with no configuration.
const { cache } = getEngine()

it('gives a plugin that runs in a build only', () => {
  expect(umber()).toMatchObject({
    name: 'umber-style:vue',
    apply: 'build',
  })
})

it('configures the default style with the plugin of the run time', () => {
  expect(cache.fingerprint).toContain(';g=compiled')
  expect(cache.prefix).toBe('app')
})
