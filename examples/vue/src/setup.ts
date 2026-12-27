import { configure } from '@umber-style/vue'
import { light } from './theme'

// Once, before the first render (main.ts imports this file first).
configure({ prefix: 'vx', serverTheme: light })
