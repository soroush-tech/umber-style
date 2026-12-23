# unitHelpers.ts

## What it does

`createCallFix(context, api, node, helper, value)` makes the fix that replaces `node` with `helper(value)`
(`px(4)`, `rem(1.5)`, `em(-0.05)`, `ms(150)`, `s(0.2)`) and makes the call work: it adds the import of the helper, or finds it
already there. It gives `null` where a fix would be wrong. `prefer-unit-helpers` (as a fix),
`no-bare-theme-length` and `no-token-arithmetic` (as suggestions) use it. The helper is a unit helper
(`px`, `rem`, `em`, `ms`, `s`) or one of the arithmetic of the engine (`add`, `subtract`, `multiply`, `divide`,
`negate`); every binding exports all of them.

## Why it exists

A rewrite to `px(4)` that leaves `px` undefined is a worse file than the one it started from. The import is
part of the fix, in one place, so both rules make the same one.

```mermaid
flowchart TD
  start["helper wanted"] --> has{"the file imports it from an UmberStyle package?"}
  has -->|yes| local["use its local name (px as p -> p(4))"]
  has -->|no| space{"the API came through import * as U?"}
  space -->|yes| ns["U.px(4), no import to add"]
  space -->|no| taken{"the name px is another binding here?"}
  taken -->|yes| none["null: no fix"]
  taken -->|no| add["px(4), and ', px' after the last named import of the API's own declaration"]
```

## Decisions

- **The import goes into the declaration the API came from**: the same UmberStyle package, so the helper
  is one the package exports (every binding exports `px`, `rem`, `em`, `ms` and `s`). Each report makes its own fix,
  so there is no "mixed" case to settle: a file with two APIs from two packages gets the helper from the
  package of the theme that is fixed first, and the other fix finds the import there.
- **A helper the file already imports is used, under its name**, from any UmberStyle package: a second
  `import { px }` would declare the name twice.
- **No fix over another binding of the name.** A local `px` that is not UmberStyle's would be called
  instead; the rule reports and leaves the file as it is.
- **Fixes overlap on purpose.** Every fix that adds the import spans from the import to the literal, so a
  tool applies one of them in a pass and the rest in the next ones (ESLint up to ten passes, and
  `oxlint --fix` runs again to finish). Once the import is there, the fixes are literals only and do not
  overlap. `loading.test.ts` runs both tools to the end.
