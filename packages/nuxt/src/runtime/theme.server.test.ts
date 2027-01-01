import { themeScript } from '@umber-style/core'
import { configure } from '@umber-style/vue'
import plugin from './theme.server'

const useHead = vi.fn()
vi.mock('nuxt/app', () => ({
  defineNuxtPlugin: (definition: object) => definition,
  useHead: (input: unknown) => useHead(input),
  useRequestEvent: () => ({ context: { nonce: 'abc' } }),
}))

it('writes the script of the theme and the attribute of the choice, and not for an island', () => {
  configure({
    plugins: [
      {
        name: 'test-choices',
        declaration: () => undefined,
        readThemeChoices: () => ({ 'umber-theme': 'dark' }),
      },
    ],
  })
  const { setup, env, dependsOn } = plugin as unknown as {
    setup(): void
    env: object
    dependsOn: string[]
  }
  setup()

  const options = { names: ['light', 'dark'], defaultTheme: 'light' }
  expect(useHead).toHaveBeenCalledWith({
    htmlAttrs: { 'data-theme': 'dark', 'data-umber-choices': 'umber-theme=dark' },
    script: [{ innerHTML: themeScript(options), nonce: 'abc', tagPriority: 'critical' }],
  })
  // The script corrects what the server wrote, as a plugin gives choices.
  expect(themeScript(options)).toContain('removeAttribute')
  expect(env).toEqual({ islands: false })
  // The choices are there before the head is written.
  expect(dependsOn).toEqual(['umber:choices'])
})
