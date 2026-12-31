// The styling of every engine arm: the engine with its animated entry.
import { createStyle } from '@umber-style/react-native'
import { animated } from '@umber-style/react-native/animated'
import { theme } from '../run/theme'

export const { styled, keyframes } = createStyle(theme, { animated })
