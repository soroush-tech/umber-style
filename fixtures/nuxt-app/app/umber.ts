import { lightTheme, type AppTheme } from '@umber-fixtures/shared/themes'
import { themeCookie } from '@umber-style/server/cookie'
import { compiled } from '@umber-style/vite-vue/runtime'
import { configure } from '@umber-style/vue'

declare module '@umber-style/vue' {
  interface Theme extends AppTheme {}
}

// No nonce here: the cache of the browser takes that of the style element the server sent.
configure({
  prefix: 'umber',
  serverTheme: lightTheme,
  plugins: [themeCookie(), compiled()],
})
