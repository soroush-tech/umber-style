// The case of an app that fills `Register` and also declares `Theme`: `Register` wins, so `fromTheme`
// is not a key of the theme of any API.
export const light = { palette: { primary: '#0000ff' }, space: [0, 4], onlyLight: 'light' }
export const dark = { palette: { primary: '#ffffff' }, space: [0, 4], onlyDark: 'dark' }
export const themes = { light, dark }

/** What the theme of every API is in this case: the union of the themes. */
export type Expected = typeof light | typeof dark
