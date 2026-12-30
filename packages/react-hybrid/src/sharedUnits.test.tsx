import { render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { View } from 'react-native'
import { createCache, createMemorySheet } from '@umber-style/core'
import * as web from './index'
import * as native from '@umber-style/react-native'

/** A styled component as the one source uses it: it takes children. */
type Part = (props: { children?: ReactNode }) => ReactNode

/** The one source of a theme: the helpers of the platform that runs it. */
function createTheme(units: typeof web | typeof native) {
  return {
    motion: { duration: { slow: units.s(0.4), same: units.ms(400) } },
    angles: { quarter: units.turn(0.25), right: units.deg(90) },
  }
}

describe('s(), deg() and turn() in a theme and in a style, on the web and on React Native', () => {
  it('writes a time and an angle as text on the web, in a theme and in a rotation', () => {
    const theme = createTheme(web)
    expect(theme).toEqual({
      motion: { duration: { slow: '0.4s', same: '400ms' } },
      angles: { quarter: '0.25turn', right: '90deg' },
    })
    const sheet = createMemorySheet()
    const binding = web.createStyle(theme, {
      prefix: 'u',
      cache: createCache({ prefix: 'u', sheet }),
    })
    const Box = binding.styled('div')(({ theme: refs }) => ({
      transform: `rotate(${refs.angles.quarter})`,
      transitionDuration: refs.motion.duration.slow,
    })) as unknown as Part
    const Direct = binding.styled('div')({
      transform: `rotate(${web.deg(45)}) rotate(${web.turn(0.5)})`,
    }) as unknown as Part
    render(
      <>
        <Box>box</Box>
        <Direct>direct</Direct>
      </>
    )
    const css = sheet.rules.join('')
    expect(css).toContain('transform:rotate(var(--u-angles-quarter))')
    expect(css).toContain('transition-duration:var(--u-motion-duration-slow)')
    expect(css).toContain('transform:rotate(45deg) rotate(0.5turn)')
  })

  it('gives milliseconds and degrees on React Native, in a theme, in a style and in a rotation', () => {
    const theme = createTheme(native)
    expect(theme.motion.duration.slow).toBe(400)
    expect(theme.motion.duration.slow).toBe(theme.motion.duration.same)
    const binding = native.createStyle(theme)
    const Box = binding.styled(View as never)(({ theme: refs }) => ({
      transform: [{ rotate: refs.angles.quarter }, { skewX: native.deg(10) }],
    })) as unknown as Part
    const Direct = binding.styled(View as never)({
      transform: [{ rotate: native.deg(45) }, { rotate: native.turn(0.5) }],
    }) as unknown as Part
    render(
      <>
        <Box>box</Box>
        <Direct>direct</Direct>
      </>
    )
    const styleOf = (text: string) =>
      Object.assign(
        {},
        ...(JSON.parse(screen.getByText(text).getAttribute('data-style') as string) as object[])
      ) as Record<string, unknown>
    expect(styleOf('box')).toEqual({
      transform: [{ rotate: '90deg' }, { skewX: '10deg' }],
    })
    expect(styleOf('direct')).toEqual({ transform: [{ rotate: '45deg' }, { rotate: '180deg' }] })
  })
})

/** The one source of a theme with em, and of the arithmetic that keeps a unit. */
function createTypeTheme(units: typeof web | typeof native) {
  return {
    letterSpacings: { tight: units.em(-0.05), wide: units.multiply(units.em(0.05), 2) },
    angles: { half: units.multiply(units.deg(90), 2), back: units.negate(units.turn(0.25)) },
    motion: { duration: { slow: units.multiply(units.s(0.2), 2) } },
  }
}

describe('em() and the arithmetic that keeps a unit, on the web and on React Native', () => {
  it('writes em text in a theme and a style on the web', () => {
    const theme = createTypeTheme(web)
    expect(theme).toEqual({
      letterSpacings: { tight: '-0.05em', wide: '0.1em' },
      angles: { half: '180deg', back: '-0.25turn' },
      motion: { duration: { slow: '0.4s' } },
    })
    const sheet = createMemorySheet()
    const binding = web.createStyle(theme, {
      prefix: 'u',
      cache: createCache({ prefix: 'u', sheet }),
    })
    const Box = binding.styled('div')(({ theme: refs }) => ({
      letterSpacing: refs.letterSpacings.tight,
    })) as unknown as Part
    const Direct = binding.styled('div')({ letterSpacing: web.em(-0.05) }) as unknown as Part
    render(
      <>
        <Box>box</Box>
        <Direct>direct</Direct>
      </>
    )
    const css = sheet.rules.join('')
    expect(css).toContain('letter-spacing:var(--u-letter-spacings-tight)')
    expect(css).toContain('letter-spacing:-0.05em')
  })

  it('keeps em as text on React Native, and computes the rest', () => {
    expect(createTypeTheme(native)).toEqual({
      letterSpacings: { tight: '-0.05em', wide: '0.1em' },
      angles: { half: '180deg', back: '-90deg' },
      motion: { duration: { slow: 400 } },
    })
  })
})
