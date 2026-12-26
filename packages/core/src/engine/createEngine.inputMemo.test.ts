import { createCache, createMemorySheet } from '../cache'
import { createEngine } from './createEngine'
import type { StyleInput } from '../types'
import type { Styler } from './engineTypes'

const theme = { palette: { primary: '#0000ff', text: '#111111' }, isDense: false }
const dense = { ...theme, isDense: true }

function setup(
  options: { hasInputMemo?: boolean; hasDevChecks?: boolean; hasBaseClass?: boolean } = {}
) {
  const { hasInputMemo, hasDevChecks = false, hasBaseClass } = options
  const sheet = createMemorySheet()
  const cache = createCache({ hasPruning: false, prefix: 'im', sheet, hasDevChecks })
  const engine = createEngine(theme, {
    prefix: 'im',
    cache,
    hasInputMemo,
    hasDevChecks,
    hasBaseClass,
  })
  return { engine, cache, sheet }
}

const asStyles = (...styles: unknown[]) => styles as StyleInput[]

/**
 * The first call for a theme view runs a function once more, to see whether it reads a prop (the plan of
 * the view): a test counts what comes after it.
 */
function warmUp(styler: Styler, style: { mockClear(): void }, props: Record<string, unknown>) {
  styler.getClassName(props)
  style.mockClear()
}

/** How many times a function style is called by two renders with the same props, after the first call that plans it. */
function callsFor({ engine }: { engine: ReturnType<typeof setup>['engine'] }) {
  const style = vi.fn(({ tone }: { tone?: string }) => ({ color: tone }))
  const styler = engine.createStyler({}, asStyles(style))
  warmUp(styler, style, { tone: 'zero' })
  styler.getClassName({ tone: 'a' })
  styler.getClassName({ tone: 'a' })
  return style.mock.calls.length
}

