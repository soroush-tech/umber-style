# The loader

Internal to the build: the loader that `withUmber` gives Turbopack. An app does not name it.

## API

```text
@umber-style/turbopack-next/loader
```

Its `default` export is a loader as webpack has them, with the options `out`, the folder the compile step wrote, and `version`, which changes with what is in it. For a module of which that step made code from this very text, it returns that code; otherwise the module as it is.

## Examples

There is nothing to write: [`withUmber`](withUmber.docs.md) adds the rule.
