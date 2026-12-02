// What a style function sees of the theme through the Vue binding: references, with the raw keys as they
// are. `pnpm typecheck` compiles this file; the run checks that each reference is what the engine writes.
import { createApp, h } from 'vue'
import { createCache, createMemorySheet, defineTheme, val } from '@umber-style/core'
import { expectTypeOf } from 'vitest'
import { createStyle } from './createStyle'
import type { CreateStyled, GlobalStyles, Interpolation, Theme, ThemeRefs } from './types'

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

describe('the theme of a style function through the Vue binding', () => {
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
    createApp(() => h(Box)).mount(document.createElement('div'))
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

  it('is references in global styles and in Global, and the real theme in useTheme', () => {
    const { globalStyles, Global, useTheme } = setup()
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
    expectTypeOf(globalStyles({ body: { margin: 0 } })).toEqualTypeOf<
      GlobalStyles<ThemeRefs<AppTheme>>
    >()
    const read = () => {
      expectTypeOf(useTheme().value.space).toEqualTypeOf<number[]>()
    }
    expect(read).toBeTypeOf('function')
    h(Global, {
      styles: (view: ThemeRefs<AppTheme>) => {
        expectTypeOf(view.space[1]).toEqualTypeOf<Ref>()
        return { body: { margin: 0 } }
      },
    })
  })

  it('is what Interpolation and CreateStyled default to', () => {
    const { styled } = setup()
    expectTypeOf<Interpolation>().toEqualTypeOf<
      Interpolation<Record<string, unknown>, ThemeRefs<Theme>>
    >()
    expectTypeOf<CreateStyled>().toEqualTypeOf<CreateStyled<ThemeRefs<Theme>>>()
    const made: CreateStyled<ThemeRefs<AppTheme>> = styled
    expect(made).toBe(styled)
  })
})
