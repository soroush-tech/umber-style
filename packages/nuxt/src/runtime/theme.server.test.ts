import { themeScript } from '@umber-style/core'
import plugin from './theme.server'

const useHead = vi.fn()
vi.mock('nuxt/app', () => ({
  defineNuxtPlugin: (definition: object) => definition,
  useHead: (input: unknown) => useHead(input),
  useRequestEvent: () => ({ context: { nonce: 'abc' } }),
}))
vi.mock('./composables', () => ({ useThemeChoices: () => ({ 'umber-theme': 'dark' }) }))

it('writes the script of the theme and the attribute of the choice, and not for an island', () => {
  const { setup, env } = plugin as unknown as { setup(): void; env: object }
  setup()

  const options = {
    names: ['light', 'dark'],
    defaultTheme: 'light',
    choices: { 'umber-theme': 'dark' },
  }
  expect(useHead).toHaveBeenCalledWith({
    htmlAttrs: { 'data-theme': 'dark' },
    script: [{ innerHTML: themeScript(options), nonce: 'abc', tagPriority: 'critical' }],
  })
  expect(env).toEqual({ islands: false })
})
