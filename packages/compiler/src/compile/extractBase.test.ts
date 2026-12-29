import { markValue, type StyleInput, type StylerOptions } from '@umber-style/core'
import {
  createConfiguredEngine,
  createLazyStyled,
  createSchemeKey,
  createThemeKey,
  createThemeNameKey,
} from '@umber-style/core/internal'
import { compiled } from '../runtime'
import { createBaseExtractor } from './extractBase'

interface Props {
  size: string
  theme: { palette: { primary: string } }
}

const createEngine = (options: object = {}) =>
  createConfiguredEngine<object>({
    prefix: 'app',
    serverTheme: { palette: { primary: 'teal' } },
    plugins: [compiled()],
    ...options,
  })

/** What `styled('i', options)(...args)` of a binding gives. */
const define = (args: unknown[], options: StylerOptions = {}, tag: unknown = 'i') =>
  createLazyStyled(() => () => null, { tag, options, args }) as never

/** The base of a component with `styles`, and the classes and rules the run time has for it with the props `props`. */
function extract(styles: unknown[], props: object, options: object = {}, own: StylerOptions = {}) {
  const engine = createEngine(options)
  const runTime = createEngine(options)
  const className = runTime
    .createStyler(own, styles as StyleInput[])
    .getClassName(props as Record<string, unknown>)
  return {
    base: createBaseExtractor(engine)(define(styles, own)),
    names: className.split(' '),
    cache: runTime.cache,
  }
}

const readsTheme = ({ theme }: Props) => ({ color: theme.palette.primary })
const readsProps = ({ size }: Props) => ({ margin: size.length })

describe('createBaseExtractor', () => {
  it('gives the class of a static component, with its label, and its rules byte for byte', () => {
    const styles = [{ padding: 4, '&:hover': { opacity: 0.5 } }]
    const { base, names, cache } = extract(styles, {}, {}, { name: 'Card' })
    expect(names[0]).toMatch(/^app-card-root-/)
    expect(base).toEqual({
      classes: names,
      keyframes: [],
      variables: [],
      css: cache.layerOrder + cache.getRules(names[0]).join(''),
      plan: { stamp: expect.any(String), leading: names[0], propsFrom: undefined },
    })
  })

  it('gives the base alone when a later style reads props, also when it throws without them', () => {
    const { base, names, cache } = extract([{ padding: 4 }, readsTheme, readsProps], { size: 'ab' })
    expect(names).toHaveLength(2)
    expect(base?.classes).toEqual([names[0]])
    expect(base?.css).toBe(cache.layerOrder + cache.getRules(names[0]).join(''))
    expect(base?.variables).toEqual(['--app-palette-primary'])
  })

  it('gives nothing when the first style reads props: its only class is no base', () => {
    const readsSize = ({ size }: Props) => ({ margin: size })
    const { base, names } = extract([readsSize, { padding: 4 }], {}, {}, { name: 'Box' })
    expect(names).toHaveLength(1)
    expect(base).toBeUndefined()
  })

  it('gives nothing for a component with functions when the style has no base class', () => {
    const { base } = extract([{ padding: 4 }, readsTheme], {}, { hasBaseClass: false })
    expect(base).toBeUndefined()
  })

  it('gives nothing for a component with no style, and leaves out a class name given as text', () => {
    expect(extract([], {}).base).toBeUndefined()
    const { base, names } = extract([['own', { padding: 4 }]], {})
    expect(names[0]).toBe('own')
    expect(base?.classes).toEqual([names[1]])
  })

  it('writes the animations before the classes, and finds the variables of both', () => {
    const engine = createEngine()
    const steps = { from: { color: 'var(--app-a)' }, to: { opacity: 1 } }
    const name = String(engine.keyframes(steps))
    const { base } = extract([{ animation: `${name} 1s`, color: 'var(--app-b)' }], {})
    expect(base?.keyframes).toEqual([name])
    expect(base?.variables).toEqual(['--app-a', '--app-b'])
    expect(base?.css).toMatch(
      new RegExp(`^@layer [^{]*;@keyframes ${name}{.*}}@layer app-components{`)
    )
  })

  it('throws what a style threw when that left no base', () => {
    const failing = () => {
      throw new Error('no window')
    }
    const engine = createEngine()
    expect(() => createBaseExtractor(engine)(define([failing]))).toThrow('no window')
  })

  it('throws for an address that a CSS file would change, and takes one it would not', () => {
    const extractImage = (backgroundImage: string) => () => extract([{ backgroundImage }], {}).base
    for (const image of [
      'url(a.png)',
      'url("/a.png")',
      "url( './a.png')",
      'image-set("a.png" 1x)',
    ]) {
      expect(extractImage(image)).toThrow('url() or image-set()')
    }
    for (const image of ['url(data:image/png;base64,AA)', 'url("https://a.b/c.png")', 'url(#a)']) {
      expect(extractImage(image)()).toBeDefined()
    }
  })
})

