import {
  createDeferredThemedSheet,
  createLazyFunction,
  createLazyStyled,
  defineLazyStatics,
  readStyledDefinition,
} from './lazyComponent'
import { isThemedEntry, readThemedSource } from '../sheet'

describe('createLazyFunction', () => {
  it('makes the function when the stand-in is first called, once, and passes the arguments through', () => {
    const make = vi.fn(() => (a: number, b: number) => a + b)
    const { standIn } = createLazyFunction(make)
    expect(make).not.toHaveBeenCalled()
    expect([standIn(1, 2), standIn(3, 4)]).toEqual([3, 7])
    expect(make).toHaveBeenCalledTimes(1)
  })

  it('makes it when read, and again when the version changed', () => {
    let version = 0
    const make = vi.fn(() => () => version)
    const { read, standIn } = createLazyFunction(make, () => version)
    expect(read()()).toBe(0)
    expect(read()).toBe(read())
    version = 1
    expect(standIn()).toBe(1)
    expect(make).toHaveBeenCalledTimes(2)
  })

  it('gives the stand-in the length it was asked for', () => {
    expect(createLazyFunction(() => () => 1).standIn.length).toBe(0)
    expect(createLazyFunction(() => () => 1, undefined, 2).standIn.length).toBe(2)
  })
})

describe('defineLazyStatics', () => {
  it('defines getters that read the real thing when read, which a copy of the descriptors keeps', () => {
    const real = { _tag: 'div', _target: 'card' }
    const read = vi.fn(() => real)
    const target = () => undefined
    defineLazyStatics(target, read, ['_tag', '_target'])
    expect(read).not.toHaveBeenCalled()
    expect('_tag' in target).toBe(true)
    const copy = () => undefined
    for (const key of ['_tag', '_target']) {
      Object.defineProperty(copy, key, Object.getOwnPropertyDescriptor(target, key) as never)
    }
    expect(read).not.toHaveBeenCalled()
    expect([
      (copy as unknown as typeof real)._tag,
      (target as unknown as typeof real)._target,
    ]).toEqual(['div', 'card'])
  })
})

describe('createDeferredThemedSheet', () => {
  it('has handles at once, and makes the sheet when a member is called', () => {
    const resolve = vi.fn((theme: unknown) => ({ theme }))
    const make = vi.fn(() => ({ resolve }))
    const options = vi.fn(() => ({}))
    const sheet = createDeferredThemedSheet(make, ['resolve'], options) as unknown as {
      resolve(theme: unknown): unknown
      card: unknown
    }
    expect(isThemedEntry(sheet.card)).toBe(true)
    expect(readThemedSource(sheet.card)?.key).toBe('card')
    expect(make).not.toHaveBeenCalled()
    expect(sheet.resolve('view')).toEqual({ theme: 'view' })
    sheet.resolve('again')
    expect(make).toHaveBeenCalledTimes(1)
    expect(options).toHaveBeenCalledWith(expect.objectContaining({ resolve: expect.any(Function) }))
  })
})

