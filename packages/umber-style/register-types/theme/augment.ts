import type { light } from './case'

type AppTheme = typeof light

declare module '@umber-style/core' {
  interface Theme extends AppTheme {}
}
