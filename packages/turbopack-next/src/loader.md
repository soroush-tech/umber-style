# loader.ts

The entry that the rule of Turbopack names (`@umber-style/turbopack-next/loader`). It holds no logic: its default export is the loader of the compiler, and `packages/compiler/src/loader.md` has the model. It is an entry of this package because the app installs this package alone.

```mermaid
flowchart LR
  rule["turbopack.rules, set by withUmber"] --> loader["loader.ts"] --> compiler["@umber-style/compiler/loader"]
```
