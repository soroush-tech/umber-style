# Nuxt

`@umber-style/nuxt` is the Nuxt module of the Vue binding. With it each page is styled in its first HTML:
you write the file that calls `configure` and put a `ThemeProvider` in `app.vue`, and the module does the
rest. Styling itself is that of [Vue](vue.md): `styled`, `ThemeProvider` and `useSwitchTheme` are imported
from `@umber-style/vue`. The reference of the module is
[module.docs.md](../packages/nuxt/src/module.docs.md).

## Install

```sh
pnpm add @umber-style/nuxt @umber-style/vue @umber-style/server
```

`@umber-style/server` is for `themeCookie()` in your set-up file; leave it out in an app that keeps no
theme cookie. For [CSS files from the build](#css-files-from-the-build) add two more, for development
alone:

```sh
pnpm add -D @umber-style/vite-vue vite@^8
```

## Set-up

<!-- readme:nuxt-setup start -->

**1.** Add the module to the config, under the key `umber`:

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

**2.** Write the set-up file, `app/umber.ts`. It calls `configure` when it is imported:

```ts
// app/umber.ts, the file that the option setup names
import { themeCookie } from '@umber-style/server/cookie'
import { compiled } from '@umber-style/vite-vue/runtime'
import { configure } from '@umber-style/vue'

// Without `compile`, leave compiled() out. With `serverTheme` for an app that has a theme.
configure({ prefix: 'app', plugins: [themeCookie(), compiled()] })
```

**3.** Put a `ThemeProvider` in `app.vue`. It takes nothing for the theme cookies: the module gives it the
choices of the request.

```vue
<script setup lang="ts">
import { ThemeProvider } from '@umber-style/vue'
import { themes } from './themes'
</script>

<template>
  <ThemeProvider :themes="themes" default-theme="light">
    <NuxtPage />
  </ThemeProvider>
</template>
```

<!-- readme:nuxt-setup end -->

`themes` are the themes of your app, by name ([Themes](themes.md),
[The root theme and switching](root-theme.md)). Their names are those of `themeScript.names`, and
`default-theme` that of `themeScript.defaultTheme`.

## What the module does

- It loads the set-up file before any component, on the server and in the browser.
- It puts the CSS of each page in a `<style data-style>` element in its head, after the CSS files of the
  build, so that a class made from props wins over a base in a file. A server island has its styles too, and
  so has what a `Teleport` rendered.
- With `themeScript`, it writes the script that puts the stored theme name on `<html>` before the first
  paint, and the attribute of `<html>` for the choice of the request. The script goes first in the head.
- With `themeCookie()` among the plugins of the set-up file, it reads the theme cookies of the request and
  gives them to the providers. The browser gets them in the payload, so it hydrates with what the server
  rendered with. A prerendered page has none.
- It turns streaming off (`experimental.ssrStreaming`, and with it the `streaming` of a route rule), and
  says so in the build log: Nuxt sends the head of a streamed page before the app renders, so such a page
  would have no styles in its first HTML.

## CSS files from the build

`compile: true` adds `umber()` of [`@umber-style/vite-vue`](vite.md), so `nuxt build` writes the static base
class of each exported styled component to a CSS file, and the server leaves the bases of the files that
every page links out of the HTML. It also turns `features.inlineStyles` off, and says so: the build fails with
it on. The set-up file has to give `compiled()` to the plugins of `configure`. When `compiled` or `configure`
comes through an installed component library, name it:

```text
compile: { packages: ['@acme/ui'] }
```

A `styled()` made inside `<script setup>` is not exported, so it is styled at run time, as in any Vue app
built with Vite.

## A content security policy with nonces

Nuxt has no nonce of its own. Put one on `event.context.nonce` in a server middleware, and send it in the
policy; the module gives it to the style elements and to the theme script:

```ts
import { randomBytes } from 'node:crypto'
import { defineEventHandler, setResponseHeader } from 'h3'

export default defineEventHandler((event) => {
  const nonce = randomBytes(16).toString('base64')
  event.context.nonce = nonce
  setResponseHeader(event, 'content-security-policy', `style-src 'self' 'nonce-${nonce}'`)
})
```

A policy on scripts needs the nonce on the scripts of Nuxt too, which the module does not add.

## Prerendered pages

A page that the build prerenders has no request: it has the default theme, and the stored choice of a
visitor applies in the browser, by the theme script.

## Limits

- Run on Nuxt 4.7 with its Vite builder, a production build and a server, on Chromium
  (`fixtures/nuxt-app`, `e2e/tests/nuxt-app.spec.ts`). `nuxt dev` was tried by hand. Not run: `nuxt
  generate`, Nuxt layers, the error page, the other strategies of lazy hydration than
  `hydrate-on-visible`, and hosting presets other than the Node server.
- Streamed pages are not styled, so the module turns streaming off.
- `ssr: false` is not covered: the module writes nothing into a page that no server renders.
- The webpack builder is not covered; `compile` is made for the Vite builder alone.
- With `themeScript: false` the module writes neither the script nor the attribute of `<html>`; an app that
  needs them writes them itself (`themeScript` and `themeAttributes` of `@umber-style/vue`).
- The policy above was checked for `style-src` alone.
