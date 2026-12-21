import { createApp, h, nextTick, ref } from 'vue'
import { createCache } from '@umber-style/core'
import { createStyle } from './createStyle'

const theme = { palette: { primary: '#0000ff' } }

/** A component of one function style, in a style made with `options`, mounted with a `tone` that a test changes. */
function setup(options: { hasInputMemo?: boolean; inputMemo?: boolean } = {}) {
  const { hasInputMemo, inputMemo } = options
  const cache = createCache({ prefix: 'v', hasDevChecks: false })
  const { styled } = createStyle(theme, { prefix: 'v', cache, hasDevChecks: false, hasInputMemo })
  const style = vi.fn(({ tone }: { tone?: number }) => ({ opacity: (tone ?? 0) / 4 }))
  const Box = styled('div', { name: 'Box', inputMemo })({ display: 'flex' }, style)
  const tone = ref(1)
  const label = ref('a')
  const element = document.createElement('div')
  createApp(() => h(Box, { tone: tone.value, 'data-label': label.value })).mount(element)
  const className = () => element.firstElementChild?.className
  return { style, tone, label, className, cache }
}

describe('the input memo of a styled component in Vue', () => {
  it('is off by default: the function runs on every render', async () => {
    const { style, label } = setup()
    const calls = style.mock.calls.length
    label.value = 'b'
    await nextTick()
    expect(style).toHaveBeenCalledTimes(calls + 1)
  })

  it('is off with hasInputMemo: false: the function runs on every render', async () => {
    const { style, label } = setup({ hasInputMemo: false })
    const calls = style.mock.calls.length
    label.value = 'b'
    await nextTick()
    expect(style).toHaveBeenCalledTimes(calls + 1)
  })

  it('does not call the function again for the same input, and keeps the class', async () => {
    const { style, tone, label, className, cache } = setup({ hasInputMemo: true })
    const first = className()
    const calls = style.mock.calls.length
    label.value = 'b'
    await nextTick()
    expect(style).toHaveBeenCalledTimes(calls)
    expect(className()).toBe(first)
    tone.value = 2
    await nextTick()
    expect(style).toHaveBeenCalledTimes(calls + 1)
    expect(className()).not.toBe(first)
    tone.value = 1
    await nextTick()
    expect(style).toHaveBeenCalledTimes(calls + 1)
    expect(className()).toBe(first)
    expect(cache.extract().css).toContain('opacity:0.25')
  })

  it('is decided for a component by its own option', async () => {
    const on = setup({ hasInputMemo: false, inputMemo: true })
    const calls = on.style.mock.calls.length
    on.label.value = 'b'
    await nextTick()
    expect(on.style).toHaveBeenCalledTimes(calls)
    const off = setup({ hasInputMemo: true, inputMemo: false })
    const before = off.style.mock.calls.length
    off.label.value = 'b'
    await nextTick()
    expect(off.style).toHaveBeenCalledTimes(before + 1)
  })

  it('makes the class again when the cache has forgotten it', async () => {
    const { style, label, className, cache } = setup({ hasInputMemo: true })
    const first = className() ?? ''
    for (const name of first.split(' ')) (cache.registered as Map<string, unknown>).delete(name)
    const calls = style.mock.calls.length
    label.value = 'b'
    await nextTick()
    expect(style.mock.calls.length).toBeGreaterThan(calls)
    expect(className()).toBe(first)
  })
})
