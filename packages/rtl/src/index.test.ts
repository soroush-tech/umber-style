import { createConfiguredEngine } from '@umber-style/core/internal'
import type { WebStyleObject } from '@umber-style/core'
import { dir, keep, rtl, type RtlOptions } from './index'

/** What the plugin writes for `property: value` under `:dir(rtl)`, or the declaration as it was when it writes nothing. */
function write(property: string, value: string, options?: RtlOptions): readonly string[] {
  const result = rtl(options).declaration(property, value, '.c') as
    | readonly (readonly string[])[]
    | undefined
  if (result === undefined) return [property, value]
  // The declaration as it is written goes under :where(:dir(ltr)), and its flipped form under :where(:dir(rtl)).
  expect(result[0]).toEqual([property, value, ':where(:dir(ltr))'])
  expect(result[1][2]).toBe(':where(:dir(rtl))')
  return result[1].slice(0, 2)
}

/** One declaration of each kind, what `rtl()` writes for it, and the switch that turns it off. */
const KINDS: [keyof RtlOptions, [string, string], [string, string]][] = [
  ['margin', ['margin-left', '3px'], ['margin-right', '3px']],
  ['margin', ['margin-right', 'auto'], ['margin-left', 'auto']],
  ['margin', ['margin', '1px 2px 3px 4px'], ['margin', '1px 4px 3px 2px']],
  ['padding', ['padding-left', '2em'], ['padding-right', '2em']],
  ['padding', ['padding-right', '0'], ['padding-left', '0']],
  ['padding', ['padding', '0 6px 0 9px'], ['padding', '0 9px 0 6px']],
  ['margin', ['scroll-margin-left', '8px'], ['scroll-margin-right', '8px']],
  ['margin', ['scroll-margin-right', '8px'], ['scroll-margin-left', '8px']],
  ['margin', ['scroll-margin', '1px 2px 3px 4px'], ['scroll-margin', '1px 4px 3px 2px']],
  ['padding', ['scroll-padding-left', '2em'], ['scroll-padding-right', '2em']],
  ['padding', ['scroll-padding-right', '0'], ['scroll-padding-left', '0']],
  ['padding', ['scroll-padding', '0 6px 0 9px'], ['scroll-padding', '0 9px 0 6px']],
  ['inset', ['left', '-8px'], ['right', '-8px']],
  ['inset', ['right', '50%'], ['left', '50%']],
  ['inset', ['inset', '0 auto 0 12px'], ['inset', '0 12px 0 auto']],
  ['border', ['border-left', '1px solid red'], ['border-right', '1px solid red']],
  ['border', ['border-right', 'none'], ['border-left', 'none']],
  ['border', ['border-left-width', '2px'], ['border-right-width', '2px']],
  ['border', ['border-right-width', 'thin'], ['border-left-width', 'thin']],
  ['border', ['border-left-color', 'teal'], ['border-right-color', 'teal']],
  ['border', ['border-right-color', 'var(--line)'], ['border-left-color', 'var(--line)']],
  ['border', ['border-left-style', 'dashed'], ['border-right-style', 'dashed']],
  ['border', ['border-right-style', 'solid'], ['border-left-style', 'solid']],
  ['border', ['border-width', '1px 2px 1px 0'], ['border-width', '1px 0 1px 2px']],
  ['border', ['border-color', 'red green blue gold'], ['border-color', 'red gold blue green']],
  [
    'border',
    ['border-style', 'solid none dotted double'],
    ['border-style', 'solid double dotted none'],
  ],
  ['borderRadius', ['border-top-left-radius', '4px'], ['border-top-right-radius', '4px']],
  ['borderRadius', ['border-top-right-radius', '1em'], ['border-top-left-radius', '1em']],
  ['borderRadius', ['border-bottom-left-radius', '0'], ['border-bottom-right-radius', '0']],
  ['borderRadius', ['border-bottom-right-radius', '9px'], ['border-bottom-left-radius', '9px']],
  ['borderRadius', ['border-radius', '8px 0 0 8px'], ['border-radius', '0 8px 8px 0']],
  ['float', ['float', 'left'], ['float', 'right']],
  ['float', ['clear', 'right'], ['clear', 'left']],
  ['textAlign', ['text-align', 'left'], ['text-align', 'right']],
  ['direction', ['direction', 'ltr'], ['direction', 'rtl']],
  ['boxShadow', ['box-shadow', '3px 4px 5px black'], ['box-shadow', '-3px 4px 5px black']],
  ['textShadow', ['text-shadow', '-1px 0 white'], ['text-shadow', '1px 0 white']],
  [
    'translateX',
    ['transform', 'translateX(20px) rotate(5deg)'],
    ['transform', 'translateX(-20px) rotate(5deg)'],
  ],
  ['backgroundPosition', ['background-position', '25% 0'], ['background-position', '75% 0']],
  ['backgroundPosition', ['background-position-x', 'right'], ['background-position-x', 'left']],
  ['cursor', ['cursor', 'nw-resize'], ['cursor', 'ne-resize']],
  ['cursor', ['cursor', 'nesw-resize'], ['cursor', 'nwse-resize']],
  [
    'translateX',
    ['transform', 'translate3d(6px, 1px, 0)'],
    ['transform', 'translate3d(-6px, 1px, 0)'],
  ],
  ['translateX', ['translate', '9px 2px'], ['translate', '-9px 2px']],
]

