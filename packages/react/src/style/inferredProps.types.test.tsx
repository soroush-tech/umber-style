// The props of a styled component inferred from the annotation of a function style, in the arguments and
// in a template, with `theme` left out, and where they are not inferred. `pnpm typecheck` compiles this
// file with the default and with the strict style types; the run checks that each style reads the props
// given to the element.
import { render } from '@testing-library/react'
import { createCache, createMemorySheet, defineTheme } from '@umber-style/core'
import type { ComponentProps } from 'react'
import { expectTypeOf } from 'vitest'
import { createStyle } from './createStyle'
import type { ThemeRefs } from '../types'

const theme = defineTheme({ palette: { a: '#0000ff', b: '#ff0000' }, space: [0, 4, 8] })
type AppTheme = typeof theme

function setup() {
  const sheet = createMemorySheet()
  const style = createStyle(theme, { prefix: 'i', cache: createCache({ prefix: 'i', sheet }) })
  return { ...style, readRules: () => sheet.rules.join('') }
}

describe('the props of an annotated function style', () => {
  it('are the component props, with theme left out', () => {
    const { styled, readRules } = setup()
    const A = styled('button')(
      ({ theme: view, tone = 'a' }: { theme: ThemeRefs<AppTheme>; tone?: 'a' | 'b' }) => ({
        color: view.palette[tone],
      })
    )
    expectTypeOf<ComponentProps<typeof A>['tone']>().toEqualTypeOf<'a' | 'b' | undefined>()
    expectTypeOf<ComponentProps<typeof A>>().not.toHaveProperty('theme')
    render(<A tone="b" type="button" />)
    // @ts-expect-error a prop of the component's own takes its values only
    const wrong = <A tone="c" />
    expect(wrong.type).toBe(A)
    expect(readRules()).toContain('{color:var(--i-palette-b);}')
  })

  it('keep a required prop required', () => {
    const { styled } = setup()
    const Gap = styled('div')(({ size }: { size: 0 | 1 | 2 }) => ({ gap: size * 4 }))
    render(<Gap size={2} />)
    // @ts-expect-error `size` is required
    const missing = <Gap />
    expect(missing.type).toBe(Gap)
  })

  it('check theme against the references: the real theme is an error', () => {
    const { styled } = setup()
    // Never rendered: the mistake is the point.
    // @ts-expect-error a token of the theme is a reference in a style function, not its number
    styled('div')(({ theme: real }: { theme: AppTheme }) => ({ margin: real.space[1] }))
    expect(styled.div({})).toBeTypeOf('function')
  })

  it('are inferred after an object style, and a function with no annotation infers none', () => {
    const { styled, readRules } = setup()
    const Box = styled('div')({ display: 'flex' }, ({ isWide }: { isWide?: boolean }) => ({
      width: isWide ? '100%' : 'auto',
    }))
    const Plain = styled('p')(({ theme: view, id }) => {
      expectTypeOf(id).toEqualTypeOf<string | undefined>()
      return { margin: view.space[1] }
    })
    expectTypeOf<ComponentProps<typeof Box>['isWide']>().toEqualTypeOf<boolean | undefined>()
    const Bare = styled('p')({})
    expectTypeOf<ComponentProps<typeof Plain>>().toEqualTypeOf<ComponentProps<typeof Bare>>()
    render(
      <>
        <Box isWide />
        <Plain id="p" />
      </>
    )
    // @ts-expect-error a boolean prop takes no number
    const wrong = <Box isWide={1} />
    expect(wrong.type).toBe(Box)
    expect(readRules()).toContain('{width:100%;}')
  })

  it('are those of the annotation that holds the others where several are annotated', () => {
    const { styled, readRules } = setup()
    const Two = styled('div')(
      ({ tone }: { tone?: 'a' | 'b' }) => ({ order: tone === 'a' ? 1 : 2 }),
      ({ size }: { tone?: 'a' | 'b'; size?: number }) => ({ zIndex: size ?? 0 })
    )
    render(<Two tone="a" size={3} />)
    expectTypeOf<ComponentProps<typeof Two>['size']>().toEqualTypeOf<number | undefined>()
    // Never rendered: the mistake is the point. Neither annotation holds the other: the first one gives
    // the props, and the second names none of them.
    styled('div')(
      ({ tone }: { tone?: 'a' | 'b' }) => ({ order: tone === 'a' ? 1 : 2 }),
      // @ts-expect-error the props are those of the first annotation, which has no `size`
      ({ size }: { size?: number }) => ({ zIndex: size ?? 0 })
    )
    expect(readRules()).toContain('{order:1;z-index:3;}')
  })

  it('are the type argument where one is given, as before', () => {
    const { styled } = setup()
    const Note = styled('p')<{ tone?: 'info' | 'danger' }>(({ theme: view, tone }) => {
      expectTypeOf(tone).toEqualTypeOf<'info' | 'danger' | undefined>()
      return { margin: view.space[1] }
    })
    render(<Note tone="info" />)
    const Themed = styled('p')<{ theme?: object; tone?: string }>({})
    // @ts-expect-error `theme` is not a prop of the component, even in a type argument
    const themed = <Themed theme={{}} tone="x" />
    expect(themed.type).toBe(Themed)
  })
})

describe('the props of an annotated function in a template', () => {
  it('are the component props, and theme can be annotated', () => {
    const { styled, readRules } = setup()
    const H = styled.h1`
      opacity: ${({ isMuted }: { isMuted?: boolean }) => (isMuted ? 0.5 : 1)};
      color: ${({ theme: view }: { theme: ThemeRefs<AppTheme> }) => view.palette.a};
    `
    expectTypeOf<ComponentProps<typeof H>['isMuted']>().toEqualTypeOf<boolean | undefined>()
    render(<H isMuted>x</H>)
    // @ts-expect-error a boolean prop takes no number
    const wrong = <H isMuted={1} />
    expect(wrong.type).toBe(H)
    expect(readRules()).toContain('opacity:0.5;color:var(--i-palette-a);')
  })

  it('are not inferred from a template with a styled component in it, with or without a type argument', () => {
    const { styled, readRules } = setup()
    const Other = styled.span({ color: 'red' })
    const Parent = styled.div`
      ${Other} {
        margin: 0;
      }
    `
    const Bare = styled.div({})
    expectTypeOf<ComponentProps<typeof Parent>>().toEqualTypeOf<ComponentProps<typeof Bare>>()
    const Typed = styled.div<{ isOpen?: boolean }>`
      ${Other} {
        display: ${({ isOpen }) => (isOpen ? 'block' : 'none')};
      }
    `
    // Never rendered: the mistake is the point.
    // @ts-expect-error with a styled component in it, an annotated function of a template needs the type argument
    expect(styled.div`
      ${Other} {
        margin: ${({ isWide }: { isWide?: boolean }) => (isWide ? 0 : 1)};
      }
    `).toBeTypeOf('function')
    const Given = styled.div<{ isOpen?: boolean }>`
      display: ${({ isOpen }) => (isOpen ? 'block' : 'none')};
    `
    render(
      <>
        <Parent />
        <Typed isOpen />
        <Given isOpen={false} />
      </>
    )
    expect(readRules()).toContain('{display:none;}')
  })
})
