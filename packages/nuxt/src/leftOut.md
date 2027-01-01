# leftOut.ts

A Vite plugin of the build of the app, added with `compile`: it hands the server what `leaveOut` takes.

## The model

Nuxt builds the browser first and then the server, with the same instance of the plugin. The first build
says which CSS files the entry links and where `umber()` writes `.vite/umber.json`; the second loads a module
that holds both.

```mermaid
flowchart LR
  client["build of the browser: generateBundle"] --> kept["the CSS files of the entry, the output folder"]
  kept --> load["virtual:umber-nuxt/left-out, in the build of the server"]
  json[".vite/umber.json"] --> load
  load --> runtime["runtime/leftOut.server: leaveOut(styles, files)"]
```

## Decisions

- Only the files of the entry: every page links them. The file of a lazy chunk is not on every page, and a
  style left out for it would be missing on the others.
- With no build of the browser (`nuxt dev`) both are empty, and `leaveOut` leaves nothing out.
