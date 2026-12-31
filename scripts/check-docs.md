# check-docs.mjs

## What it does

The `check:docs` script of the root `package.json`: lists the tracked and untracked-but-not-ignored
Markdown files (`git ls-files --cached --others --exclude-standard`), runs `findReservedIds` over every
one and `findDeadLinks` over those under `docs/`, the `README.md` of each package and the reference pages beside the code (`*.docs.md`, and `*.demo.mdx`, which is listed for this) (with the GitHub base
of the repository, so its absolute links are checked as the files they name), prints one line for each problem and exits 1, or
prints a count and exits 0.

## Why it exists

A reserved node id breaks a sidecar graph and a renamed heading kills the links to it. The decisions are
in `docs-check.mjs` (see `docs-check.md`), which has the tests; this file only reads files and joins
paths, so it has none. `.husky/pre-commit` and the lint job of `.github/workflows/ci.yml` run it.

## The logic

```mermaid
flowchart TD
  list["git ls-files: Markdown pages"] --> each["each page"]
  each --> ids["findReservedIds"]
  each --> underDocs{"docs/, a README or a reference page?"}
  underDocs -->|yes| links["findDeadLinks, paths resolved from the repository root"]
  ids --> any{"any problem?"}
  links --> any
  any -->|yes| fail["print the lines, exit 1"]
  any -->|no| ok["print the count, exit 0"]
```

## Limits

- It has no test file: the logic worth testing is in `docs-check.mjs`.
- Links are checked in `docs/`, the package READMEs and the reference pages; sidecars are checked for graphs only.
