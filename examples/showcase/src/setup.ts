import { configure } from '@umber-style/react'
import { rtl } from '@umber-style/rtl'
import { light } from './theme'

// Once, and before any other module uses the default style (main.tsx imports this file first).
// rtl() writes sided declarations under :dir(); it never changes which rule wins.
configure({
  prefix: 'show',
  serverTheme: light,
  registered: { 'palette.primary': '<color>' },
  plugins: [rtl()],
})
