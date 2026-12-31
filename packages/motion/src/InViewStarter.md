# InViewStarter.ts

## What it does

A component of a `'use client'` module that renders nothing and starts the in-view observer
(`startInView` of `inView.ts`). The server build of a framework binding renders it after an element whose
styles hold `on('enter')`.

## Why it exists

A server component runs no code in the browser, so a page on which only server components use
`on('enter')` had nothing to start the observer: in a browser with no native trigger the element stayed at
its first keyframe ([#394](https://github.com/soroush-tech/umber-style/issues/394)). A client component
rendered by the server is what makes a bundler of server components load code into the browser.

It imports no framework. A component that returns `null` needs nothing of one.

## The logic

```mermaid
flowchart TD
  entry["index.server.ts: setServerStarter(InViewStarter)"] --> value["an enter value: handler.browserEffect"]
  value --> server["the server build of the binding renders it after the element"]
  server --> run["rendered in the browser: startInView()"]
  run --> native{"the browser has the native trigger?"}
  native -->|yes| nothing["nothing"]
  native -->|no| running{"observer running?"}
  running -->|no| start["start(): nothing on a server, which has no document"]
  running -->|yes| nothing
```

## What it guarantees

- Rendering it any number of times starts the observer once.
- On a server it does nothing.
- The function is declared in the file that says `'use client'`, in the packed `.mjs` and `.cjs`
  (`smoke-packed.mjs` checks it). In the shared code of the build, a server would call a plain function
  and no browser would run it.

## Decisions

- It starts during the render, with no effect: an effect needs the framework.
- One for each element, not one for each request. A client component that is given two elements and
  shows the second alone would never render a single starter that came with the first.

## Limits

- Starting during the render, the observer can set `data-umber-in-view` before React has hydrated an
  element, which a development build warns about (`packages/motion/src/observeInView.docs.md`, Limits).
- A page whose server components import `@umber-style/motion` loads this code, also when it renders none.
