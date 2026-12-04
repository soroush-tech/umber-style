import { markValue, type StyleObject } from '@umber-style/core'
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
