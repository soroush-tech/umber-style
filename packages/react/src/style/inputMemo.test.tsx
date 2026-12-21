import { render } from '@testing-library/react'
import { createCache } from '@umber-style/core'
import { createStyle } from './createStyle'

const theme = { palette: { primary: '#0000ff' }, isDense: false }
const dense = { ...theme, isDense: true }

afterEach(() => {
  document.head.innerHTML = ''
})

/** A component whose style is a function of one prop, in a style made with `options`; counts the calls of the function. */
function setup(options: { hasInputMemo?: boolean; inputMemo?: boolean } = {}) {
  const { hasInputMemo, inputMemo } = options
  const cache = createCache({ prefix: 'm', hasDevChecks: false })
  const { styled, ThemeProvider } = createStyle(theme, {
    prefix: 'm',
    cache,
    hasDevChecks: false,
    hasInputMemo,
  })
  const style = vi.fn(({ tone }: { tone?: number }) => ({ opacity: (tone ?? 0) / 4 }))
  const Box = styled('div', {
    name: 'Box',
    inputMemo,
    shouldForwardProp: (prop) => prop !== 'tone',
  })<{ tone?: number }>({ display: 'flex' }, style)
  return { Box, style, cache, ThemeProvider }
}

describe('the input memo, in a document', () => {
  it('is off by default: the function runs on every render', () => {
    const { Box, style } = setup()
    const { rerender } = render(<Box tone={1} />)
    const calls = style.mock.calls.length
    rerender(<Box tone={1} />)
    expect(style).toHaveBeenCalledTimes(calls + 1)
  })

  it('is off with hasInputMemo: false: the function runs on every render', () => {
    const { Box, style } = setup({ hasInputMemo: false })
    const { rerender } = render(<Box tone={1} />)
    rerender(<Box tone={1} />)
    // One call more for the plan of the theme (`getPlan`), the first time.
    expect(style).toHaveBeenCalledTimes(3)
  })

  it('does not call the function again for the same props, and keeps the class', () => {
    const { Box, style, cache } = setup({ hasInputMemo: true })
    const { container, rerender } = render(<Box tone={1} data-label="a" />)
    const first = container.firstElementChild?.className
    const calls = style.mock.calls.length
    rerender(<Box tone={1} data-label="b" />)
    expect(style).toHaveBeenCalledTimes(calls)
    expect(container.firstElementChild?.className).toBe(first)
    rerender(<Box tone={2} />)
    expect(style).toHaveBeenCalledTimes(calls + 1)
    expect(container.firstElementChild?.className).not.toBe(first)
    rerender(<Box tone={1} />)
    expect(style).toHaveBeenCalledTimes(calls + 1)
    expect(container.firstElementChild?.className).toBe(first)
    expect(cache.extract().css).toContain('opacity:0.25')
  })

  it('writes the same rules with the memo as without it', () => {
    const [off, on] = [false, true].map((hasInputMemo) => {
      const { Box, cache } = setup({ hasInputMemo })
      const { container, rerender, unmount } = render(<Box tone={1} />)
      const html = [container.innerHTML]
      for (const tone of [2, 1, 3, 2]) {
        rerender(<Box tone={tone} />)
        html.push(container.innerHTML)
      }
      unmount()
      return { html, css: cache.extract().css }
    })
    expect(on).toEqual(off)
  })

  it('is decided for a component by its own option', () => {
    const on = setup({ inputMemo: true })
    const first = render(<on.Box tone={1} />)
    const calls = on.style.mock.calls.length
    first.rerender(<on.Box tone={1} />)
    expect(on.style).toHaveBeenCalledTimes(calls)
    const off = setup({ hasInputMemo: true, inputMemo: false })
    const second = render(<off.Box tone={1} />)
    const before = off.style.mock.calls.length
    second.rerender(<off.Box tone={1} />)
    expect(off.style).toHaveBeenCalledTimes(before + 1)
  })

  it('calls the function again for another theme, and not again for the same theme', () => {
    const { Box, style, ThemeProvider } = setup({ hasInputMemo: true })
    const { rerender } = render(<Box tone={1} />)
    const light = style.mock.calls.length
    rerender(
      <ThemeProvider theme={dense}>
        <Box tone={1} />
      </ThemeProvider>
    )
    const calls = style.mock.calls.length
    expect(calls).toBeGreaterThan(light)
    rerender(
      <ThemeProvider theme={dense}>
        <Box tone={1} />
      </ThemeProvider>
    )
    expect(style).toHaveBeenCalledTimes(calls)
  })

  it('makes the class again when the cache has forgotten it', () => {
    const { Box, style, cache } = setup({ hasInputMemo: true })
    const { container, rerender } = render(<Box tone={1} />)
    const className = container.firstElementChild?.className ?? ''
    for (const name of className.split(' ')) (cache.registered as Map<string, unknown>).delete(name)
    const calls = style.mock.calls.length
    rerender(<Box tone={1} />)
    expect(style.mock.calls.length).toBeGreaterThan(calls)
    expect(container.firstElementChild?.className).toBe(className)
    expect(cache.extract().css).toContain('opacity:0.25')
  })
})
