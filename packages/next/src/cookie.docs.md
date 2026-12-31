# themeCookie() and readThemeChoices() for Next.js

The theme cookies of the App Router. How to set it up is in [Next.js App Router](../../../docs/nextjs.md#theme-cookies).

## API

```text
import { themeCookie, readThemeChoices } from '@umber-style/next/cookie'

themeCookie(): CachePlugin
readThemeChoices(): Promise<ThemeChoices>
```

`themeCookie` is the one of [`@umber-style/server/cookie`](../../server/src/cookie.docs.md).

`readThemeChoices` takes nothing and resolves to the choices of the request. It is for server components: it reads `cookies` of `next/headers`, so the route that calls it is rendered for each request. In any other code it throws an `Error`, when it is called and not at build time.

Types: `ThemeChoices` and `CachePlugin` of the core, exported again.

## Examples

The choices of the request, passed to a client component:

```tsx
// app/page.tsx, a server component: the same choices go to the client component.
export async function Page() {
  return <Themes choices={await readThemeChoices()} />
}
```

## Limits

- `readThemeChoices()` of `@umber-style/next/cookie` reads the cookie store of Next.js, which keeps the last of a name that is there twice (the reader of a `Cookie` header keeps the first) and decodes percent escapes in a value. `themeCookie()` writes one cookie of a name and no escapes in a value.
