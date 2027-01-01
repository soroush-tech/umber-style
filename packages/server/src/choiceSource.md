# choiceSource.ts

## What it does

Holds where `themeCookie` finds the choices of a render: `setChoiceSource(read)` and `readChoiceSource()`.

## Why it exists

The plugin is in a module that the server and the browser both load, so it can import neither
`node:async_hooks` nor anything of a framework. What knows the request registers a function instead:
`request.ts` on a Node server, the Nuxt module on both sides. It is in the state that every copy shares
(`server.theme-choice-source@1`).

```mermaid
flowchart LR
  request["request.ts: withThemeCookies"] --> set["setChoiceSource"]
  nuxt["the Nuxt module"] --> set
  set --> source["one source"]
  source --> plugin["themeCookie: readThemeChoices"]
```

## Decisions

- **One source**, the last one set. A program is one kind of server.
- **The source takes no argument** and answers for the render that asks, from what surrounds it (the async
  context, the app of the component).
