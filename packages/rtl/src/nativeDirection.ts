import { createElement, type ReactElement, type ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'

/** The props of `Direction` on React Native. */
export interface DirectionProps {
  /** The direction of the layout of what it holds: the `direction` style of its `View`. */
  readonly dir: 'ltr' | 'rtl'
  /** What is laid out in that direction. */
  readonly children?: ReactNode
}

/** The style of each direction: the platform mirrors the layout of the subtree of a `View` that has it. */
const DIRECTIONS = StyleSheet.create({ ltr: { direction: 'ltr' }, rtl: { direction: 'rtl' } })

/**
 * What it holds laid out in one direction: a `View` whose style is `{ direction }`, which the platform
 * applies to the layout of that subtree at once. React Native has no CSS, so `rtl()` and `dir()` do not run
 * there; the direction of the whole app is the platform's (`I18nManager`).
 */
export function Direction({ dir, children }: DirectionProps): ReactElement {
  return createElement(View, { style: DIRECTIONS[dir] }, children)
}
