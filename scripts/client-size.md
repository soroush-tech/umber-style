# client-size.mjs

## What it does

The pure part of the client-size check of `smoke-packed.mjs`, with no file access of its own:

- `readRelativeImports(source)`: the relative specifiers (`./styled.mjs`) that the lines of a built ES
  module import or re-export from, in either quote.
- `measureReachable(entry, read)`: the bytes of `entry` and of every file of its package it reaches
  through those imports, each file counted once, as `{ bytes, files }`.

## Why it exists

Next.js gives the code that a root layout and its client components share a chunk of its own when
its estimated size passes 50,000 bytes, and that chunk is one more `<script>` on every page. The
estimate is made from the code before the final minification and rounded in large steps. The client
entry of the React binding is most of that shared code: in 0.8.0 and 0.9.0 it crossed the line, and a
design system's Next.js 16.4.6 app loaded 11 and 10 scripts on its two pages against 10 and 9 on
0.7.0 ([#102](https://github.com/soroush-tech/umber-style/issues/102)). 0.9.1 ships the binding's
JavaScript without its JSDoc (`outputOptions: { comments: { jsdoc: false } }` in its
`tsdown.config.ts`), which brought it back to 10 and 9.

A commit that grows the binding past the line again would not fail any test: #84's fix was undone
that way by a later commit of 0.9.0 and found weeks later in the app. So `pnpm smoke:packed` measures
the client entry of the packed `@umber-style/react` with this module and fails above
`REACT_CLIENT_LIMIT` (55,000 bytes). `client-size.test.mjs` tests it at 100% (`pnpm test:scripts`).

## The logic

```mermaid
flowchart TD
  entry["measureReachable(entry, read)"] --> pop{"a file left to read?"}
  pop -->|no| result["return bytes and files"]
  pop -->|yes| seenCheck{"read already?"}
  seenCheck -->|yes| pop
  seenCheck -->|no| count["add its bytes"]
  count --> lines["readRelativeImports: each line with ' from ' or starting 'import ', a quoted specifier starting '.'"]
  lines --> push["queue each specifier, resolved against the file's folder"]
  push --> pop
```

## The data

- `source` is the text of a built `.mjs` file: the bundler writes one import or re-export per line,
  with the specifier quoted (`import { a } from "./a.mjs";`, `import "./b.mjs";`).
- A package import (`@umber-style/core`, `react`) is not followed: the core is in another chunk of
  the page, and the limit is about the binding.
- Bytes are UTF-8 bytes of the text, not characters.

## Decisions

- **The limit, 55,000 bytes** (56,500 and then 57,000 in 0.16.0, back to 55,000 by #187). Measured with the design system's app and the binding of 0.9.1 padded
  with code: 45,691 bytes (0.9.1) and 57,149 bytes gave 10 and 9 scripts, 61,149 bytes gave 11 and 10.
  55,000 left about 9,000 bytes of growth and stayed under the largest size seen to be safe. 0.16.0
  raised it to 56,500 (decided 2026-12-08): the theme sets (#179, #181, #186) brought the entry to
  55,787 bytes, still under 57,149, the largest size measured to keep the scripts of a page as they
  are; slimming that code is #187. The same day it was raised again, to 57,000: splitting the
  provider into named helpers, for the complexity rule of the code analysis, brought the entry to
  56,636 bytes, still under 57,149. #187 took it back: the marks, contexts and `completeTheme` that the
  client `ThemeProvider` needs moved from `ProviderScope.tsx` to `providerState.ts`, so the client entry no
  longer reaches `ProviderScope` (the component of a server-build provider, which loads as a client module
  of its own by reference), its rule makers, `NonceStyles` and the set code. The entry went from 56,975 to
  43,325 bytes with no change of behaviour; `ProviderScope` is still shipped and loaded when a page has a
  provider of the server build, only no longer counted in the shared client entry.
- **Raising it is a decision, not a fix.** When a feature needs more, either the page's extra script
  is accepted (and the docs of Next.js say so) or code moves out of the client entry.
- Only the client entry (`index.mjs`) is measured: the server entry and the Next.js registry do not
  reach the shared client chunk.

## Limits

- It is an approximation of Next.js's estimate, not that estimate: Turbopack measures its own
  generated code, and the line was found on one app. Another app, or another version of Next.js, can
  draw it elsewhere.
- Measured with the JSDoc left out. With comments kept, the same check reads more bytes than
  Turbopack counts (0.9.0's entry measured 71,342 bytes with them), so the limit only holds for this
  build setting.
- The reader follows only imports written one per line, as the bundler writes them; a hand-written
  module with an import over several lines is not read.
