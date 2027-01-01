# request.ts

Node only. The entry `@umber-style/server/request`.

## What it does

`withThemeCookies(cookieHeader, render)` runs `render` with the choices of the header in an
`AsyncLocalStorage`, and registers the storage as the source of `themeCookie`.

## Why it exists

A provider cannot be given the request by the app without a prop. The async context follows a render across its
`await`s and the writes of its stream, so renders that run at the same time each see their own.

```mermaid
flowchart LR
  header["the Cookie header"] --> read["readThemeChoices"]
  read --> run["storage.run(choices, render)"]
  run --> providers["the providers of this render"]
  providers --> ask["themeCookie: the source answers storage.getStore()"]
```

## Decisions

- **A file and an entry of its own**, so that the module the browser loads imports no Node module.
- **The header is read once, before the render.**
- **The storage is shared by every copy of the package** (`server.theme-choices-storage@1`).

## Limits

- What renders outside the callback has no choices.
