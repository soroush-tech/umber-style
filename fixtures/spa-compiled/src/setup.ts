import { configure } from '@umber-style/react'
import { compiled } from '@umber-style/vite-react/runtime'

const theme = {
  palette: { primary: '#1b5fd1', surface: '#eef2fa', text: '#202124' },
  space: ['0px', '4px', '8px', '16px'],
  breakpoints: { md: '800px' },
}
type AppTheme = typeof theme

declare module '@umber-style/react' {
  interface Theme extends AppTheme {}
}

configure({ prefix: 'umber', serverTheme: theme, plugins: [compiled()] })
