# dev/

The development-time checks: warnings that fire once, the guard of the theme a function is given, and the checkers of a live page and of a browser's support. Imports `text` only.

`index.ts` re-exports the names that other folders and the entries use; the rest of the folder stays private to it. Each file has its sidecar `.md` and its tests beside it.

| File                             | What it is for                                                                                             |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `devChecks.ts`                   | Reads `NODE_ENV`, makes the warners and the page check that schedules a run after the rules are written.   |
| `findMissingStyles.ts`           | Inspects a live page for a class with no rule, a variable with no value, and a global rule with no effect. |
| `findUnsupportedDeclarations.ts` | Returns a message for each declaration of a rule text that the browser does not support.                   |
| `repeatedStyled.ts`              | The watch of a styled component that is made again and again (as inside a render), which warns once.       |
| `referenceKeys.ts`               | Wraps a theme in a guard that throws on a write and warns on a key the theme does not have.                |
