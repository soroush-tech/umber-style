import {
  type LivePercent,
  type LiveValue,
  type SharedStyleValue,
  type StyleObject,
} from '@umber-style/core'
import { createConfiguredEngine, createLiveValue } from '@umber-style/core/internal'
import { expectTypeOf } from 'vitest'
import { dir } from './dir'
import { rtl } from './index'
import { keep } from './keep'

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

describe('keep', () => {
  it('is typed as the value it is given', () => {
    const left: number = keep(0)
    const edge: 'left' = keep('left')
    expect([typeof left, typeof edge]).toEqual(['object', 'object'])
  })

  it('takes a React Native transform list, typed as the list it is given', () => {
    const transform: readonly [{ translateX: number }, { scaleX: number }] = keep([
      { translateX: 8 },
      { scaleX: 2 },
    ] as const)
    expect(typeof transform).toBe('object')
  })

  it('keeps the exact type of a plain value and of a list', () => {
    const either = 8 as number | string
    const align = 'left' as 'left' | 'right'
    function check() {
      expectTypeOf(keep(0)).toEqualTypeOf<0>()
      expectTypeOf(keep('left')).toEqualTypeOf<'left'>()
      expectTypeOf(keep(8 as number)).toEqualTypeOf<number>()
      expectTypeOf(keep(either)).toEqualTypeOf<number | string>()
      expectTypeOf(keep(align)).toEqualTypeOf<'left' | 'right'>()
      expectTypeOf(keep([{ translateX: 8 }] as const)).toEqualTypeOf<
        readonly [{ readonly translateX: 8 }]
      >()
      expectTypeOf(keep([{ rotate: '45deg' }])).toEqualTypeOf<{ rotate: string }[]>()
    }
    expectTypeOf(check).toBeFunction()
  })

  it('takes a live value, alone and in a list, typed as what it is given', () => {
    const live = { get: () => 1 } as SharedStyleValue<number>
    const text = { get: () => '1%' } as LiveValue<LivePercent>
    const derived = { get: () => '45deg' }
    const either = live as number | SharedStyleValue<number>
    function check() {
      expectTypeOf(keep(live)).toEqualTypeOf<SharedStyleValue<number>>()
      expectTypeOf(keep(either)).toEqualTypeOf<number | SharedStyleValue<number>>()
      expectTypeOf(keep(text)).toEqualTypeOf<LiveValue<LivePercent>>()
      expectTypeOf(keep(derived)).toEqualTypeOf<{ get: () => string }>()
      expectTypeOf(keep([{ translateX: live }, { scaleX: 2 }] as const)).toEqualTypeOf<
        readonly [{ readonly translateX: SharedStyleValue<number> }, { readonly scaleX: 2 }]
      >()
      keep([{ translateX: either }, { translateY: text }, { rotate: derived }])
      // @ts-expect-error a boolean is no value
      keep(true)
      // @ts-expect-error a function is no value
      keep(() => 1)
      // @ts-expect-error an object with no get() is no value
      keep({})
      // @ts-expect-error a boolean is no value in a list
      keep([{ translateX: true }])
      // @ts-expect-error a function is no value in a list
      keep([{ translateX: () => 1 }])
      // @ts-expect-error an object with no get() is no value in a list
      keep([{ translateX: {} }])
      // @ts-expect-error a live value is not a number
      const left: number = keep(live)
      // @ts-expect-error a web transform is text
      const web: StyleObject = { transform: keep([{ translateX: live }]) }
      return [left, web]
    }
    expectTypeOf(check).toBeFunction()
  })

  it.each([
    ['no plugin', []],
    ['rtl()', [rtl()]],
  ])('writes a live value as its reference, with no unit, with %s', (_name, plugins) => {
    const live = createLiveValue('--r-value-a', 10, 'px')
    expect(write({ left: keep(live) }, plugins)).toBe('.c{left:var(--r-value-a, 10px);}')
  })

  it('writes the value as given, in one plain declaration, with no plugin', () => {
    expect(write({ left: keep(0), borderRight: keep('2px solid red'), color: 'red' }, [])).toBe(
      '.c{left:0;border-right:2px solid red;color:red;}'
    )
  })

  it('writes the same with rtl(), and is never flipped or put under a :dir()', () => {
    const style = { left: keep(0), borderRight: keep('2px solid red'), marginLeft: 4 }
    expect(write(style, [rtl()])).toBe(
      '.c{left:0;border-right:2px solid red;}.c:where(:dir(ltr)){margin-left:4px;}.c:where(:dir(rtl)){margin-right:4px;}@supports not selector(:dir(ltr)){.c{margin-left:4px;}}'
    )
  })

  it('gives a number its unit, and works in a nested selector, with the plugin or without it', () => {
    for (const plugins of [[], [rtl()]]) {
      expect(write({ '&:hover': { left: keep(8) } }, plugins)).toBe('.c:hover{left:8px;}')
    }
  })

  it('goes next to dir() in one rule', () => {
    expect(write({ left: keep(0), marginTop: dir({ ltr: 2, rtl: 4 }) }, [])).toBe(
      '.c{left:0;}.c:where(:dir(ltr)){margin-top:2px;}.c:where(:dir(rtl)){margin-top:4px;}@supports not selector(:dir(ltr)){.c{margin-top:2px;}}'
    )
  })

  it('is not reported in development, with the plugin or without it', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    for (const plugins of [[], [rtl()]]) {
      createConfiguredEngine({ prefix: 'r', plugins, hasLayers: false, hasDevChecks: true }).css({
        left: keep(0),
      })
    }
    expect(error).not.toHaveBeenCalled()
    error.mockRestore()
  })
})