describe('rtl', () => {
  it.each(KINDS)('flips %s by default: %j becomes %j', (_name, given, flipped) => {
    expect(write(...given)).toEqual(flipped)
  })

  it.each(KINDS)('leaves %s alone when it is switched off: %j', (name, given) => {
    expect(write(...given, { [name]: false })).toEqual(given)
    expect(rtl({ [name]: false }).declaration(...given, '.c')).toBeUndefined()
  })

  it('flips the address of a url() only with urls on, in any declaration', () => {
    const image: [string, string] = ['background-image', 'url(/img/arrow-left.png)']
    expect(write(...image)).toEqual(image)
    expect(write(...image, { urls: true })).toEqual([
      'background-image',
      'url(/img/arrow-right.png)',
    ])
    expect(write('cursor', 'url(hand-rtl.cur), e-resize', { urls: true })).toEqual([
      'cursor',
      'url(hand-ltr.cur), w-resize',
    ])
    expect(write('cursor', 'url(hand-rtl.cur), e-resize', { urls: true, cursor: false })).toEqual([
      'cursor',
      'url(hand-ltr.cur), e-resize',
    ])
  })

  it('keeps a switch that is given as undefined at its default', () => {
    expect(write('margin-left', '1px', { margin: undefined })).toEqual(['margin-right', '1px'])
  })

  it('never touches a logical property, a vertical value or an unknown property', () => {
    const kept: [string, string][] = [
      ['margin-inline-start', '4px'],
      ['margin-inline', '1px 2px'],
      ['padding-inline-end', '3px'],
      ['inset-inline-start', '0'],
      ['inset-inline', '0 auto'],
      ['border-inline-start', '1px solid'],
      ['border-start-end-radius', '6px'],
      ['margin-top', '5px'],
      ['top', '0'],
      ['background-position-y', '20%'],
      ['background-image', 'linear-gradient(90deg, red 20%, blue 80%)'],
      ['color', 'left'],
      ['--side', 'left'],
      ['grid-template-areas', '"left right"'],
      ['constructor', 'left'],
    ]
    for (const [property, value] of kept) {
      expect(rtl({ urls: true }).declaration(property, value, '.c')).toBeUndefined()
    }
  })

  it('leaves start, end, vertical and symmetric values of a property it reads in the class itself', () => {
    const same: [string, string][] = [
      ['text-align', 'start'],
      ['text-align', 'end'],
      ['float', 'inline-start'],
      ['clear', 'inline-end'],
      ['transform', 'translateY(10px)'],
      ['margin', '1px 2px 3px'],
      ['margin', '0'],
      ['background-position', 'calc(10% + 2px) 0'],
      ['cursor', 'pointer'],
    ]
    for (const declaration of same) {
      expect(rtl().declaration(...declaration, '.c')).toBeUndefined()
    }
  })

  it('writes each side of a dir() value under its own condition, never flipped, and only the sides it has', () => {
    const plugin = rtl()
    expect(
      plugin.declaration('margin-left', { mark: 'dir', values: { ltr: '2px', rtl: '4px' } }, '.c')
    ).toEqual([
      ['margin-left', '2px', ':where(:dir(ltr))'],
      ['margin-left', '4px', ':where(:dir(rtl))'],
    ])
    expect(
      plugin.declaration('margin-left', { mark: 'dir', values: { rtl: '2px' } }, '.c')
    ).toEqual([['margin-left', '2px', ':where(:dir(rtl))']])
    expect(plugin.declaration('float', { mark: 'dir', values: { ltr: 'left' } }, '.c')).toEqual([
      ['float', 'left', ':where(:dir(ltr))'],
    ])
    expect(
      plugin.declaration('margin-left', { mark: 'other', values: { a: '1px' } }, '.c')
    ).toBeUndefined()
  })

  it('puts its declarations under :dir(ltr) and :dir(rtl), with a fallback for a browser without :dir()', () => {
    expect(rtl().conditions).toEqual([':where(:dir(ltr))', ':where(:dir(rtl))'])
    expect(rtl().fallback).toBe('@supports not selector(:dir(ltr))')
  })

  it('is named rtl, followed by each switch that differs from its default', () => {
    expect(rtl().name).toBe('rtl')
    expect(rtl({ margin: true, urls: false }).name).toBe('rtl')
    expect(rtl({ margin: false, urls: true }).name).toBe('rtl:margin=false,urls=true')
  })
})

