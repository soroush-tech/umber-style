import { getEngine } from '@umber-style/vue'
import plugin from './page.server'

let nonce: string | undefined
vi.mock('nuxt/app', () => ({
  defineNuxtPlugin: (definition: object) => definition,
  useRequestEvent: () => ({ context: { nonce } }),
}))

interface Rendered {
  ssrContext?: { teleports?: Record<string, string>; head: { push: ReturnType<typeof vi.fn> } }
  renderResult?: { html?: string }
}

/** Runs the plugin and gives its hook back. */
function setUp(): (rendered: Rendered) => void {
  let run: ((rendered: Rendered) => void) | undefined
  const { setup } = plugin as unknown as { setup(nuxtApp: unknown): void }
  setup({ hook: (_name: 'app:rendered', hook: (rendered: Rendered) => void) => (run = hook) })
  return run!
}

it('puts the styles of the markup and of the teleports in the head, after the CSS files', () => {
  nonce = 'abc'
  const { css: write, cache } = getEngine()
  const inApp = write({ color: 'red' })
  const teleported = write({ color: 'blue' })
  const elsewhere = write({ color: 'green' })
  const ssrContext = {
    teleports: { '#teleports': `<p class="${teleported}"></p>` },
    head: { push: vi.fn() },
  }

  setUp()({ ssrContext, renderResult: { html: `<p class="${inApp}"></p>` } })

  const [[{ style }]] = ssrContext.head.push.mock.calls
  expect(style).toEqual([
    {
      innerHTML: expect.stringContaining(`.${inApp}{color:red;}`),
      'data-style': cache.prefix,
      'data-options': cache.fingerprint,
      nonce: 'abc',
      tagPriority: 'low',
    },
  ])
  expect(style[0].innerHTML).toContain(`.${teleported}{color:blue;}`)
  expect(style[0].innerHTML).not.toContain(elsewhere)
})

it('reads the markup alone when there is no teleport', () => {
  const ssrContext = { head: { push: vi.fn() } }
  setUp()({ ssrContext, renderResult: { html: '<p></p>' } })
  expect(ssrContext.head.push).toHaveBeenCalledOnce()
})

it('writes nothing with no markup or no context', () => {
  const run = setUp()
  const ssrContext = { head: { push: vi.fn() } }
  run({ ssrContext })
  run({ ssrContext, renderResult: {} })
  run({ renderResult: { html: '' } })
  expect(ssrContext.head.push).not.toHaveBeenCalled()
})
