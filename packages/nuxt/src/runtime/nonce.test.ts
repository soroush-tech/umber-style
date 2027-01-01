import { getEngine } from '@umber-style/vue'
import plugin from './nonce'

let requestNonce: string | undefined
const use = vi.fn()
vi.mock('nuxt/app', () => ({
  defineNuxtPlugin: (definition: object) => definition,
  injectHead: () => ({ use }),
  useRequestEvent: () => ({ context: { nonce: requestNonce } }),
}))

const side = globalThis as { isServerRender?: boolean }
const run = () => (plugin as unknown as { setup(nuxtApp: unknown): void }).setup({})

interface Tag {
  tag: string
  props: Record<string, string>
}

/** The tags after the hook that the plugin gave the head. */
function resolve(tags: Tag[]): Tag[] {
  const [[{ hooks }]] = use.mock.calls
  hooks['tags:resolve']({ tags })
  return tags
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.unstubAllGlobals()
})

it('gives the nonce of the request to the style elements of the engine that have none', () => {
  side.isServerRender = true
  requestNonce = 'abc'
  run()
  const { prefix } = getEngine().cache
  const tags = resolve([
    { tag: 'style', props: { 'data-style': prefix } },
    { tag: 'style', props: { 'data-style': prefix, nonce: 'own' } },
    { tag: 'style', props: {} },
    { tag: 'script', props: { 'data-style': prefix } },
  ])
  expect(tags.map(({ props }) => props.nonce)).toEqual(['abc', 'own', undefined, undefined])
})

it('takes the nonce from the style element of the server, in a browser', () => {
  side.isServerRender = false
  const querySelector = vi.fn(() => ({ nonce: 'sent' }))
  vi.stubGlobal('document', { querySelector })
  run()
  const { prefix } = getEngine().cache
  expect(querySelector).toHaveBeenCalledWith(`style[data-style="${prefix}"]`)
  expect(resolve([{ tag: 'style', props: { 'data-style': prefix } }])[0].props.nonce).toBe('sent')
})

it('changes nothing with no nonce', () => {
  side.isServerRender = true
  requestNonce = undefined
  run()
  side.isServerRender = false
  vi.stubGlobal('document', { querySelector: () => null })
  run()
  expect(use).not.toHaveBeenCalled()
})
