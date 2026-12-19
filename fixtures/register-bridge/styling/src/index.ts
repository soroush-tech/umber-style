// The first library of the chain, a styling layer over the React binding: a prop helper typed from the
// theme of the app, and the APIs of the binding handed on with no annotation, so each type is what the
// declaration emit infers. It knows nothing of the registry of the layer above it.
// TypeScript 7.1 writes import('react') in the emitted declarations only when the library itself resolves
// react, as every library of React components does; reaching React's types through @umber-style/react alone
// gives TS2883 (not portable), though it is the same package.
import type {} from 'react'
import * as umber from '@umber-style/react'
import type { Theme } from '@umber-style/react'

/** The keys of the palette of the app's theme (any string while the theme has no palette). */
export type PaletteKey = Theme extends { palette: infer P } ? keyof P & string : string

/** The props of the color helper. */
export interface ColorProps {
  color?: PaletteKey
}

/** The color helper: a key of the palette to a style. */
export const color = (props: ColorProps) =>
  props.color ? { color: `var(--palette-${props.color})` } : {}

// Every API, handed on as a value.
export const styled = umber.styled
export const useTheme = umber.useTheme
export const ThemeProvider = umber.ThemeProvider
export const withTheme = umber.withTheme
export const withStyle = umber.withStyle
export const StyleSheet = umber.StyleSheet
export const useStyle = umber.useStyle
export const keyframes = umber.keyframes
export const globalStyles = umber.globalStyles
export const Global = umber.Global
export const themeClass = umber.themeClass
export const when = umber.when

// Wrappers that call the API, and parts of it.
export const useStylingTheme = () => umber.useTheme()
export const StylingBox = umber.styled('div')
export const stylingSpan = umber.styled.span