describe('createLazyStyled', () => {
  const define = (tag: unknown, options?: object, ...args: unknown[]) => ({ tag, options, args })

  it('makes the component on its first render, and its selector without a target when it is read', () => {
    const real = Object.assign(() => 'real', { toString: () => '.real' })
    const make = vi.fn(() => real)
    const styled = createLazyStyled(make, define('div')) as unknown as typeof real
    expect('_styles' in styled).toBe(true)
    expect(make).not.toHaveBeenCalled()
    expect(styled()).toBe('real')
    expect(String(styled)).toBe('.real')
    expect(make).toHaveBeenCalledTimes(1)
  })

  it('gives its statics from the definition, and makes nothing when they are read', () => {
    const make = vi.fn(() => () => 1)
    const filter = (prop: string) => prop !== 'x'
    const styled = createLazyStyled(
      make,
      define('div', { name: 'Card', target: 'card', shouldForwardProp: filter }, { margin: 0 }, [
        { color: 'red' },
      ])
    ) as unknown as Record<string, unknown>
    expect(styled._tag).toBe('div')
    expect(styled._target).toBe('card')
    expect(styled._shouldForwardProp).toBe(filter)
    expect(styled._styles).toEqual([{ label: 'card-root' }, { margin: 0 }, { color: 'red' }])
    expect(styled._styles).toBe(styled._styles)
    expect(make).not.toHaveBeenCalled()
  })

  it('gives, for a component it wraps, the tag and the filter of that, the targets joined and the styles after its own', () => {
    const filter = () => true
    const inner = Object.assign(() => 1, {
      _styles: [{ label: 'inner' }, { margin: 0 }],
      _tag: 'span',
      _shouldForwardProp: filter,
      _target: 'in',
    })
    const outer = createLazyStyled(
      () => () => 1,
      define(inner, { target: 'out' }, { padding: 0 })
    ) as unknown as Record<string, unknown>
    expect(outer._tag).toBe('span')
    expect(outer._shouldForwardProp).toBe(filter)
    expect(outer._target).toBe('in out')
    expect(outer._styles).toEqual([{ label: 'inner' }, { margin: 0 }, { padding: 0 }])
    const own = () => false
    const again = createLazyStyled(
      () => () => 1,
      define(outer, { shouldForwardProp: own })
    ) as unknown as Record<string, unknown>
    expect([again._tag, again._shouldForwardProp, again._target]).toEqual(['span', own, 'in out'])
    expect(again._styles).toEqual(outer._styles)
  })

  it('gives its mapProps from the definition, composed with the one of a component it wraps, outer first, and makes nothing', () => {
    const make = vi.fn(() => () => 1)
    const outer = (props: { n: string }) => ({ n: `${props.n}o` })
    const inner = (props: { n: string }) => ({ n: `${props.n}i` })
    const base = createLazyStyled(make, define('div', { mapProps: inner })) as unknown as Record<
      string,
      unknown
    >
    expect(base._mapProps).toBe(inner)
    const wrapped = createLazyStyled(make, define(base, { mapProps: outer })) as unknown as Record<
      string,
      unknown
    >
    expect((wrapped._mapProps as (props: { n: string }) => object)({ n: '' })).toEqual({ n: 'oi' })
    const same = createLazyStyled(make, define(base)) as unknown as Record<string, unknown>
    expect(same._mapProps).toBe(inner)
    expect(make).not.toHaveBeenCalled()
  })

  it('has no target, filter or label when it was given none, and reads a template as one style', () => {
    const styled = createLazyStyled(
      () => () => 1,
      define('p', undefined, Object.assign(['color: red;'], { raw: ['color: red;'] }))
    ) as unknown as Record<string, unknown>
    expect([styled._target, styled._shouldForwardProp, styled._mapProps]).toEqual([
      undefined,
      undefined,
      undefined,
    ])
    expect(styled._styles).toHaveLength(1)
  })

  it('holds its definition, which nothing else has', () => {
    const definition = define('i', { target: 'card' })
    expect(readStyledDefinition(createLazyStyled(() => () => 1, definition))).toBe(definition)
    expect(readStyledDefinition(() => null)).toBeUndefined()
    expect(readStyledDefinition(undefined)).toBeUndefined()
  })

  it('is the selector of its target with no engine, and makes the real component without one', () => {
    const make = vi.fn(() => Object.assign(() => 1, { toString: () => '.made' }))
    const withTarget = createLazyStyled(make, define('div', { target: 'my card' }))
    expect(`${withTarget}`).toBe('.my.card')
    expect(make).not.toHaveBeenCalled()
    expect(`${createLazyStyled(make, define('div'))}`).toBe('.made')
    expect(make).toHaveBeenCalledTimes(1)
  })
})