describe('rtl in the default style', () => {
  it('writes both directions of a class in one class: the sides under :dir(), the rest in the class itself', () => {
    const engine = createConfiguredEngine({
      prefix: 'r',
      plugins: [rtl()],
      hasLayers: false,
      hasDevChecks: false,
    })
    const className = engine.css({
      marginLeft: 4,
      paddingInlineStart: 2,
      color: 'red',
      marginTop: dir({ ltr: 1, rtl: 3 }),
      '&:hover': { left: 0 },
    })
    expect(engine.cache.extract().css).toBe(
      [
        `.${className}{padding-inline-start:2px;color:red;}`,
        `.${className}:where(:dir(ltr)){margin-left:4px;margin-top:1px;}`,
        `.${className}:where(:dir(rtl)){margin-right:4px;margin-top:3px;}`,
        `@supports not selector(:dir(ltr)){.${className}{margin-left:4px;margin-top:1px;}}`,
        `.${className}:hover:where(:dir(ltr)){left:0;}`,
        `.${className}:hover:where(:dir(rtl)){right:0;}`,
        `@supports not selector(:dir(ltr)){.${className}:hover{left:0;}}`,
      ].join('')
    )
    expect(engine.cache.fingerprint).toContain(';g=rtl')
  })
})

describe('the order of the declarations of a class with rtl()', () => {
  /** The CSS the default style writes for `styles`, merged, with `.c` for the class. */
  function write(...styles: WebStyleObject[]): string {
    const engine = createConfiguredEngine({
      prefix: 'r',
      plugins: [rtl()],
      hasLayers: false,
      hasDevChecks: false,
    })
    const className = engine.css(...styles)
    return engine.cache.extract().css.replaceAll(className, 'c')
  }

  it('keeps a longhand after a shorthand that has nothing to flip', () => {
    expect(write({ padding: 12, paddingTop: 4 })).toBe('.c{padding:12px;padding-top:4px;}')
  })

  it('keeps the order across a merged list of styles', () => {
    expect(write({ borderWidth: 1 }, { borderTopWidth: 4 })).toBe(
      '.c{border-width:1px;border-top-width:4px;}'
    )
  })

  it('writes a longhand after a flipped shorthand under each direction too, and in the fallback', () => {
    expect(write({ padding: '1px 2px 3px 4px', paddingTop: 9, color: 'red' })).toBe(
      [
        '.c{padding-top:9px;color:red;}',
        '.c:where(:dir(ltr)){padding:1px 2px 3px 4px;padding-top:9px;}',
        '.c:where(:dir(rtl)){padding:1px 4px 3px 2px;padding-top:9px;}',
        '@supports not selector(:dir(ltr)){.c{padding:1px 2px 3px 4px;padding-top:9px;}}',
      ].join('')
    )
  })

  it('writes a shorthand with nothing to flip after a flipped longhand under each direction too', () => {
    expect(write({ marginLeft: 8, margin: 0 })).toBe(
      [
        '.c{margin:0;}',
        '.c:where(:dir(ltr)){margin-left:8px;margin:0;}',
        '.c:where(:dir(rtl)){margin-right:8px;margin:0;}',
        '@supports not selector(:dir(ltr)){.c{margin-left:8px;margin:0;}}',
      ].join('')
    )
  })

  it('writes a flipped shorthand after a longhand in the direction rules alone, after the class', () => {
    expect(write({ paddingTop: 9, padding: '1px 2px 3px 4px' })).toBe(
      [
        '.c{padding-top:9px;}',
        '.c:where(:dir(ltr)){padding:1px 2px 3px 4px;}',
        '.c:where(:dir(rtl)){padding:1px 4px 3px 2px;}',
        '@supports not selector(:dir(ltr)){.c{padding:1px 2px 3px 4px;}}',
      ].join('')
    )
  })

  it('keeps a value of a list, of keep() and of a logical property after a flipped one', () => {
    expect(write({ marginLeft: 8, marginRight: keep(0), marginInlineStart: 2 })).toContain(
      '.c:where(:dir(rtl)){margin-right:8px;margin-right:0;margin-inline-start:2px;}'
    )
    expect(write({ padding: ['1px 2px 3px 4px', '5px'] })).toContain(
      '.c:where(:dir(rtl)){padding:1px 4px 3px 2px;padding:5px;}'
    )
  })

  it('keeps a longhand of an animation after a shorthand that names a flipped one', () => {
    const engine = createConfiguredEngine({
      prefix: 'r',
      plugins: [rtl()],
      hasLayers: false,
      hasDevChecks: false,
    })
    const slide = engine.keyframes({ from: { left: 0 }, to: { left: 10 } })
    const className = engine.css({ animation: `${slide} 1s`, animationDelay: '2s' })
    expect(engine.cache.extract().css).toContain(
      `.${className}:where(:dir(ltr)){animation:${slide} 1s;animation-delay:2s;}`
    )
  })
})

