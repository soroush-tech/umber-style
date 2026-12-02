// What a style function sees of the theme on the web: references, with the raw keys as they are. `pnpm
// typecheck` compiles this file; the run checks that each reference is what the engine writes.
import { render } from '@testing-library/react'
import { createCache, createMemorySheet, defineTheme, val } from '@umber-style/core'
import { useContext } from 'react'
import { expectTypeOf } from 'vitest'
import { multiply } from '../index'
import { createStyle } from './createStyle'
import type { CreateStyled, GlobalStyles, Interpolation, Theme, ThemeRefs } from '../types'

type Ref = `var(--${string})`

const theme = defineTheme({
  palette: { primary: '#0000ff' },
  space: [0, 4, 8],
  breakpoints: ['40em'],
  zIndex: val({ modal: 10 }),
})
type AppTheme = typeof theme

function setup() {
  const sheet = createMemorySheet()
  const style = createStyle(theme, { prefix: 'r', cache: createCache({ prefix: 'r', sheet }) })
  return { ...style, sheet }
}

describe('the theme of a style function', () => {
  it('is references in styled, in a function and in a template', () => {
    const { styled, sheet } = setup()
    const Box = styled('div')(({ theme: view }) => {
      expectTypeOf(view.palette.primary).toEqualTypeOf<Ref>()
      expectTypeOf(view.space).toEqualTypeOf<Ref[]>()
      expectTypeOf(view.breakpoints).toEqualTypeOf<string[]>()
      expectTypeOf(view.zIndex.modal).toEqualTypeOf<number>()
      return { color: view.palette.primary, zIndex: view.zIndex.modal }
    })
    // Never rendered: the mistake is the point.
    styled('div')(({ theme: view }) => ({
      // @ts-expect-error a reference is not a number: it cannot be multiplied
      margin: view.space[1] * 2,
    }))
    expect(styled.span`
      color: ${({ theme: view }) => {
        expectTypeOf(view.palette.primary).toEqualTypeOf<Ref>()
        // @ts-expect-error a reference is not a number: it cannot be multiplied
        return view.space[1] * 2
      }};
    `).toBeTypeOf('function')
    render(<Box />)
    expect(sheet.rules.join('')).toContain('color:var(--r-palette-primary)')
  })

  it('is references in a sheet made from a function, and in keyframes', () => {
    const { StyleSheet, keyframes } = setup()
    StyleSheet.create((view) => {
      expectTypeOf(view.space[1]).toEqualTypeOf<Ref>()
      // @ts-expect-error a reference is not a number: it cannot be multiplied
      return { box: { margin: view.space[1] * 2 } }
    })
    keyframes((view) => {
      expectTypeOf(view.space[1]).toEqualTypeOf<Ref>()
      // @ts-expect-error a reference is not a number: it cannot be multiplied
      return { from: { margin: view.space[1] * 2 } }
    })
    expect(keyframes`
      from { margin: ${({ theme: view }) => {
        expectTypeOf(view.space[1]).toEqualTypeOf<Ref>()
        // @ts-expect-error a reference is not a number: it cannot be multiplied
        return view.space[1] * 2
      }}; }
    `).toMatch(/^keyframes-/)
    expect(keyframes({ from: { margin: 0 }, to: { margin: 1 } })).toMatch(/^keyframes-/)
  })

  it('is references in global styles and in Global, and the real theme where JavaScript needs it', () => {
    const { globalStyles, Global, useTheme, ThemeContext } = setup()
    globalStyles((view) => {
      expectTypeOf(view.space[1]).toEqualTypeOf<Ref>()
      // @ts-expect-error a reference is not a number: it cannot be multiplied
      return { body: { margin: view.space[1] * 2 } }
    })
    expect(globalStyles`
      body { margin: ${({ theme: view }) => {
        expectTypeOf(view.space[1]).toEqualTypeOf<Ref>()
        // @ts-expect-error a reference is not a number: it cannot be multiplied
        return view.space[1] * 2
      }}; }
    `).toBeDefined()
    const handle = globalStyles({ body: { margin: 0 } })
    expectTypeOf(handle).toEqualTypeOf<GlobalStyles<ThemeRefs<AppTheme>>>()
    const Page = () => {
      expectTypeOf(useTheme().space).toEqualTypeOf<number[]>()
      expectTypeOf(useContext(ThemeContext)).toEqualTypeOf<AppTheme | undefined>()
      return (
        <Global
          styles={(view) => {
            expectTypeOf(view.space[1]).toEqualTypeOf<Ref>()
            // @ts-expect-error a reference is not a number: it cannot be multiplied
            return { body: { margin: view.space[1] * 2 } }
          }}
        />
      )
    }
    expect(Page).toBeTypeOf('function')
  })

  it('is real in useTheme, withTheme and themeClass', () => {
    const { withTheme, themeClass } = setup()
    const Card = (props: { theme: AppTheme }) => <i>{props.theme.space[1] * 2}</i>
    expect(withTheme(Card)).toBeTypeOf('function')
    // @ts-expect-error a component that wants the references does not take the real theme
    withTheme((props: { theme: ThemeRefs<AppTheme> }) => <i>{props.theme.space[1]}</i>)
    expect(themeClass({ palette: { primary: '#ff0000' } })).toBeTypeOf('string')
  })

  it('is what Interpolation and CreateStyled default to', () => {
    const { styled } = setup()
    expectTypeOf<Interpolation<object>>().toEqualTypeOf<Interpolation<object, ThemeRefs<Theme>>>()
    expectTypeOf<CreateStyled>().toEqualTypeOf<CreateStyled<ThemeRefs<Theme>>>()
    const made: CreateStyled<ThemeRefs<AppTheme>> = styled
    expect(made).toBe(styled)
  })

  it('compiles the examples of docs/typed-styles.md and docs/themes.md', () => {
    const { styled } = setup()
    const Box = styled('div')(({ theme: view }) => ({
      color: view.palette.primary, // `var(--${string})`
      zIndex: view.zIndex.modal, // number: val keeps the real type
      padding: view.space[1], // a reference: good where a length goes
      // @ts-expect-error a reference is not a number: it cannot be multiplied
      margin: view.space[1] * 2,
      maxWidth: view.breakpoints[0], // string: breakpoints keep their real type
      paddingBlock: multiply(view.space[1], 2), // calc(var(--space-1) * 2)
    }))
    const Card = styled('div')(({ theme: view }) => ({
      padding: view.space[2], // a reference: good where a length goes
      margin: multiply(view.space[1], 2), // calc(var(--space-1) * 2)
      maxWidth: view.breakpoints[0], // breakpoints keep their type
    }))
    expect([Box, Card]).toHaveLength(2)
  })
})
