# theme/

Tokens: a theme object turned into variable references and declarations, the marks that set a token mode, the merge of a theme given to a provider and the comparisons of two themes. Imports `dev` only.

`index.ts` re-exports the names that other folders and the entries use; the rest of the folder stays private to it. Each file has its sidecar `.md` and its tests beside it.

| File              | What it is for                                                                          |
| ----------------- | --------------------------------------------------------------------------------------- |
| `defineTheme.ts`  | `defineTheme`: makes the token modes of a theme part of it.                             |
| `mergeDeep.ts`    | `mergeDeep(base, override)`: an override laid over a base, never changing either.       |
| `registered.ts`   | The `@property` rule of a token a theme registers.                                      |
| `sameTheme.ts`    | Whether two themes have the same contents, and the memo that finds the first one seen.  |
| `sameView.ts`     | Whether two theme views hold the same thing.                                            |
| `themeInput.ts`   | What a theme provider is given, and how it is resolved and merged over the theme above. |
| `tokenMarks.ts`   | `variable`, `fallback`, `val` and `asIs`: the marks that give an object a token mode.   |
| `tokenMode.ts`    | The parts of the token modes that `tokens`, `tokenMarks` and `defineTheme` share.       |
| `tokenOptions.ts` | Reads the deprecated `rawKeys` option in one place.                                     |
| `tokens.ts`       | `createTokens`: a theme object into references, declarations and views.                 |
