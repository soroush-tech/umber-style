// readme:config start
// nuxt.config.ts
import { defineNuxtConfig } from 'nuxt/config'

export default defineNuxtConfig({
  modules: ['@umber-style/nuxt'],
  umber: {
    setup: '~/umber.ts',
    themeScript: { names: ['light', 'dark'], defaultTheme: 'light' },
    compile: true,
  },
})
// readme:config end

// The part of the test itself: the module takes the options of the example.
import { fileURLToPath } from 'node:url'
import config from './nuxt.vue.test'
import { umberModule } from '../src/index'
import { createNuxt, type Definition, kit } from '../src/vitest.kit'

vi.mock('@nuxt/kit', async () => (await import('../src/vitest.kit')).kit)

it('takes the options of the config', async () => {
  kit.resolvePath.mockResolvedValue(
    fileURLToPath(new URL('../src/vitest.setup.ts', import.meta.url))
  )
  kit.useLogger.mockReturnValue({ info: vi.fn() })
  const { setup } = umberModule as unknown as Definition
  await setup(config.umber!, createNuxt())

  expect(config.modules).toEqual(['@umber-style/nuxt'])
  expect(kit.addVitePlugin).toHaveBeenCalledTimes(2)
  expect(kit.addTemplate).toHaveBeenCalledOnce()
})
