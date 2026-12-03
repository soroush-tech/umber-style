// The second library of the chain, a design-system layer over the styling layer and the React binding.
// It bridges its own registry into the binding's (`Register`, and its built-in theme into `Theme` only
// while no themes are registered), and hands the APIs on with no annotation: by `export { }`, as values,
// through the styling layer, and in wrappers. Its apps depend on it alone.
import type { ComponentProps, FunctionComponent } from 'react'
import * as umber from '@umber-style/react'
import {
  color,
  styled as stylingStyled,
  type ColorProps,
} from '@umber-fixtures/register-bridge-styling'
import type * as Design from './register'
import type { ButtonVariant } from './register'

export * from './register'

declare module '@umber-style/react' {
  interface Register extends Design.Register {}
  interface Theme extends Design.DesignFallback {}
}

/** The props of the button. */
export interface ButtonProps extends ComponentProps<'button'> {
  variant?: ButtonVariant
}

// A component with hand-written props: the styled component cast to its declared type.
const ButtonBase = umber.styled('button')<{ variant?: ButtonVariant }>(({ theme, variant }) => ({
  color: theme.palette.primary,
  borderRadius: variant === 'text' ? 0 : 4,
}))
export const Button = ButtonBase as unknown as FunctionComponent<ButtonProps>

// Components with inferred types, through the `styled` of the styling layer and the binding's own.
export const StylingButton = stylingStyled('button')<{ variant?: ButtonVariant } & ColorProps>(
  ({ theme, variant, color: tone }) => ({
    ...color({ color: tone }),
    borderColor: theme.palette.primary,
    borderRadius: variant === 'text' ? 0 : 4,
  })
)
export const OwnButton = umber.styled('button')<{ variant?: ButtonVariant } & ColorProps>(
  ({ theme, variant, color: tone }) => ({
    ...color({ color: tone }),
    borderColor: theme.palette.primary,
    borderRadius: variant === 'text' ? 0 : 4,
  })
)

// Every API by `export { }` from the binding.
export {
  Global,
  globalStyles,
  keyframes,
  styled,
  StyleSheet,
  ThemeProvider,
  themeClass,
  useStyle,
  useTheme,
  when,
  withStyle,
  withTheme,
} from '@umber-style/react'

// Every API as a value of the binding.
export const valueStyled = umber.styled
export const useValueTheme = umber.useTheme
export const ValueThemeProvider = umber.ThemeProvider
export const valueWithTheme = umber.withTheme
export const valueWithStyle = umber.withStyle
export const ValueStyleSheet = umber.StyleSheet
export const valueKeyframes = umber.keyframes
export const valueGlobalStyles = umber.globalStyles
export const ValueGlobal = umber.Global
export const valueThemeClass = umber.themeClass
export const valueWhen = umber.when

// Every API of the styling layer, by `export { }`.
export {
  Global as StylingGlobal,
  globalStyles as stylingGlobalStyles,
  keyframes as stylingKeyframes,
  styled as stylingStyled,
  StyleSheet as StylingStyleSheet,
  ThemeProvider as StylingThemeProvider,
  themeClass as stylingThemeClass,
  useTheme as useStylingValueTheme,
  when as stylingWhen,
  withStyle as stylingWithStyle,
  withTheme as stylingWithTheme,
  useStylingTheme,
  StylingBox,
  stylingSpan,
} from '@umber-fixtures/register-bridge-styling'

// Wrappers that call the API, and parts of it.
export const useDesignTheme = () => umber.useTheme()
export const Box = umber.styled('div')
export const designSpan = umber.styled.span

// A theme with marks, made by `defineTheme` and handed on with no annotation: its declaration is written
// out with no brand of a mark and the modes under `$modes`, and names no package it does not import.
export const libraryTheme = umber.defineTheme({
  sizes: umber.asIs({ md: 4 }),
  palette: umber.variable({ primary: '#000' }),
})
