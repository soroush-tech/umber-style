# gen-readmes.mjs

## What it does

`pnpm gen:readmes` fills the generated regions of the `README.md` of each publishable package (every
folder of `packages/` whose `package.json` is not `private`), formats the result with `oxfmt`, and writes
the file when it changed. With `--check` it writes nothing and exits 1 when a README is stale or a region
cannot be filled (a missing example file or region, a missing page, anchor or region of `docs/`).

## Why it exists

A package README is generated around hand-written lines from the passing tests of
`packages/umber-style/readme-examples/` and from `docs/`, so that it cannot say what they do not. The
decisions are in `readme-gen.mjs` (see `readme-gen.md`), which has the tests; this file reads and
writes the files and runs the formatter, so it has none, as `gen-publish-options.mjs` has none.
`.husky/pre-commit` and the lint job of `.github/workflows/ci.yml` run it with `--check`.

## The logic

```mermaid
flowchart TD
  scan["packages/ with a package.json, not private"] --> each["each package"]
  each --> read{"README.md exists?"}
  read -->|no| miss["problem"]
  read -->|yes| render["renderReadme"]
  render --> bad{"problems?"}
  bad -->|yes| collect["collect, skip the file"]
  bad -->|no| fmt["oxfmt --stdin-filepath"]
  fmt --> same{"same as the file?"}
  same -->|yes| next["next package"]
  same -->|no| mode{"--check?"}
  mode -->|yes| stale["list it as stale"]
  mode -->|no| write["write the file"]
  collect --> done
  stale --> done
  write --> done["exit 1 for problems or, with --check, stale files; else report"]
```

## Decisions

- The formatter is run by node on the file its package names (`node_modules/oxfmt/bin/oxfmt`), not by
  `pnpm exec`: no shell, so nothing to quote on Windows.
- A README with a problem is never written, so a half-filled file does not replace a good one.

## Limits

- It does not check that the example tests pass: `pnpm test` of `umber-style` does, in the same CI run.
- It needs `oxfmt` installed, which the workspace has.
