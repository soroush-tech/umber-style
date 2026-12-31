# The Nuxt module

`@umber-style/nuxt` styles a Nuxt app with the Vue binding in its first HTML: it loads the set-up file of the
app, puts the styles of each page in its head, and writes the theme script. How to set an app up is in
[Nuxt](../../../docs/nuxt.md).

## API

```text
modules: ['@umber-style/nuxt']
umber: ModuleOptions

import umberModule, { umberModule, type ModuleOptions, type ThemeScriptOptions } from '@umber-style/nuxt'

useThemeChoices(): ThemeChoices
```

The options, under the key `umber` of the config:

| Option        | Type                                          | Default | What it does                                                                                                                                                                         |
| ------------- | --------------------------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `setup`       | `string`                                      | none    | The file that calls `configure()`, by a path that Nuxt resolves (`~/umber.ts`). It has to be given                                                                                   |
| `themeScript` | `ThemeScriptOptions \| false`                 | `false` | The options of `themeScript` of the core (`names`, `defaultTheme`, `attribute`, `storageKey`, `system`). The module writes the script and the attribute of `<html>` with them        |
| `compile`     | `boolean \| { packages?: readonly string[] }` | `false` | Adds `umber()` of `@umber-style/vite-vue` and what `leaveOut` needs, and turns `features.inlineStyles` off. `packages` is the option of `umber()`; `nuxt` and this package are added |

`umberModule` is the module itself, the default export of the package too. Nuxt loads it by the name of the
package. `ThemeScriptOptions` is the type of the core, exported again.

The build stops with an `Error` when `setup` is missing or names no file, and when `compile` is on and
`@umber-style/vite-vue` or `vite` cannot be loaded. Options of `themeScript` that it refuses throw a
`TypeError` when a page is rendered.

With `themeCookie()` among the plugins of the set-up file, the module gives the providers the choices of the
theme cookies of the request. The server reads them and the browser gets them in the payload, so both render
the same names; a prerendered page has none. A `ThemeProvider` takes nothing for them.

`useThemeChoices` is imported by Nuxt for you. It takes nothing and returns those choices, for code of the
app that needs them. Call it in the set-up of a component or of a plugin.

The nonce of a request is read from `event.context.nonce`.

## Examples

The config of an app with all three options:

```ts
// nuxt.config.ts
import { defineNuxtConfig } from 'nuxt/config'

export default defineNuxtConfig({
  modules: ['@umber-style/nuxt'],
  umber: {
    setup: '~/umber.ts',
    themeScript: { names: ['light', 'dark'], defaultTheme: 'light' },
    compile: true,
  },
})
```

The set-up file that it names:

```ts
// app/umber.ts, the file that the option setup names
import { themeCookie } from '@umber-style/server/cookie'
import { compiled } from '@umber-style/vite-vue/runtime'
import { configure } from '@umber-style/vue'

// Without `compile`, leave compiled() out. With `serverTheme` for an app that has a theme.
configure({ prefix: 'app', plugins: [themeCookie(), compiled()] })
```

## Limits

- Run on Nuxt 4.7 with its Vite builder. Not covered: streamed pages (the module turns streaming off),
  `ssr: false` and the webpack builder.
- The full list is in [Nuxt](../../../docs/nuxt.md#limits).
