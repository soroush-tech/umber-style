# client-directives.mjs

## What it does

The pure part of the `'use client'` check of `smoke-packed.mjs`, with no file access:

- `isShippedSource(path)`: whether a path under a package's `src` is code that ships (a `.ts` or
  `.tsx` that is not a test, a benchmark or a declaration).
- `listBuiltFiles(path)`: the `.mjs` and `.cjs` that an unbundled build makes of it, under `dist`.
- `readDirectives(source)`: the directives of a module, the string statements of its prologue.
- `findLostDirectives(sources, readSource, readBuilt)`: the built files that lost the `'use client'`
  of their source, missing or without it, and how many client sources were checked.
- `findMovedFunctions(path, name, readBuilt)`: the built files of a client source that do not declare
  its function `name` themselves. `smoke-packed.mjs` asks it for `InViewStarter` of `@umber-style/motion`,
  whose package is built into chunks: a build that moved the body into the shared chunk left a file with
  the directive that only re-exported it, and the server rendered the plain function (#394).

## Why it exists

Eight source files of `@umber-style/react` start with `'use client'`: the provider and the parts that
read or give a context, subscribe to the browser or run an effect, and the Next.js registry. One file of `@umber-style/react-native` does too (`theme/ThemeValue.tsx`), for a set-up that renders its components from a server component; the check reads every package the same way. A server
component of the App Router imports them from the package and renders them; the directive is what makes
Next.js run them as client components. Without it, it runs their context and hooks on the server and the
app fails ("createContext only works in Client Components").

The build keeps the directive because it writes one output file for each source file
(`unbundle: true`): the bundler drops a directive when it merges files into a chunk, and warns
(`MODULE_LEVEL_DIRECTIVE`) on every such file whether it merges or not. The fixture apps run on the
packages' source, which always has the directive, so a build that lost it would pass every test. This
check reads the packed tarball, what npm would ship ([#148](https://github.com/soroush-tech/umber-style/issues/148)).
`client-directives.test.mjs` tests it at 100% (`pnpm test:scripts`).

## The data

- `sources` are paths under `src`, with `/` separators (`theme/ThemeProvider.tsx`); `smoke-packed.mjs`
  lists them with `isShippedSource`.
- A built file is at the same path under `dist`, as `.mjs` and `.cjs`: the layout of an unbundled
  build.
- A directive prologue is the run of string statements at the top of a module, before any other
  statement, with whitespace and comments between them. The source writes `'use client'` on its first
  line; the build writes `"use client";`, and a CommonJS file may follow it with `"use strict";`.

## The logic

```mermaid
flowchart TD
  sources["shipped source files of src"] --> read["readDirectives of each"]
  read --> client{"'use client' in its prologue?"}
  client -->|no| skip["not checked"]
  client -->|yes| built["its dist .mjs and .cjs"]
  built --> exists{"in the tarball?"}
  exists -->|no| missing["lost: missing"]
  exists -->|yes| kept{"'use client' in its prologue?"}
  kept -->|no| nodir["lost: no directive"]
  kept -->|yes| ok["kept"]
```

`readDirectives` skips a byte order mark, whitespace and comments, then reads a string in single or
double quotes. It counts it as a directive only when the statement ends there: a `;`, a line break or
the end of the file after it, past spaces and tabs. A string followed by more of an expression
(`'use client'.length`) is no statement of its own, and ends the prologue.

## Decisions

- Both formats are checked. Next.js reads the ES module, but a set-up that resolves the `require`
  condition reads the CommonJS file, and the two builds can differ.
- A file missing from the build counts as lost: if the bundler merged it into a chunk, the directive
  is gone with it.
- A package with no client file prints nothing: the check line names how many files it covered.
- The directive is read from the prologue, not searched for anywhere in the file: a `'use client'`
  after an import does nothing in a bundler, and must not pass.

## Limits

- A string statement followed by a comment on the same line (`'use client' // why`) ends the prologue
  there; the sources and the build write none.
- It knows a built file by the path of its source: that of an unbundled build, and of an entry of a
  build into chunks. A client module of such a package that is no entry would show as missing, which is
  the failure the check is for, but the message would not say where the code went.
- `findLostDirectives` does not read where the code of a file is. `findMovedFunctions` does, for the one
  function it is asked for.
- It checks that the directive is in the tarball, not what a framework does with it: that is the
  App Router fixture's work, on source.
