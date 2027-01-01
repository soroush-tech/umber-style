# themeCookie() and readThemeChoices() for Next.js

The theme cookies of the App Router. How to set it up is in [Next.js App Router](../../../docs/nextjs.md#theme-cookies).

## API

```text
import { themeCookie, readThemeChoices } from '@umber-style/next/cookie'

themeCookie(): CachePlugin
readThemeChoices(): Promise<ThemeChoices>
```

`themeCookie` writes the cookies as the one of [`@umber-style/server/cookie`](../../server/src/cookie.docs.md) does. It gives the providers no choices: under Next.js they get them from `StyleRegistry`.

`readThemeChoices` takes nothing and resolves to the choices of the request. It is for server components: it reads `cookies` of `next/headers`, so the route that calls it is rendered for each request. A `StyleRegistry` that renders after the call, in the same request, gives the choices to the providers. `themeAttributes` and `ThemeScript` that render after it, in a server component of the same request, read them: pass them nothing. In any other code it throws an `Error`, when it is called and not at build time.

Types: `ThemeChoices` and `CachePlugin` of the core, exported again.

## Examples

The root layout reads them, and `StyleRegistry` hands them on:

```tsx
export default async function RootLayout({ children }: { children: ReactNode }) {
  // `themeAttributes`, `ThemeScript` and `StyleRegistry` read what this call has read.
  await readThemeChoices()
  const options = { names: ['light', 'dark'], defaultTheme: 'light' }
  return (
    <html lang="en" {...themeAttributes(options)} suppressHydrationWarning>
      <head>
        <ThemeScript {...options} />
      </head>
      <body>
        <StyleRegistry>{children}</StyleRegistry>
      </body>
    </html>
  )
}
```

## Limits

- `themeAttributes` and `ThemeScript` read the choices only in a server component that renders after `await readThemeChoices()`; elsewhere they give the default. Nothing warns.
- With no `StyleRegistry` rendered after the call, the providers get no choices ([Limits of Next.js](../../../docs/nextjs.md#limits)). Nothing warns.
- `readThemeChoices()` of `@umber-style/next/cookie` reads the cookie store of Next.js, which keeps the last of a name that is there twice (the reader of a `Cookie` header keeps the first) and decodes percent escapes in a value. `themeCookie()` writes one cookie of a name and no escapes in a value.
