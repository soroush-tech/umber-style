import { defineComponent, h, type Component } from 'vue'
import type { ThemeChoices } from '@umber-style/core'
import { configure } from './index'

// What a server framework gives the providers for a test: a plugin of `configure` that answers with what the
// component of `withChoices` set last. It is asked in the set-up of the outermost provider, right after.
let request: ThemeChoices | undefined

const options = {
  plugins: [
    { name: 'test-choices', declaration: () => undefined, readThemeChoices: () => request },
  ],
}

/** Sets what the plugin answers with from now on. */
export const setRequest = (choices: ThemeChoices | undefined): void => {
  request = choices
  // Each test starts with no configuration (`vitest.reset.ts`); the same options again do nothing.
  configure(options)
}

/** `page` rendered for a request with `choices`. */
export const withChoices = (choices: ThemeChoices | undefined, page: Component) =>
  defineComponent({
    setup() {
      setRequest(choices)
      return () => h(page)
    },
  })