describe('the plan', () => {
  const plan = (component: never, options: object = {}) =>
    createBaseExtractor(createEngine(options))(component)?.plan

  it('says where the props part starts in the list, behind the styles and the label', () => {
    expect(
      plan(define([{ padding: 4 }, readsTheme, readsProps, { top: 0 }], { name: 'Box' }))
    ).toEqual({
      stamp: expect.any(String),
      leading: expect.stringMatching(/^app-box-root-\w+$/),
      propsFrom: 3,
    })
    expect(plan(define([readsTheme]))).toMatchObject({ propsFrom: undefined })
  })

  it('has the class of a static component in front of a wrapper that adds only props, with its CSS', () => {
    const inner = define([{ padding: 4 }], { name: 'Inner' })
    const base = createBaseExtractor(createEngine())(define([readsProps], { name: 'Outer' }, inner))
    expect(base?.plan).toMatchObject({
      leading: expect.stringMatching(/^app-inner-root-\w+ app-outer-root-\w+$/),
      propsFrom: 2,
    })
    expect(base?.css).toMatch(/\.app-inner-root-.*\.app-outer-root-/)
  })

  it('has another stamp for another base theme when the base reads the theme, and for other options', () => {
    const stamp = (component: never, options: object = {}) => {
      const made = plan(component, options)
      return typeof made === 'object' ? made.stamp : made
    }
    const other = { serverTheme: { palette: { primary: 'teal' }, breakpoints: { md: '1px' } } }
    expect(stamp(define([readsTheme]), other)).not.toBe(stamp(define([readsTheme])))
    expect(stamp(define([{ top: 0 }]), other)).toBe(stamp(define([{ top: 0 }])))
    expect(stamp(define([{ top: 0 }]), { suffix: '-x' })).not.toBe(stamp(define([{ top: 0 }])))
  })

  it('is none for a base with a rule for a theme name or a color scheme, which the theme set of the page changes', () => {
    const reason = 'its base has a rule for a theme name or a color scheme'
    const dark = createSchemeKey('dark')
    expect(plan(define([{ [dark]: { top: 1 } }]))).toBe(reason)
    expect(plan(define([{ '&:hover': { [createThemeNameKey('dark')]: { top: 1 } } }]))).toBe(reason)
    expect(plan(define([() => ({ [dark]: { top: 1 } }), readsProps]))).toBe(reason)
    const inner = define([{ [dark]: { top: 1 } }], { name: 'Inner' })
    expect(plan(define([readsProps], { name: 'Outer' }, inner))).toBe(reason)
    // The class of one theme is the same in every set, and a rule in the props part is made in the browser.
    expect(plan(define([{ [createThemeKey('app-theme-a')]: { top: 1 } }]))).toBeTypeOf('object')
    const props = ({ size }: Props) => ({ [dark]: { margin: size.length } })
    expect(plan(define([{ padding: 4 }, props]))).toBeTypeOf('object')
  })

  describe('with a marked value', () => {
    const reason = 'its base is a function and holds a value that has to run in the browser'
    const mark = (effect: { hasBrowserEffect?: boolean }) =>
      markValue(
        'test',
        { one: 'teal' },
        { name: 'test', ...effect, declaration: (property) => [property, 'teal'] }
      ) as unknown as string
    const run = () => ({ color: mark({ hasBrowserEffect: true }) })

    it('is none for a base that is a function and holds one whose handler has to run', () => {
      expect(plan(define([run]))).toBe(reason)
    })

    it('stays for a base of objects, whose module makes the value in the browser', () => {
      expect(plan(define([{ color: mark({ hasBrowserEffect: true }) }]))).toBeTypeOf('object')
    })

    it('stays for a base that is a function and holds a value with no browser effect', () => {
      expect(plan(define([() => ({ color: mark({}) })]))).toBeTypeOf('object')
    })

    it('stays for a base that is a function and holds `dir()`, whose handler only writes text', () => {
      // The shape of the value of `dir()` of the right-to-left package, which is no dependency here.
      const dir = markValue(
        'dir',
        { ltr: 2, rtl: 4 },
        { name: 'dir', declaration: (property) => [property, '2px'] }
      ) as unknown as number
      expect(plan(define([() => ({ marginLeft: dir })]))).toBeTypeOf('object')
    })

    it('finds the value in a nested block', () => {
      expect(plan(define([() => ({ '@media print': { '&:hover': run() } })]))).toBe(reason)
    })

    it('finds the value in the class of a wrapped component', () => {
      const inner = define([run], { name: 'Inner' })
      expect(plan(define([readsProps], { name: 'Outer' }, inner))).toBe(reason)
    })
  })

  it('is none, with the reason, where the browser could make another class', () => {
    expect(plan(define(['own', { padding: 4 }]))).toBe('its styles hold a class name')
    expect(plan(define([{ left: 'var(--app-value-m1, 0)' }]))).toBe('its base reads a live value')
    const copy = Object.assign(() => null, { _styles: [{ padding: 4 }], _tag: 'i' })
    expect(plan(copy as never)).toBe('it is not what styled() returned')
    const palette: Record<string, unknown> = { primary: 'teal' }
    const breakpoints: Record<string, unknown> = { md: '1px' }
    breakpoints.self = breakpoints
    expect(plan(define([readsTheme]), { serverTheme: { palette, breakpoints } })).toBe(
      'the theme cannot be written as text'
    )
  })
})
