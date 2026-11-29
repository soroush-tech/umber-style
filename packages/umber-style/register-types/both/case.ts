// The case of an app that fills `Register` and also declares `Theme`: the theme has the keys of both, so
// `fromTheme`, which no registered theme has, is a key of the theme of every API.
export const light = { palette: { primary: '#0000ff' }, space: [0, 4], onlyLight: 'light' }
export const dark = { palette: { primary: '#ffffff' }, space: [0, 4], onlyDark: 'dark' }
export const themes = { light, dark }

/** What the theme of every API is in this case: the keys that both themes have, and those of `Theme`. */
export type Expected = {
  readonly _theme?: never
  palette: { primary: string }
  space: number[]
  fromTheme: string
}
