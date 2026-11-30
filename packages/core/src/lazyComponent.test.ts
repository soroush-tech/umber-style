import {
  createDeferredThemedSheet,
  createLazyFunction,
  createLazyStyled,
  defineLazyStatics,
} from './lazyComponent'
import { isThemedEntry, readThemedSource } from './themedEntry'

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
  it('makes the component on its first render, and the statics when they are read', () => {
    const real = Object.assign(() => 'real', {
      _styles: [{ margin: 0 }],
      _tag: 'div',
      _shouldForwardProp: undefined,
      _target: undefined,
      toString: () => '.real',
    })
    const make = vi.fn(() => real)
    const styled = createLazyStyled(make, undefined) as unknown as typeof real
    expect('_styles' in styled).toBe(true)
    expect(make).not.toHaveBeenCalled()
    expect(styled()).toBe('real')
    expect(styled._tag).toBe('div')
    expect(String(styled)).toBe('.real')
    expect(make).toHaveBeenCalledTimes(1)
  })

  it('is the selector of its target with no engine, and makes the real component without one', () => {
    const make = vi.fn(() => Object.assign(() => 1, { toString: () => '.made' }))
    const withTarget = createLazyStyled(make, 'my card')
    expect(`${withTarget}`).toBe('.my.card')
    expect(make).not.toHaveBeenCalled()
    expect(`${createLazyStyled(make, undefined)}`).toBe('.made')
    expect(make).toHaveBeenCalledTimes(1)
  })
})
