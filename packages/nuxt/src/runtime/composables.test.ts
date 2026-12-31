import { useThemeChoices } from './composables'

const state = new Map<string, unknown>()
vi.mock('nuxt/app', () => ({
  useRequestHeaders: () => ({ cookie: 'umber.umber-theme=dark' }),
  useState: (key: string, init: () => unknown) => {
    if (!state.has(key)) state.set(key, init())
    return { value: state.get(key) }
  },
}))

const side = globalThis as { isServerRender?: boolean }

beforeEach(() => state.clear())

it('reads the theme cookies of the request on a server', () => {
  side.isServerRender = true
  expect(useThemeChoices()).toEqual({ 'umber-theme': 'dark' })
})

it('gives the browser what the server read, and nothing when the server read nothing', () => {
  side.isServerRender = false
  expect(useThemeChoices()).toEqual({})
  state.set('umber:theme-choices', { 'umber-theme': 'dark' })
  expect(useThemeChoices()).toEqual({ 'umber-theme': 'dark' })
})
