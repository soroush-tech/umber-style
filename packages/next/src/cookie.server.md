# cookie.server.ts

Build: `react-server`. The server components build of `@umber-style/next/cookie`.

## What it does

Reads the theme choices of the request with `cookies` of `next/headers`, gives `themeCookie` too, and notes what it read for `StyleRegistry`
(`requestRecord.server.md`). It also sets the page source of the core (`setPageChoiceSource`), so that
`themeAttributes` and `themeScript` that render later in the request read them from the record.

## Why it exists

A server component has no `Cookie` header in hand. Next.js gives the cookies of the request as a store.

## The logic

```mermaid
flowchart LR
  request["the request"] --> store["await cookies()"]
  store --> header["store.toString(): a Cookie header again"]
  header --> reader["readThemeChoices of @umber-style/server/cookie"]
  reader --> choices["ThemeChoices"]
  reader --> record["noted in the record of the request"]
  record --> source["setPageChoiceSource: the record of the request that asks"]
```

## Decisions

- **One reader of cookies.** The names and values that count are decided in `@umber-style/server/cookie`; this
  file turns the store back into the header it takes, and parses nothing.
- **`toString`, not a header built from `getAll()`**: Next.js has decoded each value, and `toString` encodes it
  again, so a value that decodes to `a; umber.other=dark` adds no choice. Names are not decoded by Next.js, so a
  key with percent escapes comes out as from the header.
- **`cookies`, not `headers`**: in a server action it holds what the action has written. Its `toString` then
  writes the attributes of each cookie too, which the reader leaves out, as their names lack the prefix.

- **The source is set at the call, and reads the record of whoever asks.** One source serves every request;
  a request that has read no cookies has no choices in its record, so its attribute and script are as with no
  source, and a route that never calls this stays static and unchanged. `{}` (a request with no cookie) is a
  value, so the script of a request with none is that of a request with some.
- **Not through `readRenderChoices`**: the providers would read it in the server render too, which shares
  `globalThis` with the server components.

## Limits

- `themeAttributes` and `ThemeScript` read it in server components only, after the `await`.
- Of a name that is there twice, Next.js keeps the last, where the reader of a header keeps the first.
  `themeCookie` writes one cookie of a name (`Path=/`, no `Domain`).
- A value with percent escapes that decodes to a theme name counts here, and not from the raw header.
  `themeCookie` writes no escapes in a value.
- The choices are those of the request that rendered the payload. A client navigation can show one that was
  prefetched before the last switch: its choices are older than the screen, which follows the stored choice.
- A call opts its route into rendering for each request, as every read of `cookies` does.
