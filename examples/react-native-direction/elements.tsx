import { styled, StyleSheet, useStyle } from '@umber-style/react-native'
import type { ComponentType } from 'react'
import { Text, View } from 'react-native'
import { type BoxCase, boxCases, type Style, type TextCase, textCases, type Way } from './cases'

/** The styles are data here, so the props and the styles are not typed by the component. */
export type AnyComponent = ComponentType<Record<string, unknown>>
type AnyStyled = (base: unknown) => (...styles: unknown[]) => AnyComponent

export const wrap = styled as unknown as AnyStyled

/** A `View` that takes `style` in the way of the case. */
function createBox(way: Way, style: Style): AnyComponent {
  if (way === 'styles') return wrap(View)(style)
  if (way === 'function') return wrap(View)(() => style)
  const Base = wrap(View)({})
  if (way === 'prop') return (props) => <Base {...props} style={[props.style, style]} />
  const sheet = StyleSheet.create({ item: style } as never)
  return function WithSheet(props) {
    const { item } = useStyle(sheet) as { item: unknown }
    return <Base {...props} style={[props.style, item]} />
  }
}

export const boxes = new Map<BoxCase, AnyComponent>(
  boxCases.map((item) => [item, createBox(item.way, item.style)])
)
export const words = new Map<TextCase, AnyComponent>(
  textCases.map((item) => [item, wrap(Text)(item.style)])
)
