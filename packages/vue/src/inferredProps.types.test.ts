// A function style whose parameter is annotated, through the Vue binding: it reads the attributes it names
// with their types, and `theme`, checked against the references. The component still takes any attribute.
// `pnpm typecheck` compiles this file; the run checks that each style reads the attributes it is given.
import { createApp, h } from 'vue'
import { createCache, createMemorySheet, defineTheme } from '@umber-style/core'
import type { ThemeRefs } from './types'
import { createStyle } from './createStyle'

const theme = defineTheme({ palette: { a: '#0000ff', b: '#ff0000' }, space: [0, 4, 8] })
type AppTheme = typeof theme

function setup() {
  const sheet = createMemorySheet()
  const style = createStyle(theme, { prefix: 'i', cache: createCache({ prefix: 'i', sheet }) })
  return { ...style, readRules: () => sheet.rules.join('') }
}

describe('an annotated function style through the Vue binding', () => {
  it('reads the attributes it names, a required one too, and theme as references', () => {
    const { styled, readRules } = setup()
    const Gap = styled('div')(
      ({
        theme: view,
        size,
        tone = 'a',
      }: {
        theme: ThemeRefs<AppTheme>
        size: 0 | 1 | 2
        tone?: 'a' | 'b'
      }) => ({ gap: size * 4, color: view.palette[tone] })
    )
    const H = styled.h1`
      opacity: ${({ isMuted }: { isMuted?: boolean }) => (isMuted ? 0.5 : 1)};
    `
    createApp(() => [h(Gap, { size: 2, tone: 'b' }), h(H, { isMuted: true })]).mount(
      document.createElement('div')
    )
    const rules = readRules()
    expect(rules).toContain('gap:8px;color:var(--i-palette-b);')
    expect(rules).toContain('opacity:0.5;')
  })

  it('is an error where theme is annotated with the real theme', () => {
    const { styled } = setup()
    // Never rendered: the mistake is the point.
    // @ts-expect-error a token of the theme is a reference in a style function, not its number
    styled('div')(({ theme: real }: { theme: AppTheme }) => ({ margin: real.space[1] }))
    expect(styled.div({})).toBeTypeOf('function')
  })

  it('takes a template with a styled component in it', () => {
    const { styled, readRules } = setup()
    const Other = styled.span({ color: 'red' })
    const Parent = styled.div`
      ${Other} {
        display: ${({ isOpen }) => (isOpen ? 'block' : 'none')};
      }
    `
    createApp(() => h(Parent)).mount(document.createElement('div'))
    expect(readRules()).toContain('{display:none;}')
  })
})
