import { createContext } from 'react'
import { isAppRtl } from '../native'
import type { NativeDirection } from '../pluginTypes'

/**
 * The direction of the nearest `Direction` of the binding, and where there is none that of the app: a
 * style input of the binding, like the theme. A plugin that has `native` is told it for each render.
 */
export const DirectionContext = createContext<NativeDirection>(isAppRtl ? 'rtl' : 'ltr')