describe('the input memo of a styler', () => {
  it('is off by default, and on with hasInputMemo: true: the function then is not called again', () => {
    expect(callsFor(setup())).toBe(2)
    expect(callsFor(setup({ hasInputMemo: true }))).toBe(1)
  })

  it('runs the function on every render, with hasInputMemo off', () => {
    const { engine } = setup({ hasInputMemo: false })
    const style = vi.fn(({ tone }: { tone?: string }) => ({ color: tone }))
    const styler = engine.createStyler({}, asStyles(style))
    warmUp(styler, style, { tone: 'zero' })
    const first = styler.getClassName({ tone: 'red' })
    expect(styler.getClassName({ tone: 'red' })).toBe(first)
    expect(style).toHaveBeenCalledTimes(2)
  })

  it('does not call the function again for the same input, and gives the same class', () => {
    const { engine } = setup({ hasInputMemo: true })
    const style = vi.fn(({ tone }: { tone?: string }) => ({ color: tone }))
    const styler = engine.createStyler({}, asStyles({ display: 'flex' }, style))
    warmUp(styler, style, { tone: 'zero' })
    const first = styler.getClassName({ tone: 'red', other: 1 })
    expect(styler.getClassName({ tone: 'red', other: 2 })).toBe(first)
    expect(style).toHaveBeenCalledTimes(1)
    expect(styler.getClassName({ tone: 'blue' })).not.toBe(first)
    expect(style).toHaveBeenCalledTimes(2)
    expect(styler.getClassName({ tone: 'red' })).toBe(first)
    expect(style).toHaveBeenCalledTimes(2)
  })

  it('gives the classes of the render that has no memo', () => {
    const memoed = setup({ hasInputMemo: true })
    const plain = setup()
    const style = ({ tone }: { tone?: string }) => ({ color: tone, '&:hover': { color: 'red' } })
    const own = memoed.engine.createStyler({}, asStyles({ display: 'flex' }, style))
    const other = plain.engine.createStyler({}, asStyles({ display: 'flex' }, style))
    for (const tone of ['a', 'b', 'a', 'c', 'b']) {
      expect(own.getClassName({ tone })).toBe(other.getClassName({ tone }))
    }
    expect(memoed.sheet.rules).toEqual(plain.sheet.rules)
  })

  it('works without the base class, where the whole list is the props part', () => {
    const { engine } = setup({ hasInputMemo: true, hasBaseClass: false })
    const style = vi.fn(({ tone }: { tone?: string }) => ({ color: tone }))
    const styler = engine.createStyler({}, asStyles({ display: 'flex' }, style))
    warmUp(styler, style, { tone: 'zero' })
    const first = styler.getClassName({ tone: 'red' })
    expect(styler.getClassName({ tone: 'red' })).toBe(first)
    expect(style).toHaveBeenCalledTimes(1)
  })

  it('is decided by the option of the component over the option of the engine', () => {
    const on = setup({ hasInputMemo: false })
    const off = setup({ hasInputMemo: true })
    const style = vi.fn(({ tone }: { tone?: string }) => ({ color: tone }))
    const withOn = on.engine.createStyler({ inputMemo: true }, asStyles(style))
    warmUp(withOn, style, { tone: 'zero' })
    withOn.getClassName({ tone: 'a' })
    withOn.getClassName({ tone: 'a' })
    expect(style).toHaveBeenCalledTimes(1)
    const withOff = off.engine.createStyler({ inputMemo: false }, asStyles(style))
    warmUp(withOff, style, { tone: 'zero' })
    withOff.getClassName({ tone: 'a' })
    withOff.getClassName({ tone: 'a' })
    expect(style).toHaveBeenCalledTimes(2)
  })

  it('is per component', () => {
    const { engine } = setup({ hasInputMemo: true })
    const style = vi.fn(({ tone }: { tone?: string }) => ({ color: tone }))
    const first = engine.createStyler({}, asStyles(style))
    const second = engine.createStyler({}, asStyles(style))
    warmUp(first, style, { tone: 'zero' })
    warmUp(second, style, { tone: 'zero' })
    first.getClassName({ tone: 'a' })
    second.getClassName({ tone: 'a' })
    expect(style).toHaveBeenCalledTimes(2)
  })

  it('tells themes apart: a switch and back reuses what it kept', () => {
    const { engine } = setup({ hasInputMemo: true })
    const style = vi.fn(({ theme: view }: { theme: { isDense: boolean } }) => ({
      padding: view.isDense ? 2 : 8,
    }))
    const light = engine.createThemeView(theme)
    const night = engine.createThemeView(dense)
    const styler = engine.createStyler({}, asStyles(style))
    styler.getClassName({}, undefined, light)
    styler.getClassName({}, undefined, night)
    styler.getClassName({}, undefined, light)
    styler.getClassName({}, undefined, night)
    expect(style).toHaveBeenCalledTimes(2)
  })

  it('reads the base theme when no theme is given', () => {
    const { engine } = setup({ hasInputMemo: true })
    const style = vi.fn(({ theme: view }: { theme: { palette: { primary: string } } }) => ({
      color: view.palette.primary,
    }))
    const styler = engine.createStyler({}, asStyles(style))
    const first = styler.getClassName({})
    expect(styler.getClassName({})).toBe(first)
    expect(style).toHaveBeenCalledTimes(1)
  })

  it('runs again for a function that reads the props as a whole, and for an object or function prop', () => {
    const { engine } = setup({ hasInputMemo: true })
    const spread = vi.fn((props: Record<string, unknown>) => ({ color: String({ ...props }.tone) }))
    const styler = engine.createStyler({}, asStyles(spread))
    warmUp(styler, spread, { tone: 'zero' })
    styler.getClassName({ tone: 'a' })
    styler.getClassName({ tone: 'a' })
    expect(spread).toHaveBeenCalledTimes(2)
    const object = vi.fn(({ sx }: { sx?: { color: string } }) => ({ color: sx?.color }))
    const other = engine.createStyler({}, asStyles(object))
    warmUp(other, object, { sx: 'zero' })
    const sx = { color: 'red' }
    other.getClassName({ sx })
    other.getClassName({ sx })
    expect(object).toHaveBeenCalledTimes(2)
  })

  it('makes the class again when the cache has forgotten it', () => {
    const { engine, cache } = setup({ hasInputMemo: true })
    const style = vi.fn(({ tone }: { tone?: string }) => ({ color: tone }))
    const styler = engine.createStyler({}, asStyles(style))
    warmUp(styler, style, { tone: 'zero' })
    const first = styler.getClassName({ tone: 'red' })
    ;(cache.registered as Map<string, unknown>).delete(first)
    expect(styler.getClassName({ tone: 'red' })).toBe(first)
    expect(style).toHaveBeenCalledTimes(2)
    expect(cache.registered.has(first)).toBe(true)
    expect(styler.getClassName({ tone: 'red' })).toBe(first)
    expect(style).toHaveBeenCalledTimes(2)
  })

  it('keeps a function that gives nothing as a class that is empty', () => {
    const { engine } = setup({ hasInputMemo: true })
    const style = vi.fn(({ tone }: { tone?: string }) => (tone ? { color: tone } : null))
    const styler = engine.createStyler({}, asStyles(style))
    warmUp(styler, style, { tone: 'zero' })
    expect(styler.getClassName({})).toBe('')
    expect(styler.getClassName({})).toBe('')
    expect(style).toHaveBeenCalledTimes(1)
  })

  it('keeps the extra styles of a render outside the memo', () => {
    const { engine } = setup({ hasInputMemo: true })
    const style = vi.fn(({ tone }: { tone?: string }) => ({ color: tone }))
    const styler = engine.createStyler({}, asStyles(style))
    warmUp(styler, style, { tone: 'zero' })
    const [own] = styler.getClassName({ tone: 'a' }).split(' ')
    const withExtra = styler.getClassName({ tone: 'a' }, [{ margin: 1 }])
    expect(withExtra.startsWith(own)).toBe(true)
    expect(withExtra).not.toBe(own)
    expect(style).toHaveBeenCalledTimes(1)
  })

  it('is carried to the engine of another cache', () => {
    const { engine } = setup({ hasInputMemo: true })
    const other = createCache({ hasPruning: false, prefix: 'im', sheet: createMemorySheet() })
    const style = vi.fn(({ tone }: { tone?: string }) => ({ color: tone }))
    const styler = engine.withCache(other).createStyler({}, asStyles(style))
    warmUp(styler, style, { tone: 'zero' })
    styler.getClassName({ tone: 'a' })
    styler.getClassName({ tone: 'a' })
    expect(style).toHaveBeenCalledTimes(1)
  })

  describe('with the development checks', () => {
    it('runs the function on every render, says nothing while it is pure, and gives the same class', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const { engine } = setup({ hasInputMemo: true, hasDevChecks: true })
      const style = vi.fn(({ tone }: { tone?: string }) => ({ color: tone }))
      const styler = engine.createStyler({ name: 'Pure' }, asStyles(style))
      warmUp(styler, style, { tone: 'zero' })
      const first = styler.getClassName({ tone: 'red' })
      expect(styler.getClassName({ tone: 'red' })).toBe(first)
      expect(style).toHaveBeenCalledTimes(2)
      expect(warn).not.toHaveBeenCalled()
      warn.mockRestore()
    })

    it('warns once, naming the component, when the function read something else', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const { engine } = setup({ hasInputMemo: true, hasDevChecks: true })
      let outside = 'red'
      const style = vi.fn(({ tone }: { tone?: string }) => ({ color: `${tone}-${outside}` }))
      const styler = engine.createStyler({ name: 'Impure' }, asStyles(style))
      styler.getClassName({ tone: 'a' })
      outside = 'blue'
      styler.getClassName({ tone: 'a' })
      outside = 'green'
      styler.getClassName({ tone: 'a' })
      expect(warn).toHaveBeenCalledTimes(1)
      expect(String(warn.mock.calls[0][0])).toContain(
        'A style function of "impure-root" read something besides its props and the theme (props it read: tone): '
      )
      warn.mockRestore()
    })

    it('warns once for each component, with the props it read, also without a name', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const { engine } = setup({ hasInputMemo: true, hasDevChecks: true })
      let outside = 'red'
      const style = ({ tone, size }: { tone?: string; size?: number }) => ({
        color: `${tone}-${outside}`,
        order: size,
      })
      const stylers = [
        engine.createStyler({ label: 'Chip' }, asStyles(style)),
        engine.createStyler({}, asStyles(style)),
      ]
      for (const next of ['blue', 'green', 'black']) {
        for (const styler of stylers) styler.getClassName({ tone: 'a', size: 1 })
        for (const styler of stylers) styler.getClassName({ tone: 'b', size: 2 })
        outside = next
      }
      expect(warn.mock.calls.map(([message]) => String(message).split(': with')[0])).toEqual([
        '[im] A style function of "Chip" read something besides its props and the theme (props it read: tone, size)',
        '[im] A style function read something besides its props and the theme (props it read: tone, size)',
      ])
      warn.mockRestore()
    })
  })
})
