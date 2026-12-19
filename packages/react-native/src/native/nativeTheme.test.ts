// The type tests of the converted theme: `pnpm typecheck` compiles this file.
import type { SharedLengthNumber } from '@umber-style/core'
import { expectTypeOf } from 'vitest'
import { readMediaQuery } from '../window'
import { DEFAULT_LENGTH_KEYS, toNativeTheme, type NativeTheme } from './nativeTheme'

const convert = <T extends object>(theme: T) => toNativeTheme(theme, DEFAULT_LENGTH_KEYS, 16)

describe('toNativeTheme', () => {
  it('turns the lengths under the length keys into numbers, in arrays and objects at any depth', () => {
    expect(
      convert({
        space: ['0px', '4px', '8px', '0', '-2px', '1.5px', '.5rem'],
        sizes: { icon: { small: '16px', large: '2rem' }, full: '100%', fit: 'auto' },
        radii: { sm: '2px', md: 4 },
        fontSizes: ['12px', '1rem'],
        borderWidths: { thin: '1px' },
      })
    ).toEqual({
      space: [0, 4, 8, 0, -2, 1.5, 8],
      sizes: { icon: { small: 16, large: 32 }, full: '100%', fit: 'auto' },
      radii: { sm: 2, md: 4 },
      fontSizes: [12, 16],
      borderWidths: { thin: 1 },
    })
  })

  it('leaves the other keys alone: colours, line heights, and breakpoints with their helpers', () => {
    const breakpoints = Object.defineProperty(['40em', '64em'], 'up', {
      value: (key: string) => `(min-width: ${key})`,
    })
    const palette = { primary: '#1b5fd1' }
    const lineHeights = { body: '1.5', tight: '1.2' }
    const native = convert({ palette, lineHeights, breakpoints, space: ['8px'] })
    expect(native.breakpoints).toBe(breakpoints)
    expect(native.palette).toBe(palette)
    expect(native.lineHeights).toBe(lineHeights)
    expect(native.space).toEqual([8])
  })

  it('turns a whole px or rem string into a number under any key, at any depth, and no other string', () => {
    const theme = {
      letterSpacings: { tight: '-0.5px', wide: '.1rem' },
      icon: { size: [' 12PX ', '1rem'], label: '12', unit: '12pt', percent: '50%' },
      title: '24px',
      lineHeights: { tight: '20px', body: '1.5' },
    }
    expect(convert(theme)).toEqual({
      letterSpacings: { tight: -0.5, wide: 1.6 },
      icon: { size: [12, 16], label: '12', unit: '12pt', percent: '50%' },
      title: 24,
      lineHeights: { tight: 20, body: '1.5' },
    })
  })

  it('keeps the helper of a breakpoints array whose strings are lengths, and what a breakpoint query reads', () => {
    const breakpoints = Object.defineProperty(['640px', '1024px'], 'up', {
      value: (key: string) => `(min-width: ${key})`,
    })
    const native = convert({ breakpoints }).breakpoints as unknown as number[] & {
      up(key: number): string
    }
    expect(native).toEqual([640, 1024])
    const query = readMediaQuery(native.up(native[0]))
    expect(query.problem).toBeUndefined()
    const window = { width: 700, height: 800, colorScheme: 'light', isReducedMotion: false }
    expect(query.matches(window, 16)).toBe(true)
    expect(query.matches({ ...window, width: 600 }, 16)).toBe(false)
    expect(breakpoints).toEqual(['640px', '1024px'])
  })

  it('returns the theme itself, and each part itself, when there is nothing to convert', () => {
    const theme = { space: [0, 4, '50%'], radii: { round: '9999%' }, palette: { text: '#000' } }
    expect(convert(theme)).toBe(theme)
    const sizes = { icon: 16 }
    expect(convert({ space: ['8px'], sizes }).sizes).toBe(sizes)
  })

  it('keeps the other members of an array, a class instance, a function and a non-enumerable helper of the theme', () => {
    const space = Object.assign(['0px', '4px'], { small: '4px' })
    const when = new Date(0)
    const scale = (value: number) => value * 4
    const theme = Object.defineProperty({ space, sizes: { when, scale } }, 'helper', {
      value: 'kept',
    })
    const native = convert(theme)
    expect(native.space).toEqual(Object.assign([0, 4], { small: 4 }))
    expect(Array.isArray(native.space)).toBe(true)
    expect(native.sizes.when).toBe(when)
    expect(native.sizes.scale).toBe(scale)
    expect((native as unknown as { helper: string }).helper).toBe('kept')
    expect(space[1]).toBe('4px')
  })

  it('takes other length keys and another base for rem', () => {
    const theme = { space: ['8px', '4'], lineHeights: { body: '1.5rem', tight: '20' } }
    expect(toNativeTheme(theme, ['lineHeights'], 10)).toEqual({
      space: [8, '4'],
      lineHeights: { body: 15, tight: 20 },
    })
  })
})

describe('the type of a converted theme', () => {
  it('is a number for a length literal and for a wide string under a length key, and the rest as it was', () => {
    const theme = {
      space: ['0px', '4px', '1rem', '8'] as const,
      sizes: { full: '100%', fit: 'auto', icon: '16px' } as const,
      radii: { sm: '2px' },
      fontSizes: [12, 14],
      borderWidths: { thin: 1, scale: (value: number) => value },
      palette: { primary: '#1b5fd1' },
      lineHeights: { tight: '20px' } as const,
      letterSpacings: { tight: '-0.5px' } as const,
    }
    type Native = NativeTheme<typeof theme>
    expectTypeOf<Native['space']>().toEqualTypeOf<readonly [number, number, number, number]>()
    expectTypeOf<Native['sizes']>().toEqualTypeOf<{
      readonly full: '100%'
      readonly fit: 'auto'
      readonly icon: number
    }>()
    expectTypeOf<Native['radii']>().toEqualTypeOf<{ sm: number }>()
    expectTypeOf<Native['fontSizes']>().toEqualTypeOf<number[]>()
    expectTypeOf<Native['borderWidths']['scale']>().toEqualTypeOf<(value: number) => number>()
    expectTypeOf<Native['palette']>().toEqualTypeOf<{ primary: string }>()
    // Outside the length keys a value with a unit is a number marked as a length (#215).
    expectTypeOf<Native['lineHeights']>().toEqualTypeOf<{ readonly tight: SharedLengthNumber }>()
    expectTypeOf<Native['letterSpacings']>().toEqualTypeOf<{
      readonly tight: SharedLengthNumber
    }>()
    expectTypeOf(convert(theme).space).toEqualTypeOf<readonly [number, number, number, number]>()
  })

  it('keeps an optional key optional', () => {
    expectTypeOf<NativeTheme<{ space?: string[] }>>().toEqualTypeOf<{
      space?: number[]
    }>()
  })
})
