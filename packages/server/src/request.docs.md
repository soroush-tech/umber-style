# withThemeCookies()

Runs a server render with the theme cookies of one request, so that the providers render the chosen themes. How to set it up is in [theme cookies](../../../docs/root-theme.md#the-chosen-theme-from-a-server-theme-cookies).

## API

```text
import { withThemeCookies } from '@umber-style/server/request'

withThemeCookies<Result>(cookieHeader: string | undefined | null, render: () => Result): Result
```

`cookieHeader` is the `Cookie` header of the request. `render` is called at once, and what it returns is returned: a string of `renderToString` of React, the promise of `renderToString` of Vue, or a stream. The providers that it renders read the choices through [`themeCookie()`](cookie.docs.md), also after an `await` and while a stream is written. Renders that run at the same time each keep their own.

It imports `node:async_hooks`: import it in the server's module only, never in one that the browser loads.

## Examples

One render of a request:

```ts
const html = withThemeCookies(request.headers.cookie, () => renderToString(<App />))
```

## Limits

- Run on Node with `renderToString` and `renderToPipeableStream` of React, and `renderToString` and `renderToWebStream` of Vue. No edge runtime was run.
- A render started outside `render` (a stream that is read later and only then renders) has no choices.
- Not for Next.js, where [`readThemeChoices()`](../../next/src/cookie.docs.md) in the root layout does this, nor for Nuxt, whose module does.
