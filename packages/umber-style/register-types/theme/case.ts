import type { Theme } from '@umber-style/core'

// The case of an app that declares `Theme` and has no `Register`: the older way, which stays.
export const light = { palette: { primary: '#0000ff' }, space: [0, 4], fromTheme: 'light' }
export const dark = { palette: { primary: '#ffffff' }, space: [0, 4], fromTheme: 'dark' }

/** What the theme of every API is in this case. */
export type Expected = Theme
