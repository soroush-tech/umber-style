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
import { keep } from './keep'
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

describe('dir() and keep() in a step of an animation', () => {
  const LEFT = 'translateX(-100%)'
  const RIGHT = 'translateX(100%)'

  /** What an engine writes for a class that runs `steps`, with the name of the animation as `k` and that of right to left as `k-rtl`. */
  function writeSteps(
    steps: Parameters<ReturnType<typeof createConfiguredEngine>['keyframes']>[0],
    plugins: readonly ReturnType<typeof rtl>[]
  ) {
    const engine = createConfiguredEngine({
      theme: {},
      prefix: 'r',
      plugins,
      hasLayers: false,
      hasDevChecks: false,
    })
    const name = engine.keyframes(steps, { label: 'k' })
    const className = engine.css({ animation: `${name} 1s` })
    return engine.cache
      .extract()
      .css.replaceAll(className, 'c')
      .replace(new RegExp(`${name}-[a-z0-9]+`, 'g'), 'k-rtl')
      .replaceAll(name, 'k')
  }

  it('writes the animation once for each direction, the same with rtl() and without it', () => {
    const steps = { from: { transform: dir({ ltr: LEFT, rtl: RIGHT }) }, to: { opacity: 1 } }
    const css = writeSteps(steps, [])
    expect(css).toContain(`@keyframes k{0%{transform:${LEFT};}100%{opacity:1;}}`)
    expect(css).toContain(`@keyframes k-rtl{0%{transform:${RIGHT};}100%{opacity:1;}}`)
    expect(css).toContain('.c:where(:dir(ltr)){animation:k 1s;}')
    expect(css).toContain('.c:where(:dir(rtl)){animation:k-rtl 1s;}')
    expect(css.split('@supports not selector(:dir(ltr)){.c{animation:k 1s;}}')).toHaveLength(2)
    expect(writeSteps(steps, [rtl()])).toBe(css)
  })

  it('sweeps the other way in right to left', () => {
    const { keyframes, css, cache } = createConfiguredEngine({ prefix: 'r', hasLayers: false })
    const sweep = keyframes({
      from: { transform: dir({ ltr: 'translateX(-100%)', rtl: 'translateX(100%)' }) },
      to: { transform: dir({ ltr: 'translateX(100%)', rtl: 'translateX(-100%)' }) },
    })
    css({ animationName: sweep })
    const written = cache.extract().css
    expect(written).toContain(
      `@keyframes ${sweep}{0%{transform:${LEFT};}100%{transform:${RIGHT};}}`
    )
    expect(written).toContain(`{0%{transform:${RIGHT};}100%{transform:${LEFT};}}`)
  })

  it('writes a step of keep() as it is given, and mirrors the others with rtl() only', () => {
    const steps = { from: { transform: keep(LEFT) }, to: { transform: LEFT } }
    const own = `@keyframes k{0%{transform:${LEFT};}100%{transform:${LEFT};}}`
    expect(writeSteps(steps, [])).toBe(`${own}.c{animation:k 1s;}`)
    const css = writeSteps(steps, [rtl()])
    expect(css).toContain(own)
    expect(css).toContain(`@keyframes k-rtl{0%{transform:${LEFT};}100%{transform:${RIGHT};}}`)
  })

  it('takes them in the blocks form, in a function of the theme and in a list of values', () => {
    const offset = dir({ ltr: 1, rtl: 2 })
    expect(writeSteps([{ offset: 0, left: offset }], [])).toContain(
      '@keyframes k-rtl{0%{left:2px;}}'
    )
    expect(writeSteps(() => ({ to: { left: offset } }), [])).toContain(
      '@keyframes k-rtl{100%{left:2px;}}'
    )
    expect(writeSteps({ to: { left: [0, offset] as never } }, [])).toContain(
      '@keyframes k-rtl{100%{left:0;left:2px;}}'
    )
  })

  it('names steps with keep() or dir() apart from the same plain steps, and by the property of a side left out', () => {
    const { keyframes } = createConfiguredEngine({ theme: {}, prefix: 'r' })
    const names = [0, keep(0), dir({ ltr: 0, rtl: 0 }), dir({ rtl: 0 })].flatMap((value) => [
      keyframes({ to: { left: value } }),
      keyframes({ to: { right: value } }),
      keyframes(() => ({ to: { left: value } })),
    ])
    expect(new Set(names).size).toBe(names.length)
  })

  it('mirrors plain steps beside the same steps of keep(), whichever was made first', () => {
    const engine = createConfiguredEngine({
      prefix: 'r',
      plugins: [rtl()],
      hasLayers: false,
      hasDevChecks: false,
    })
    const plain = engine.keyframes({ to: { left: 7 } }, { label: 'same' })
    const kept = engine.keyframes({ to: { left: keep(7) } }, { label: 'same' })
    engine.css({ animation: `${plain} 1s, ${kept} 1s` })
    const css = engine.cache.extract().css
    expect(css).toMatch(new RegExp(`@keyframes ${plain}-\\w+\\{100%\\{right:7px;\\}\\}`))
    expect(css).toContain(`@keyframes ${kept}{100%{left:7px;}}`)
    expect(css).not.toContain(`@keyframes ${kept}-`)
  })

  it('names two animations apart by either side, and leaves one without them under its name', () => {
    const engine = createConfiguredEngine({ prefix: 'r', hasLayers: false, hasDevChecks: false })
    const name = (right: number) => engine.keyframes({ to: { left: dir({ ltr: 1, rtl: right }) } })
    expect(name(2)).not.toBe(name(3))
    expect(name(2)).toBe(name(2))
    const plain = engine.keyframes({ to: { left: 1 } })
    const className = engine.css({ animation: `${plain} 1s, ${name(2)} 2s` })
    const css = engine.cache.extract().css
    expect(css).toContain(`.${className}:where(:dir(rtl)){animation:${plain} 1s, ${name(2)}-`)
  })
})
