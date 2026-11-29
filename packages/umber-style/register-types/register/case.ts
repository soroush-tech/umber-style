// The case of an app that fills `Register` and declares no `Theme`. The second theme has a key that the
// first has not, and the first has one that the second has not: a key that only one theme has is an error where it is read.
export const light = { palette: { primary: '#0000ff' }, space: [0, 4], onlyLight: 'light' }
export const dark = { palette: { primary: '#ffffff' }, space: [0, 4], onlyDark: 'dark' }
export const themes = { light, dark }

/** What the theme of every API is in this case: one shape, with the keys that both themes have. */
export type Expected = { readonly _theme?: never; palette: { primary: string }; space: number[] }
