import type { themes } from './case'

declare module '@umber-style/core' {
  interface Register {
    themes: typeof themes
  }
  interface Theme {
    palette: { primary: string }
    space: number[]
    fromTheme: string
  }
}
