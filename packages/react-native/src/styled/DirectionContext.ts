import { createContext } from 'react'
import type { NativeDirection } from '../types'

/**
 * The direction of the nearest `Direction` (`@umber-style/rtl/react-native`), left to right by default: a
 * style input of the binding, like the theme. A plugin that has `native` is told it for each render.
 */
export const DirectionContext = createContext<NativeDirection>('ltr')
