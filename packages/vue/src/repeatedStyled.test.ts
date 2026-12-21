import { createApp, h, nextTick, ref } from 'vue'
import { createCache } from '@umber-style/core'
import { createStyle } from './createStyle'

const theme = { palette: { primary: '#0000ff' } }

function setup(hasDevChecks: boolean) {
  const cache = createCache({ prefix: 'rp', hasDevChecks })
  return createStyle(theme, { prefix: 'rp', cache, hasDevChecks })
}

afterEach(() => {
  vi.restoreAllMocks()
})

/** Mounts a component whose render makes its own styled component, and renders it `renders` times. */
async function mountInRender(hasDevChecks: boolean, name: string, renders: number) {
  const { styled } = setup(hasDevChecks)
  const count = ref(0)
  createApp(() => {
    const Box = styled('div', { name })(({ tone }: { tone?: number }) => ({ opacity: tone ?? 1 }))
    return h(Box, { tone: count.value })
  }).mount(document.createElement('div'))
  for (let render = 1; render < renders; render++) {
    count.value = render
    await nextTick()
  }
}

describe('a styled component made inside a render, in Vue', () => {
  it('is warned about once in development', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    await mountInRender(true, 'InRender', 6)
    const repeated = warn.mock.calls.filter(([message]) =>
      String(message).includes('in-render-root')
    )
    expect(repeated).toHaveLength(1)
  })

  it('is not warned about without the development checks', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    await mountInRender(false, 'InProduction', 6)
    expect(warn).not.toHaveBeenCalled()
  })
})
