import type { ThemeChoices } from '@umber-style/core'
import plugin from './choices'

const state = vi.hoisted(() => ({
  isAsked: false,
  app: null as null | { $umberChoices?: ThemeChoices },
  source: undefined as undefined | (() => ThemeChoices | undefined),
  cookie: 'umber.umber-theme=dark',
  payload: new Map<string, unknown>(),
}))
vi.mock('nuxt/app', () => ({
  defineNuxtPlugin: (definition: object) => definition,
  tryUseNuxtApp: () => state.app,
  useRequestHeaders: () => ({ cookie: state.cookie }),
  useState: (key: string, init: () => unknown) => {
    if (!state.payload.has(key)) state.payload.set(key, init())
    return { value: state.payload.get(key) }
  },
}))
vi.mock('@umber-style/core/internal', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@umber-style/core/internal')>()),
  hasChoiceReader: () => state.isAsked,
}))
vi.mock('@umber-style/server/internal', () => ({
  setChoiceSource: (read: () => ThemeChoices | undefined) => {
    state.source = read
  },
}))

const { setup, dependsOn } = plugin as unknown as {
  setup(app: object): void
  dependsOn: string[]
}
const side = globalThis as { isServerRender?: boolean }

beforeEach(() => {
  state.isAsked = true
  state.source = undefined
  state.app = null
  state.payload.clear()
})

it('reads nothing where no plugin of configure asks for the choices', () => {
  state.isAsked = false
  const app = {}
  setup(app)
  expect(app).toEqual({})
  expect(state.source).toBeUndefined()
  expect(state.payload.size).toBe(0)
})

it('runs after the set-up file, which gives configure its plugins', () => {
  expect(dependsOn).toEqual(['umber:setup'])
})

it('reads the theme cookies of the request on a server', () => {
  side.isServerRender = true
  const app = {}
  setup(app)
  expect(app).toEqual({ $umberChoices: { 'umber-theme': 'dark' } })
})

it('gives the browser what the server read, and nothing when the server read nothing', () => {
  side.isServerRender = false
  const prerendered = {}
  setup(prerendered)
  expect(prerendered).toEqual({ $umberChoices: {} })
  state.payload.set('umber:theme-choices', { 'umber-theme': 'light' })
  const app = {}
  setup(app)
  expect(app).toEqual({ $umberChoices: { 'umber-theme': 'light' } })
})

it('gives the choices of the app that asks', () => {
  side.isServerRender = true
  const first: { $umberChoices?: ThemeChoices } = {}
  setup(first)
  const second = { $umberChoices: { 'umber-theme': 'light' } }
  state.app = first
  expect(state.source?.()).toBe(first.$umberChoices)
  state.app = second
  expect(state.source?.()).toEqual({ 'umber-theme': 'light' })
  state.app = null
  expect(state.source?.()).toBeUndefined()
})
