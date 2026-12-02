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
    expect(dir({ ltr: 2, rtl: 4 })).toEqual(markValue('dir', { ltr: 2, rtl: 4 }))
    expect(dir({ rtl: 'auto' })).toEqual(markValue('dir', { rtl: 'auto' }))
    expect(dir({ ltr: 'left', rtl: undefined })).toEqual(markValue('dir', { ltr: 'left' }))
    expect(dir({ ltr: 2 })).not.toHaveProperty('default')
  })

  it('is typed as the values it is given', () => {
    const margin: number = dir({ ltr: 2, rtl: 4 })
    const align: 'left' | 'right' = dir<'left' | 'right'>({ ltr: 'left', rtl: 'right' })
    expect([typeof margin, typeof align]).toEqual(['object', 'object'])
  })

  it('writes nothing when no plugin reads it', () => {
    const both = { transform: dir({ ltr: 'translateX(4px)', rtl: 'translateX(-4px)' }) }
    expect(write({ ...both, color: 'red' }, [])).toBe('.c{color:red;}')
  })

  it('is reported with console.error in development when no plugin reads it, and not with rtl()', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const engine = (plugins: readonly ReturnType<typeof rtl>[]) =>
      createConfiguredEngine({ prefix: 'r', plugins, hasLayers: false, hasDevChecks: true })
    engine([]).css({ transform: dir({ ltr: 'none' }), color: 'red' })
    expect(error).toHaveBeenCalledTimes(1)
    expect(String(error.mock.calls[0][0])).toContain('"transform" in .r-')
    expect(String(error.mock.calls[0][0])).toContain(
      'rtl() of @umber-style/rtl: add it to configure({ plugins }).'
    )
    error.mockClear()
    engine([rtl()]).css({ transform: dir({ ltr: 'none' }), color: 'red' })
    expect(error).not.toHaveBeenCalled()
    error.mockRestore()
  })

  it('is written as before with rtl(): each side under its condition', () => {
    expect(write({ marginTop: dir({ ltr: 2, rtl: 4 }) }, [rtl()])).toBe(
      '.c:dir(ltr){margin-top:2px;}.c:dir(rtl){margin-top:4px;}@supports not selector(:dir(ltr)){.c{margin-top:2px;}}'
    )
    expect(write({ marginTop: dir({ rtl: 4 }) }, [rtl()])).toBe('.c:dir(rtl){margin-top:4px;}')
  })
})
