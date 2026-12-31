# StyleRegistry

The style registry of the Next.js App Router. How to set it up is in [Next.js App Router](../../../docs/nextjs.md#the-root-layout).

## API

```text
<StyleRegistry cache={cache}>{children}</StyleRegistry>
```

| Prop       | Default | What it is                                                                                                                                                       |
| ---------- | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `children` | none    | The page, or the part of it whose styles the registry writes                                                                                                     |
| `cache`    | none    | A cache made for the request (`createCache({ key })`), given to the client components below with a `CacheProvider`. Without one they keep the engine's own cache |

It returns an element, and throws nothing of its own. `StyleRegistry` is a client component; a server layout renders it as any other. It makes a registry for each request, and in the server render of the first HTML it collects:

- The styles of the server components, in a request that has a nonce (from `setNonceSource` or the cache, see [Server components: a nonce for each request](../../../docs/server-rendering.md#server-components-a-nonce-for-each-request)): with the registry nothing is in place among the elements of the page. In a request with no nonce React hoists their `<style href precedence>` elements, the same with the registry as without it.
- The styles of the client components: the classes, the root theme and the global rules each style writes, from the engine's own cache (with no `cache` prop), or, given a `cache`, every rule that cache writes, which `StyleRegistry` then gives to the client components below with a `CacheProvider`, as the registry below does.

Each flush writes what the request rendered since the flush before, each rule once in the request: `<style nonce data-umber="<prefix> <name>..." data-umber-registry>`, one element for each prefix and nonce. The framework puts the first one in the head and each later one at the top of the body, before the piece of the stream it styles, so a rule always comes before the first element that uses it. Each text carries the nonce it came with: the request's, from a source or the cache; there is no nonce prop. A text that came with none (a client component of a style with no nonce of its own) gets the nonce of the request when another text of the request came with one. In the browser the engine's cache reads these elements as rules of the page and writes none of them again; hydration leaves them where they are, and React prints no warning.

`next` is a peer dependency of `@umber-style/next` (`^16.3.0`: the Next.js 16 releases from 16.3, which CI runs the fixture on, see [Testing](../../../docs/testing.md#on-the-nextjs-16-minors)); `@umber-style/react` has no peer on it, and its entry `@umber-style/react/next` holds no registry: rendering its `StyleRegistry` throws (see [Next.js App Router](../../../docs/nextjs.md#moving-from-umber-stylereactnext)). The package depends on `@umber-style/react` at the same version, so the app has one copy of the engine. The registry also runs on the edge runtime and under partial prerendering; what does not work there is in the Limits of [Server rendering](../../../docs/server-rendering.md#limits).

Types: `StyleRegistryProps`, and `UmberCache` of the core, exported again.

## Examples

A cache for each request, given to the registry:

```tsx
function Providers({ children }: { children: ReactNode }) {
  const [cache] = useState(() => createCache({ key: 'umber' }))
  return <StyleRegistry cache={cache}>{children}</StyleRegistry>
}
```

## Limits

- `StyleRegistry` runs on Next.js 16.3.8 and 16.4.6 (Turbopack, production build and development server), in Chromium only, and on 16.4.6 also on the edge runtime and under partial prerendering (see the Limits of [Server rendering](../../../docs/server-rendering.md#limits)). It needs `useServerInsertedHTML`: elsewhere nothing writes what it collects.
- The elements of `StyleRegistry` for the later pieces of a stream stay at the top of the body after hydration; they are not moved into the head.
- A cache key other than the style's prefix was run at the unit tier only (`cacheKey.test.tsx`); the fixture's key is the prefix of its style.
