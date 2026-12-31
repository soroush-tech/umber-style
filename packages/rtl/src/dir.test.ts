import {
  markValue,
  type LivePercent,
  type LiveValue,
  type SharedStyleValue,
  type StyleObject,
} from '@umber-style/core'
import { createLiveValue } from '@umber-style/core/internal'
import { expectTypeOf } from 'vitest'
import { createConfiguredEngine } from '@umber-style/core/internal'
import { dir } from './dir'
import { rtl } from './index'

/** The CSS an engine of the default style writes for `style`, with `plugins`, and the class of it as `c`. */
function write(style: StyleObject, plugins: readonly ReturnType<typeof rtl>[]): string {
  const engine = createConfiguredEngine({
    prefix: 'r',
    plugins,
    hasLayers: false,
    hasDevChecks: false,
  })
  const className = engine.css(style)
  return engine.cache.extract().css.replaceAll(className, 'c')
}

describe('dir', () => {
  it('marks the value of each direction, with no default', () => {
    expect(dir({ ltr: 2, rtl: 4 })).toMatchObject(markValue('dir', { ltr: 2, rtl: 4 }))
    expect(dir({ rtl: 'auto' })).toMatchObject(markValue('dir', { rtl: 'auto' }))
    expect(dir({ ltr: 'left', rtl: undefined })).toMatchObject(markValue('dir', { ltr: 'left' }))
    expect(dir({ ltr: 2 })).not.toHaveProperty('default')
  })

  it('is typed as the values it is given', () => {
    const margin: number = dir({ ltr: 2, rtl: 4 })
    const align: 'left' | 'right' = dir<'left' | 'right'>({ ltr: 'left', rtl: 'right' })
    expect([typeof margin, typeof align]).toEqual(['object', 'object'])
  })

  it('is typed as either side when a side is live', () => {
    const live = { get: () => 1 } as SharedStyleValue<number>
    const text = { get: () => '1%' } as LiveValue<LivePercent>
    const either = live as number | SharedStyleValue<number>
    function check() {
      const one = dir({ ltr: live, rtl: 0 })
      const right = dir({ rtl: live })
      const left = dir({ ltr: live })
      const mixed = dir({ ltr: text, rtl: 'auto' })
      const both = dir({ ltr: either, rtl: either })
      expectTypeOf(one).toEqualTypeOf<SharedStyleValue<number> | 0>()
      expectTypeOf(right).toEqualTypeOf<SharedStyleValue<number>>()
      expectTypeOf(left).toEqualTypeOf<SharedStyleValue<number>>()
      expectTypeOf(mixed).toEqualTypeOf<LiveValue<LivePercent> | 'auto'>()
      expectTypeOf(both).toEqualTypeOf<typeof either>()
      // @ts-expect-error an object with no get() is no value
      dir({ ltr: {}, rtl: 0 })
      // @ts-expect-error a boolean is no value, beside a live one too
      dir({ ltr: live, rtl: false })
      // @ts-expect-error there is no third side
      dir({ ltr: live, start: 1 })
      // @ts-expect-error a result with a live side is not a number
      const margin: number = dir({ ltr: live, rtl: 0 })
      return margin
    }
    expectTypeOf(check).toBeFunction()
  })

  it.each([
    ['no plugin', []],
    ['rtl()', [rtl()]],
  ])('writes a live value as its reference, with no unit, with %s', (_name, plugins) => {
    const live = createLiveValue('--r-value-a', 10, 'px')
    expect(write({ marginTop: dir({ ltr: live, rtl: 4 }) }, plugins)).toBe(
      '.c:where(:dir(ltr)){margin-top:var(--r-value-a, 10px);}.c:where(:dir(rtl)){margin-top:4px;}@supports not selector(:dir(ltr)){.c{margin-top:var(--r-value-a, 10px);}}'
    )
  })

  it('writes each side under its :dir() with no plugin, with the fallback of the plugin', () => {
    const both = { transform: dir({ ltr: 'translateX(4px)', rtl: 'translateX(-4px)' }) }
    expect(write({ ...both, color: 'red' }, [])).toBe(
      '.c{color:red;}.c:where(:dir(ltr)){transform:translateX(4px);}.c:where(:dir(rtl)){transform:translateX(-4px);}@supports not selector(:dir(ltr)){.c{transform:translateX(4px);}}'
    )
  })

  it('writes only the side that is given with no plugin', () => {
    expect(write({ marginTop: dir({ rtl: 4 }) }, [])).toBe('.c:where(:dir(rtl)){margin-top:4px;}')
    expect(write({ marginTop: dir({ ltr: 2 }) }, [])).toBe(
      '.c:where(:dir(ltr)){margin-top:2px;}@supports not selector(:dir(ltr)){.c{margin-top:2px;}}'
    )
  })

  it('writes one plain declaration with no plugin when both sides are equal', () => {
    expect(write({ marginTop: dir({ ltr: 2, rtl: 2 }), color: 'red' }, [])).toBe(
      '.c{margin-top:2px;color:red;}'
    )
  })

  it('writes in a nested selector with no plugin, and never flips what it gives', () => {
    expect(write({ '&:hover': { marginLeft: dir({ ltr: 2, rtl: 4 }) } }, [])).toBe(
      '.c:hover:where(:dir(ltr)){margin-left:2px;}.c:hover:where(:dir(rtl)){margin-left:4px;}@supports not selector(:dir(ltr)){.c:hover{margin-left:2px;}}'
    )
  })

  it('is not reported with console.error in development, with the plugin or without it', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const engine = (plugins: readonly ReturnType<typeof rtl>[]) =>
      createConfiguredEngine({ prefix: 'r', plugins, hasLayers: false, hasDevChecks: true })
    engine([]).css({ transform: dir({ ltr: 'none' }), color: 'red' })
    engine([rtl()]).css({ transform: dir({ ltr: 'none' }), color: 'red' })
    expect(error).not.toHaveBeenCalled()
    error.mockRestore()
  })

  it('is written as before with rtl(): each side under its condition', () => {
    expect(write({ marginTop: dir({ ltr: 2, rtl: 4 }) }, [rtl()])).toBe(
      '.c:where(:dir(ltr)){margin-top:2px;}.c:where(:dir(rtl)){margin-top:4px;}@supports not selector(:dir(ltr)){.c{margin-top:2px;}}'
    )
    expect(write({ marginTop: dir({ rtl: 4 }) }, [rtl()])).toBe(
      '.c:where(:dir(rtl)){margin-top:4px;}'
    )
  })
})