describe('the condition of rtl() adds no specificity', () => {
  it('writes each direction under :where(), after the pseudo-classes of the author and before a pseudo-element', () => {
    const engine = createConfiguredEngine({
      prefix: 'r',
      plugins: [rtl()],
      hasLayers: false,
      hasDevChecks: false,
    })
    const className = engine.css({
      '&:hover': { marginLeft: 1 },
      '&::before': { left: 2 },
      '& > *:first-of-type': { borderTopLeftRadius: 8 },
    })
    const css = engine.cache.extract().css
    expect(css).toContain(`.${className}:hover:where(:dir(rtl)){margin-right:1px;}`)
    expect(css).toContain(`.${className}:where(:dir(rtl))::before{right:2px;}`)
    expect(css).toContain(
      `.${className} > *:first-of-type:where(:dir(rtl)){border-top-right-radius:8px;}`
    )
    expect(css).not.toMatch(/:dir\((?:ltr|rtl)\)\{/)
    expect(css).toContain('@supports not selector(:dir(ltr)){')
  })

  it('writes the animation of each direction under :where() too', () => {
    const engine = createConfiguredEngine({
      prefix: 'r',
      plugins: [rtl()],
      hasLayers: false,
      hasDevChecks: false,
    })
    const slide = engine.keyframes({ from: { left: 0 }, to: { left: 10 } })
    const className = engine.css({ animation: `${slide} 1s` })
    const css = engine.cache.extract().css
    expect(css).toContain(`.${className}:where(:dir(ltr)){animation:${slide} 1s;}`)
    expect(css).toContain(`.${className}:where(:dir(rtl)){animation:${slide}-`)
    expect(css).toContain(`@keyframes ${slide}-`)
  })
})

describe('the native member of rtl()', () => {
  it('flips what the platform does not mirror under rtl, and gives a style back as it is under ltr', () => {
    const style = { textAlign: 'left', transform: [{ translateX: 8 }] } as const
    const plugin = rtl()
    expect(plugin.native(style, { dir: 'rtl' })).toEqual({
      textAlign: 'right',
      transform: [{ translateX: -8 }],
    })
    expect(plugin.native(style, { dir: 'ltr' })).toBe(style)
  })
})

describe('rtl in a rule whose selector names a direction', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  /** The engine of the default style with `rtl()`, in memory. */
  function makeEngine() {
    return createConfiguredEngine({
      prefix: 'r',
      plugins: [rtl()],
      hasLayers: false,
      hasDevChecks: false,
    })
  }

  const message = (selector: string) =>
    `[rtl] The rule "${selector}" names a direction, and with rtl() it is flipped too, so its value is flipped twice. Use dir({ ltr, rtl }) for a value per direction instead.`

  it('has a member for the style prop, which mirrors the sides only', () => {
    const style = { marginLeft: 4, transform: [{ translateX: 8 }] }
    expect(rtl().nativeSides(style, { dir: 'rtl' })).toEqual({
      marginStart: 4,
      transform: [{ translateX: 8 }],
    })
    expect(rtl({ margin: false }).nativeSides(style, { dir: 'rtl' })).toBe(style)
  })

  it('flips such a rule like any other, as in 0.10.0', () => {
    const engine = makeEngine()
    const className = engine.css({
      '[dir="rtl"] &': { transform: 'translateX(50%)' },
      '&:dir(rtl)': { left: 1 },
    })
    expect(engine.cache.extract().css).toBe(
      [
        `[dir="rtl"] .${className}:where(:dir(ltr)){transform:translateX(50%);}`,
        `[dir="rtl"] .${className}:where(:dir(rtl)){transform:translateX(-50%);}`,
        `@supports not selector(:dir(ltr)){[dir="rtl"] .${className}{transform:translateX(50%);}}`,
        `.${className}:dir(rtl):where(:dir(ltr)){left:1px;}`,
        `.${className}:dir(rtl):where(:dir(rtl)){right:1px;}`,
        `@supports not selector(:dir(ltr)){.${className}:dir(rtl){left:1px;}}`,
      ].join('')
    )
  })

  it('warns in development, once for each selector, for the rules of a class and of a global style', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const engine = createConfiguredEngine({
      prefix: 'r',
      plugins: [rtl()],
      hasLayers: false,
      hasDevChecks: false,
    })
    const className = engine.css({
      color: 'red',
      '[dir="rtl"] &': { marginLeft: 1, left: 2 },
      '[dir=rtl] &': { marginLeft: 1 },
      '&:dir(rtl)': { marginLeft: 1 },
    })
    engine.cache.compileGlobal({ 'body:dir(rtl)': { marginLeft: 1 }, '[dir=rtl] a': { left: 1 } })
    expect(warn.mock.calls.map((call) => call[0])).toEqual([
      message(`[dir="rtl"] .${className}`),
      message(`[dir=rtl] .${className}`),
      message(`.${className}:dir(rtl)`),
      message('body:dir(rtl)'),
      message('[dir=rtl] a'),
    ])
  })

  it('warns only when a declaration under such a selector is changed by the plugin', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const plugin = rtl()
    plugin.declaration('transform', 'scaleX(-1)', '[dir="rtl"] .c svg')
    plugin.declaration('color', 'red', '[dir="rtl"] .c svg')
    plugin.declaration('text-align', 'center', '[dir="rtl"] .c svg')
    plugin.declaration('margin-top', dir({ ltr: 1, rtl: 2 }) as never, '[dir="rtl"] .c svg')
    expect(warn).not.toHaveBeenCalled()
    plugin.declaration('transform', 'translateX(2px)', '[dir="rtl"] .c svg')
    expect(warn).toHaveBeenCalledTimes(1)
  })

  it('says nothing without such a selector, nor in production, nor where there is no process', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    makeEngine().css({ marginLeft: 1, '&:hover': { left: 1 } })
    expect(warn).not.toHaveBeenCalled()
    vi.stubEnv('NODE_ENV', 'production')
    makeEngine().css({ '[dir="rtl"] &': { marginLeft: 2 } })
    vi.unstubAllEnvs()
    vi.stubGlobal('process', undefined)
    makeEngine().css({ '[dir="rtl"] &': { marginLeft: 3 } })
    expect(warn).not.toHaveBeenCalled()
  })

  it('is given the whole selector of the rule', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const plugin = rtl()
    expect(plugin.declaration('margin-left', '4px', '.c')).toHaveLength(2)
    expect(plugin.declaration('margin-left', '4px', '.c [dir="rtl"] .d')).toHaveLength(2)
    expect(plugin.declaration('margin-left', '4px', '.c [dir="rtl"] .d')).toHaveLength(2)
    expect(warn).toHaveBeenCalledTimes(1)
  })
})
