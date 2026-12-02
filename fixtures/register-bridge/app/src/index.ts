import { StyleSheet, styled, useTheme } from '@umber-fixtures/register-bridge-lib'

const light = { palette: { primary: '#0000ff' }, space: [0, 4], onlyLight: 'light' }
const dark = { palette: { primary: '#ffffff' }, space: [0, 4], onlyDark: 'dark' }
const themes = { light, dark }

// The one line of the app: it fills the registry of the library, never UmberStyle's own.
declare module '@umber-fixtures/register-bridge-lib' {
  interface LibraryRegister {
    themes: typeof themes
  }
}

type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false
// The theme of every API: one shape, with the keys that both themes have.
type Shape = { readonly _theme?: never; palette: { primary: string }; space: number[] }
const isTheme = <T>(_ok: Same<T, Shape>) => {}
// What a style function gets: the references of that theme, `var(--name)` for each token.
type RefsShape = {
  readonly _theme?: never
  palette: { primary: `var(--${string})` }
  space: `var(--${string})`[]
}
const isRefs = <T>(_ok: Same<T, RefsShape>) => {}

export function read() {
  const theme = useTheme()
  isTheme<typeof theme>(true)
  // @ts-expect-error a key that only one of the themes has
  return theme.onlyDark
}

export const Box = styled('div')(({ theme }) => {
  isRefs<typeof theme>(true)
  return { color: theme.palette.primary }
})

export const sheet = StyleSheet.create((theme) => {
  isRefs<typeof theme>(true)
  return { box: { color: theme.palette.primary } }
})
