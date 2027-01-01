// readme start
// app/umber.ts, the file that the option setup names
import { themeCookie } from '@umber-style/server/cookie'
import { compiled } from '@umber-style/vite-vue/runtime'
import { configure } from '@umber-style/vue'

// Without `compile`, leave compiled() out. With `serverTheme` for an app that has a theme.
configure({ prefix: 'app', plugins: [themeCookie(), compiled()] })
// readme end

// The part of the test itself.
import { getEngine } from '@umber-style/vue'

it('configures the style of the app with both plugins', () => {
  expect(getEngine().cache.prefix).toBe('app')
})
