import { createContext } from 'react'
import type { NativeDirection } from '../pluginTypes'

/**
 * The direction of the nearest `Direction` of the binding, left to right by default: a
 * style input of the binding, like the theme. A plugin that has `native` is told it for each render.
 */
export const DirectionContext = createContext<NativeDirection>('ltr')
