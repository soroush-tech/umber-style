# cookie.ts

Build: the default one, of everything that is not a server component. The entry `@umber-style/next/cookie`.

## What it does

Gives `themeCookie` of `@umber-style/server/cookie`, and a `readThemeChoices` that throws.

## Why it exists

A set-up module of `configure` is shared by the server and the browser, so it imports `themeCookie` in every
build. `readThemeChoices` reads a request, which only a server component has: the `react-server` condition
picks `cookie.server.ts`. Every other build gets this file, which imports no `next/headers`, so the browser
bundle holds none of it.

## The logic

```mermaid
flowchart TD
  app["import from '@umber-style/next/cookie'"] --> condition{"the react-server condition?"}
  condition -->|yes| server["cookie.server.ts"]
  condition -->|no| here["cookie.ts"]
  here --> plugin["themeCookie: the one of @umber-style/server/cookie"]
  here --> read["readThemeChoices(): throws, call it in a server component"]
```

## Decisions

- **The declared type of the throwing function is the server one.** TypeScript resolves the types without the
  `react-server` condition, so a server component is checked against this file.
- **It throws, and does not give `{}`**: an empty result would render the default theme with no sign why.
- No `'use client'`: `configure` calls `themeCookie()` on the server too, which a client reference cannot be.

## Limits

- The error comes when it is called, not at build time.
