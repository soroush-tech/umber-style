import { configure } from '@umber-style/react'
import { rtl } from '@umber-style/rtl'

// Once, and before any other module uses the default style (main.tsx imports this file first).
configure({ plugins: [rtl()] })
