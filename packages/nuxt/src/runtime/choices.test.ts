import type { ThemeChoices } from '@umber-style/core'
import plugin from './choices'

const state = vi.hoisted(() => ({
  isAsked: false,
  app: null as null | { $umberChoices?: ThemeChoices },
  source: undefined as undefined | (() => ThemeChoices | undefined),
}))
vi.mock('nuxt/app', () => ({
  defineNuxtPlugin: (definition: object) => definition,
  tryUseNuxtApp: () => state.app,
}))
vi.mock('@umber-style/core/internal', () => ({ hasChoiceReader: () => state.isAsked }))
vi.mock('@umber-style/server/internal', () => ({
  setChoiceSource: (read: () => ThemeChoices | undefined) => {
    state.source = read
  },
}))
vi.mock('./composables', () => ({ useThemeChoices: () => ({ 'umber-theme': 'dark' }) }))

const { setup } = plugin as unknown as { setup(app: object): void }

it('reads nothing where no plugin of configure asks for the choices', () => {
  const app = {}
  setup(app)
  expect(app).toEqual({})
  expect(state.source).toBeUndefined()
})

it('gives the choices of the app that asks', () => {
  state.isAsked = true
  const first = {}
  setup(first)
  const second = { $umberChoices: { 'umber-theme': 'light' } }
  state.app = first
  expect(state.source?.()).toEqual({ 'umber-theme': 'dark' })
  state.app = second
  expect(state.source?.()).toEqual({ 'umber-theme': 'light' })
  state.app = null
  expect(state.source?.()).toBeUndefined()
})
