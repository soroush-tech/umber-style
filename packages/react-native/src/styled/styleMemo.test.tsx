import { render } from '@testing-library/react'
import { createElement } from 'react'
import { createStyle } from '../style'
import { createStyleMemo, type FunctionRun } from './styleMemo'

const theme = { palette: { primary: '#1b5fd1' } }
const other = { palette: { primary: '#ff0000' } }

type Props = Record<string, unknown>

/** A stand-in for a native component: it records the props it gets. */
function createStandIn() {
  const calls: Props[] = []
  const View = (props: Props) => {
    calls.push(props)
    return createElement('view')
  }
  return { View, calls }
}

const originalEnv = process.env.NODE_ENV

/** A component and its style function, made as a program in production would: the checks are off. */
function setup(options: Parameters<typeof createStyle>[1] = {}, styledOptions: object = {}) {
  process.env.NODE_ENV = 'production'
  const { View, calls } = createStandIn()
  const { styled, ThemeProvider } = createStyle(theme, options)
  const style = vi.fn(({ tone }: { tone?: string }) => ({ opacity: tone === 'warm' ? 0.5 : 1 }))
  const Box = styled(View, styledOptions)<{ tone?: string; label?: string }>(style)
  return { Box, style, calls, ThemeProvider }
}

afterEach(() => {
  process.env.NODE_ENV = originalEnv
  vi.restoreAllMocks()
})

describe('the input memo of a styled component', () => {
  it('is on by default', () => {
    const { Box, style } = setup()
    const { rerender } = render(<Box tone="warm" />)
    rerender(<Box tone="warm" />)
    expect(style).toHaveBeenCalledTimes(1)
  })

  it('is off with hasInputMemo: false: the function runs on every render', () => {
    const { Box, style } = setup({ hasInputMemo: false })
    const { rerender } = render(<Box tone="warm" />)
    rerender(<Box tone="warm" />)
    expect(style).toHaveBeenCalledTimes(2)
  })

  it('does not call the function again for the same props, and renders the same style', () => {
    const { Box, style, calls } = setup({ hasInputMemo: true })
    const { rerender } = render(<Box tone="warm" label="a" />)
    rerender(<Box tone="warm" label="b" />)
    expect(style).toHaveBeenCalledTimes(1)
    expect(calls[1].style).toEqual(calls[0].style)
    expect(calls[1].label).toBe('b')
    rerender(<Box tone="cold" />)
    expect(style).toHaveBeenCalledTimes(2)
    expect(calls[2].style).not.toEqual(calls[0].style)
    rerender(<Box tone="warm" />)
    expect(style).toHaveBeenCalledTimes(2)
    expect(calls[3].style).toEqual(calls[0].style)
  })

  it('calls the function again for a new theme', () => {
    const { Box, style, ThemeProvider } = setup({ hasInputMemo: true })
    const { rerender } = render(<Box tone="warm" />)
    rerender(
      <ThemeProvider theme={other}>
        <Box tone="warm" />
      </ThemeProvider>
    )
    expect(style).toHaveBeenCalledTimes(2)
  })

  it('is turned on and off for one component by its own option', () => {
    const on = setup({ hasInputMemo: false }, { inputMemo: true })
    const first = render(<on.Box tone="warm" />)
    first.rerender(<on.Box tone="warm" />)
    expect(on.style).toHaveBeenCalledTimes(1)
    const off = setup({ hasInputMemo: true }, { inputMemo: false })
    const second = render(<off.Box tone="warm" />)
    second.rerender(<off.Box tone="warm" />)
    expect(off.style).toHaveBeenCalledTimes(2)
  })

  it('runs the function every render in development, and warns once when it read something else', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { View } = createStandIn()
    const { styled } = createStyle(theme, { hasInputMemo: true })
    let outside = 1
    const Box = styled(View, { name: 'Impure' })<{ tone?: string }>(() => ({ opacity: outside }))
    const { rerender } = render(<Box tone="a" />)
    outside = 0.5
    rerender(<Box tone="a" />)
    outside = 0.25
    rerender(<Box tone="a" />)
    expect(warn).toHaveBeenCalledTimes(1)
    expect(String(warn.mock.calls[0][0])).toContain('Impure: a function style read something')
  })

  it('says nothing in development while the function is pure', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { View } = createStandIn()
    const { styled } = createStyle(theme, { hasInputMemo: true })
    const style = vi.fn(({ tone }: { tone?: string }) => ({ opacity: tone ? 0.5 : 1 }))
    const Box = styled(View)<{ tone?: string }>(style)
    const { rerender } = render(<Box tone="a" />)
    rerender(<Box tone="a" />)
    expect(style).toHaveBeenCalledTimes(2)
    expect(warn).not.toHaveBeenCalled()
  })
})

describe('createStyleMemo', () => {
  it('makes no memo when it is off', () => {
    expect(createStyleMemo('Box', false, false)).toBeUndefined()
  })

  it('treats runs it cannot write as text as the same', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const memo = createStyleMemo('Big', true, true)!
    const run = (): FunctionRun => ({
      results: [{ margin: 10n } as never],
      found: undefined,
      isMoving: false,
    })
    memo.record({}, theme, run)
    memo.record({}, theme, run)
    expect(warn).not.toHaveBeenCalled()
  })
})

describe('a component made again and again', () => {
  it('is warned about once in development, and never in production', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { View } = createStandIn()
    const { styled } = createStyle(theme)
    const make = () =>
      styled(View, { name: 'Inline' })(({ tone }: { tone?: string }) => ({
        opacity: tone ? 1 : 0.5,
      }))
    for (let render = 0; render < 6; render++) make()
    expect(warn).toHaveBeenCalledTimes(1)
    expect(String(warn.mock.calls[0][0])).toContain('A styled component "Inline"')
    process.env.NODE_ENV = 'production'
    for (let render = 0; render < 6; render++) styled(View, { name: 'Other' })({ opacity: 1 })
    expect(warn).toHaveBeenCalledTimes(1)
  })
})
