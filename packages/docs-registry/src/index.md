# index.ts

## What it does

The registry of the reference pages: for each public API of a package its package, entry, name and
route, and the two files that document it, `<Name>.docs.md` and `<Name>.demo.mdx`, beside its code.
The docs site is built from it (#8).

## Why it exists

A reference beside the code is found by nobody unless something lists it, and an export added without
one is not seen. `index.test.ts` compares the registry with the files on disk and with the source of
each entry of each package, so both are failures.

## The data

`pages` is written by hand: one record for a page, with the names it documents by the entry that
exports them. `apis` is derived from it, one record for each entry and name. Names that belong
together share a page, and one name of one entry is on one page only.

A package may export a name of another one again (`alpha` of the core from `@umber-style/react`). The page
of the package it comes from lists it in `also`, by the folder and entry of the other one, and `apis` has a
record for both with the same files, so nothing is written twice.

`reexports` lists the entries that only export others again, which have no page (see `reexports.md`).

The entry `./internal` is for the packages of the family, not for apps: the test does not read it.

The route of a page is an import path without the scope: `/<package>/<name>/` for a page of the root
entry (`/motion/spring/`), `/<package>/<entry>/` for the page of another entry (`/motion/react/`,
`/motion/react-hybrid/layout/`). Such a page is named after its entry (`react.docs.md`), except the
one of the layout subpaths, named after the hook they export.

```mermaid
flowchart TD
  pages["pages"] --> apis["apis: one for each entry and name"]
  pages --> files{"both files on disk, and no other on disk?"}
  apis --> exports{"same as the exports of each entry's source?"}
  publishable["publishable packages"] --> done{"in pages, or in reexports?"}
```

## What the test holds a page to

- The reference has a title, an intro, `## API`, `## Examples` and, if it has limits, `## Limits`
  last, and it names every export of its page.
- The reference names no test file and has no link to itself.
- The demo page has the same title and a fenced block marked `live`, unless `isLive` is false (nothing
  to run in a web page).
- Every `ts` and `tsx` block that is not `live` is in a test file (see `examples.md`). The guide
  `docs/motion.md` is held to this too.

## Limits

- A publishable package is documented as a whole: there is no list of packages still to be done.
- Whether a live demo runs is checked by the tests of its own package, not here.
- The test reads the files of other packages, so a change there can fail it.
