import type { MarkedValue } from '@umber-style/core'
import { dir } from './dir'
import { keep } from './keep'
import { transformNativeStyle } from './nativeFlips'
import { readSwitches } from './switches'

const ON = readSwitches({})

describe('transformNativeStyle', () => {
  it('flips what the platform does not mirror under rtl', () => {
    const style = {
      transform: [{ translateX: 8 }, { rotate: '10deg' }, { translate: [4, 2] }, 'x'],
      shadowOffset: { width: 3, height: 5 },
      textShadowOffset: { width: -2, height: 1 },
      textAlign: 'left',
    }
    expect(transformNativeStyle(style, 'rtl', ON)).toEqual({
      transform: [{ translateX: -8 }, { rotate: '10deg' }, { translate: [-4, 2] }, 'x'],
      shadowOffset: { width: -3, height: 5 },
      textShadowOffset: { width: 2, height: 1 },
      textAlign: 'right',
    })
    expect(transformNativeStyle({ textAlign: 'right' }, 'rtl', ON)).toEqual({ textAlign: 'left' })
  })

  it('flips lengths as strings and a transform written as a string', () => {
    expect(
      transformNativeStyle(
        { transform: [{ translateX: '10%' }, { translateX: '-5%' }, { translateX: 'auto' }] },
        'rtl',
        ON
      )
    ).toEqual({ transform: [{ translateX: '-10%' }, { translateX: '5%' }, { translateX: 'auto' }] })
    expect(transformNativeStyle({ transform: 'translateX(4px) scale(2)' }, 'rtl', ON)).toEqual({
      transform: 'translateX(-4px) scale(2)',
    })
  })

  it('flips a string with a plus sign as it flips the number', () => {
    expect(transformNativeStyle({ shadowOffset: { width: '+3px', height: 1 } }, 'rtl', ON)).toEqual(
      { shadowOffset: { width: '-3px', height: 1 } }
    )
    expect(transformNativeStyle({ transform: [{ translateX: '+10%' }] }, 'rtl', ON)).toEqual({
      transform: [{ translateX: '-10%' }],
    })
  })

  it('keeps a zero a zero', () => {
    const flipped = transformNativeStyle({ shadowOffset: { width: 0, height: 2 } }, 'rtl', ON)
    expect(Object.is((flipped.shadowOffset as { width: number }).width, 0)).toBe(true)
  })

  it('never touches layout, and leaves other alignments and shapes as they are', () => {
    const style = {
      marginLeft: 4,
      paddingRight: 2,
      left: 1,
      right: 3,
      borderLeftWidth: 1,
      borderTopLeftRadius: 4,
      flexDirection: 'row',
      textAlign: 'center',
      transform: [{ scale: 2 }],
      shadowOffset: { height: 2 },
    }
    expect(transformNativeStyle(style, 'rtl', ON)).toEqual(style)
    expect(transformNativeStyle({ transform: 7, shadowOffset: 3 }, 'rtl', ON)).toEqual({
      transform: 7,
      shadowOffset: 3,
    })
    expect(transformNativeStyle({ transform: [null] }, 'rtl', ON)).toEqual({ transform: [null] })
  })

  it('gives the same object back when nothing changes, and flips nothing under ltr', () => {
    const style = { marginLeft: 4, transform: [{ scale: 2 }] }
    expect(transformNativeStyle(style, 'rtl', ON)).toBe(style)
    const flippable = { textAlign: 'left', transform: [{ translateX: 8 }] }
    expect(transformNativeStyle(flippable, 'ltr', ON)).toBe(flippable)
  })

  it('has a switch for each kind', () => {
    const style = {
      transform: [{ translateX: 8 }],
      shadowOffset: { width: 3, height: 5 },
      textShadowOffset: { width: 2, height: 1 },
      textAlign: 'left',
    }
    const only = (key: string) =>
      readSwitches({
        translateX: false,
        boxShadow: false,
        textShadow: false,
        textAlign: false,
        [key]: true,
      })
    expect(transformNativeStyle(style, 'rtl', only('translateX'))).toEqual({
      ...style,
      transform: [{ translateX: -8 }],
    })
    expect(transformNativeStyle(style, 'rtl', only('boxShadow'))).toEqual({
      ...style,
      shadowOffset: { width: -3, height: 5 },
    })
    expect(transformNativeStyle(style, 'rtl', only('textShadow'))).toEqual({
      ...style,
      textShadowOffset: { width: -2, height: 1 },
    })
    expect(transformNativeStyle(style, 'rtl', only('textAlign'))).toEqual({
      ...style,
      textAlign: 'right',
    })
    expect(transformNativeStyle(style, 'rtl', readSwitches({ textAlign: false }))).toEqual({
      ...style,
      transform: [{ translateX: -8 }],
      shadowOffset: { width: -3, height: 5 },
      textShadowOffset: { width: -2, height: 1 },
    })
  })

  it('writes each side of dir() for its direction, on any property, and never flips it', () => {
    const style = { marginTop: dir({ ltr: 2, rtl: 4 }), marginLeft: dir({ rtl: 6 }), top: 1 }
    expect(transformNativeStyle(style, 'ltr', ON)).toEqual({ marginTop: 2, top: 1 })
    expect(transformNativeStyle(style, 'rtl', ON)).toEqual({ marginTop: 4, marginLeft: 6, top: 1 })
    const given = { textAlign: dir({ ltr: 'left', rtl: 'left' }), shadowOffset: dir({ rtl: 1 }) }
    expect(transformNativeStyle(given, 'rtl', ON)).toEqual({ textAlign: 'left', shadowOffset: 1 })
  })

  it('writes the value of keep() in both directions, and never flips it', () => {
    const style = { textAlign: keep('left'), shadowOffset: keep(1), top: 1 }
    expect(transformNativeStyle(style, 'ltr', ON)).toEqual({
      textAlign: 'left',
      shadowOffset: 1,
      top: 1,
    })
    expect(transformNativeStyle(style, 'rtl', ON)).toEqual({
      textAlign: 'left',
      shadowOffset: 1,
      top: 1,
    })
  })

  it('leaves a transform list of keep() as it is under rtl, and flips a plain one', () => {
    const list = [{ translateX: 8 }, { scaleX: 2 }]
    expect(transformNativeStyle({ transform: keep(list) }, 'rtl', ON)).toEqual({ transform: list })
    expect(transformNativeStyle({ transform: list }, 'rtl', ON)).toEqual({
      transform: [{ translateX: -8 }, { scaleX: 2 }],
    })
  })

  it('gives the marked values their own native, which resolves them alone', () => {
    const handlers = [dir({ rtl: 4 }), keep(0)].map((value) => {
      const { handler } = value as unknown as MarkedValue
      return handler as unknown as { native(style: object, context: { dir: 'rtl' }): object }
    })
    for (const handler of handlers) {
      expect(handler.native({ top: dir({ rtl: 4 }), textAlign: 'left' }, { dir: 'rtl' })).toEqual({
        top: 4,
        textAlign: 'left',
      })
    }
  })

  it('leaves a plain textAlign that the platform swaps itself, and swaps a side of dir() or keep() for it', () => {
    const plain = { textAlign: 'left' }
    expect(transformNativeStyle(plain, 'rtl', ON, true)).toBe(plain)
    const sides = [keep('left'), keep('right'), dir({ rtl: 'right' }), keep('center')]
    expect(sides.map((textAlign) => transformNativeStyle({ textAlign }, 'rtl', ON, true))).toEqual([
      { textAlign: 'right' },
      { textAlign: 'left' },
      { textAlign: 'left' },
      { textAlign: 'center' },
    ])
    expect(transformNativeStyle({ textAlign: dir({ ltr: 'left' }) }, 'rtl', ON, true)).toEqual({})
    expect(transformNativeStyle({ textAlign: keep('left') }, 'ltr', ON, true)).toEqual(plain)
    const shadow = { shadowOffset: { width: 3, height: 1 } }
    expect(transformNativeStyle(shadow, 'rtl', ON, true)).toEqual({
      shadowOffset: { width: -3, height: 1 },
    })
  })

  it('resolves dir() and keep() and flips nothing with no switches', () => {
    const style = { marginTop: dir({ rtl: 4 }), left: keep(0), textAlign: 'left' }
    expect(transformNativeStyle(style, 'rtl')).toEqual({ marginTop: 4, left: 0, textAlign: 'left' })
    const plain = { textAlign: 'left' }
    expect(transformNativeStyle(plain, 'rtl')).toBe(plain)
  })

  it('does not take an object that only looks like dir() for it', () => {
    const style = { shadowOffset: { mark: 'other', values: {} }, transform: { mark: 'dir' } }
    expect(transformNativeStyle(style, 'rtl', ON)).toBe(style)
    const plain = { transform: null, textAlign: undefined }
    expect(transformNativeStyle(plain, 'rtl', ON)).toBe(plain)
  })

  it('resolves dir() and keep() as a value of a transform item, and flips the others', () => {
    const style = {
      transform: [
        { translateX: dir({ ltr: 8, rtl: -8 }) },
        { translateY: keep(2) },
        { translateX: keep(3) },
        { translateX: 5 },
      ],
    }
    expect(transformNativeStyle(style, 'ltr', ON)).toEqual({
      transform: [{ translateX: 8 }, { translateY: 2 }, { translateX: 3 }, { translateX: 5 }],
    })
    expect(transformNativeStyle(style, 'rtl', ON)).toEqual({
      transform: [{ translateX: -8 }, { translateY: 2 }, { translateX: 3 }, { translateX: -5 }],
    })
    expect(transformNativeStyle(style, 'rtl')).toEqual({
      transform: [{ translateX: -8 }, { translateY: 2 }, { translateX: 3 }, { translateX: 5 }],
    })
  })

  it('leaves out a key with no side, then an item with no key, then an empty list', () => {
    const style = {
      transform: [
        { translateX: dir({ rtl: 6 }) },
        { scale: 2, rotate: dir({ rtl: '1deg' }) },
        null,
      ],
      opacity: 1,
    }
    expect(transformNativeStyle(style, 'ltr', ON)).toEqual({
      transform: [{ scale: 2 }, null],
      opacity: 1,
    })
    const only = { transform: [{ translateX: dir({ rtl: 6 }) }], opacity: 1 }
    expect(transformNativeStyle(only, 'ltr', ON)).toStrictEqual({ opacity: 1 })
    expect(transformNativeStyle(only, 'rtl', ON)).toEqual({
      transform: [{ translateX: 6 }],
      opacity: 1,
    })
  })

  it('resolves dir() and keep() in a translate list, where a side left out is 0', () => {
    const style = { transform: [{ translate: [dir({ rtl: 6 }), 4] }] }
    expect(transformNativeStyle(style, 'ltr', ON)).toEqual({ transform: [{ translate: [0, 4] }] })
    expect(transformNativeStyle(style, 'rtl', ON)).toEqual({ transform: [{ translate: [6, 4] }] })
    const mixed = { transform: [{ translate: [8, dir({ ltr: 1, rtl: 2 })] }] }
    expect(transformNativeStyle(mixed, 'rtl', ON)).toEqual({ transform: [{ translate: [-8, 2] }] })
    const kept = { transform: [{ translate: [keep(8), 0] }] }
    expect(transformNativeStyle(kept, 'rtl', ON)).toEqual({ transform: [{ translate: [8, 0] }] })
  })

  it('resolves a dir() inside a kept list, and flips nothing of the list', () => {
    const style = { transform: keep([{ translateX: dir({ ltr: 1, rtl: 2 }) }, { translateX: 8 }]) }
    expect(transformNativeStyle(style, 'rtl', ON)).toEqual({
      transform: [{ translateX: 2 }, { translateX: 8 }],
    })
  })

  it('gives a list with no marked value back as it is', () => {
    const style = { transform: [{ translateX: 8 }, { translate: [1, 2] }, null, 'x'] }
    expect(transformNativeStyle(style, 'ltr', ON)).toBe(style)
    expect(transformNativeStyle(style, 'rtl')).toBe(style)
  })
})
