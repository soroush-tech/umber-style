# setNonceSource()

Says where the nonce of a request comes from, for the style elements of the server components build of the React binding. See [Content security policy](../../../docs/server-rendering.md#content-security-policy).

## API

```text
import { setNonceSource } from '@umber-style/core'

setNonceSource(source: NonceSource | undefined): void
type NonceSource = () => string | undefined | Promise<string | undefined>
```

Call it once, at the top of a module. In each request the source is called once, and every style element of that request carries its answer in place of the nonce of the cache. `undefined` takes the registration back. Nothing else reads it: not a browser, a classic server render, Vue or React Native.

## Examples

A source that reads a request header:

```ts
setNonceSource(async () => (await headers()).get('x-nonce') ?? undefined)
```
