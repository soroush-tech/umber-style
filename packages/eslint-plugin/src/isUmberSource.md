# isUmberSource.ts

## What it does

`isUmberSource(source, listed)` says whether an import source is UmberStyle's: the package of one platform
(`react-umber`, `vue-umber`, `react-native-umber`, `react-hybrid-umber`) or a subpath of one, a path of `umber-style`
under a platform (`umber-style/react`, `umber-style/vue/motion`; it has no other path), a package of the scope
(`@umber-style/core`, `@umber-style/react/internal`), or a module in `listed`, the `sources` setting of the user (`settings['umber-style'].sources`, #260).
`listedSources(context)` reads that setting from the rule's context
(in a plugin of `createPlugin` the context lists the library's modules there too, `createPlugin.md`). `listedRealParts(context)` reads the
`realParts` setting (#272) the same way: an array of strings, anything else is none; `no-token-arithmetic` uses it.

## Why it exists

The rules match imports from these sources only (the epic of the plugin, #238): a `styled` of another
library, or a `css` of the user's own, is never reported. The test of the source is one place, so no
rule has its own idea of what counts.

## The logic

```mermaid
flowchart TD
  source["import source"] --> exact{"a platform package, or umber-style under a platform?"}
  exact -->|yes| yes["true"]
  exact -->|no| scope{"starts with @umber-style/ ?"}
  scope -->|yes| yes
  scope -->|no| listed{"matches an entry of listed?"}
  listed -->|yes| yes
  listed -->|no| no["false"]
```

## Decisions

- The first segment of the specifier is compared whole: `umber-styles` and `umber-style-extra` are other
  packages. A relative path is never a match, even if it ends in `umber-style`.
- An entry of `sources` is compared with the specifier as written in the import. With no `*` it is an
  exact match (a package, a subpath, a relative path); with one it is a glob: `*` is any text inside a
  segment, `**` any text across segments, and `**/` may be empty. That is the whole grammar, built into a
  regular expression and kept by its text, with no dependency. A local module is matched by its text
  only: following the file's own re-exports would need analysis across files, which no rule does.
- A setting that is not an array is read as none, and an entry that is not a string is dropped: a bad
  setting never throws, it only lists less.
- Whether a given identifier came from such a source (the binding behind it) is not here: it needs the
  scope of the file, and `findImport.ts` does it.
