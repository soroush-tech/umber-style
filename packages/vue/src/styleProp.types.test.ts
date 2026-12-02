// The `style` attribute of a styled component, typed `StyleProp`: `pnpm typecheck` compiles this file.
import { expectTypeOf } from 'vitest'
import { h, useAttrs, type CSSProperties, type FunctionalComponent } from 'vue'
import { createStyle } from './createStyle'
import type { StyleProp } from './types'

type PropsOf<C> = C extends FunctionalComponent<infer P> ? P : never

const { styled, css, StyleSheet } = createStyle({ palette: { primary: '#0000ff' } })
const Box = styled('div')({ padding: 1 })
const Wrapper = styled(Box)({ margin: 1 })
const entries = StyleSheet.create({ card: { color: 'red' } })
const themed = StyleSheet.create(() => ({ card: { color: 'blue' } }))

describe('the style attribute of a styled component', () => {
  it('is a StyleProp', () => {
    expectTypeOf<PropsOf<typeof Box>['style']>().toEqualTypeOf<StyleProp | undefined>()
    expectTypeOf<PropsOf<typeof Wrapper>['style']>().toEqualTypeOf<StyleProp | undefined>()
  })

  it('takes entries, objects and nested lists, and any other attribute', () => {
    const accepted = [
      h(Box, { style: entries.card }),
      h(Box, { style: themed.card }),
      h(Box, { style: css({ color: 'red' }) }),
      h(Box, { style: { color: 'red', '&:hover': { color: 'blue' } } }),
      h(Box, { style: [entries.card, [false, null, undefined, { width: 1 }]] }),
      h(Wrapper, { style: [entries.card], id: 'a', 'data-x': 1 }),
      h(Box),
    ]
    expect(accepted).toHaveLength(7)
  })

  it('rejects a string, a number and a style typed by Vue', () => {
    const attrs = (): CSSProperties => ({ color: 'red' })
    const rejected = [
      // @ts-expect-error a string is not a StyleProp
      h(Box, { style: 'width: 3px' }),
      // @ts-expect-error a string in a list is not a StyleProp
      h(Box, { style: ['width: 3px'] }),
      // @ts-expect-error a string on a wrapping component is not a StyleProp
      h(Wrapper, { style: 'width: 3px' }),
      // @ts-expect-error a number is not a StyleProp
      h(Box, { style: 1 }),
      // @ts-expect-error a value typed with the CSSProperties of Vue is not a StyleProp
      h(Box, { style: attrs() }),
    ]
    expect(rejected).toHaveLength(5)
  })

  it('is not met by forwarding the attributes as Vue types them', () => {
    // @ts-expect-error the attributes are Record<string, unknown>: their style is unknown, not a StyleProp
    const forward = () => h(Box, useAttrs())
    expect(forward).toBeTypeOf('function')
    // A component that declares `style` as a prop typed StyleProp forwards it with no assertion.
    const Card: FunctionalComponent<{ style?: StyleProp }> = (props, { attrs }) =>
      h(Box, { ...attrs, style: props.style })
    Card.props = ['style']
    expect(h(Card, { style: entries.card, id: 'a' })).toBeDefined()
  })
})
