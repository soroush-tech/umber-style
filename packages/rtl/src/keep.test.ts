import { type StyleObject } from '@umber-style/core'
import { createConfiguredEngine } from '@umber-style/core/internal'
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
