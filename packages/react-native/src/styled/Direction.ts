import { createElement, type ReactElement, type ReactNode } from 'react'
import { platformView } from '../native'
import type { NativeDirection } from '../pluginTypes'
import { DirectionContext } from './DirectionContext'

/** The props of `Direction` on React Native. */
export interface DirectionProps {
  /** The direction of what it holds: the `direction` style of its `View`, and what the binding tells the plugin. */
  readonly dir: NativeDirection
  /** What is laid out in that direction. */
  readonly children?: ReactNode
}

/** The style of each direction: the platform mirrors the layout of the subtree of a `View` that has it. */
const DIRECTIONS = { ltr: { direction: 'ltr' }, rtl: { direction: 'rtl' } } as const

/**
 * What it holds laid out in one direction: a `View` whose style is `{ direction }`, which the platform
 * applies to the layout of that subtree at once, and the context of the binding, which tells `rtl()` of
 * `configure` the direction to flip what the platform does not mirror (and to resolve `dir()`). A
 * `Direction` inside another sets its own subtree. The direction of the whole app is the platform's
 * (`I18nManager`), and holds where there is no `Direction`.
 */
export function Direction({ dir, children }: DirectionProps): ReactElement {
  return createElement(
    DirectionContext.Provider,
    { value: dir },
    createElement(platformView, { style: DIRECTIONS[dir] }, children)
  )
}
