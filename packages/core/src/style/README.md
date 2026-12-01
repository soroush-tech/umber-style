# style/

The vocabulary of a style: the web style type, colour mixing, the keys of conditions and states, the stand-in for a theme value and the table of prefixed declarations. Imports `dev` only.

`index.ts` re-exports the names that other folders and the entries use; the rest of the folder stays private to it. Each file has its sidecar `.md` and its tests beside it.

| File                | What it is for                                                                                            |
| ------------------- | --------------------------------------------------------------------------------------------------------- |
| `alpha.ts`          | `alpha(color, opacity)`: a colour at an opacity, with a fallback, and the guards that read one.           |
| `at.ts`             | `at(key, style)`: a one-key object that can be spread into a web style.                                   |
| `scope.ts`          | The keys `@theme` and `@scheme`, their marker classes, the class string of a theme and the `@scope` rule. |
| `standIn.ts`        | A proxy that stands for the theme at a path, and the readers that tell one from any value.                |
| `state.ts`          | The state keys (`hovered`, `pressed`, `focused`, `disabled`) and the selector each is written as.         |
| `vendorPrefixes.ts` | The table of declarations that still need a prefixed form in a supported browser.                         |
| `webStyle.ts`       | `WebStyleObject`, the type of a style written for the web, and the property types it is built from.       |
