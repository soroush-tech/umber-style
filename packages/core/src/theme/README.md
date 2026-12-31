# theme/

Tokens and what is written from a theme: a theme object turned into variable references and declarations, the marks that set a token mode, the merge of a theme given to a provider, the comparisons of two themes, the theme classes and root rule a cache writes, and the live values a variable carries. Imports `dev` and `text`, and the types of the cache in `../cacheTypes.ts`, at the root of `src`.

`index.ts` re-exports the names that other folders and the entries use; the rest of the folder stays private to it. Each file has its sidecar `.md` and its tests beside it.

| File                   | What it is for                                                                                     |
| ---------------------- | -------------------------------------------------------------------------------------------------- |
| `choiceListeners.ts`   | The plugins of `configure` that take theme choices, told of each one.                              |
| `defineTheme.ts`       | `defineTheme`: makes the token modes of a theme part of it.                                        |
| `deviceScheme.ts`      | Whether the device prefers dark, and when that changes.                                            |
| `documentNonce.ts`     | The nonce of a page in the browser, read from a style or a script element.                         |
| `isPlainObject.ts`     | Whether a value is a plain object: made by a literal, or with no prototype.                        |
| `liveClass.ts`         | The live values a class reads: their names, attaching an element to them, recording unseen reads.  |
| `liveRules.ts`         | The shared state of live values: the declared handles by name, the unseen names and the counters.  |
| `liveValue.ts`         | The engine side of `useStyleValue`: a value read through a variable and the rule that declares it. |
| `mergeDeep.ts`         | `mergeDeep(base, override)`: an override laid over a base, never changing either.                  |
| `registered.ts`        | The `@property` rule of a token a theme registers.                                                 |
| `sameTheme.ts`         | Whether two themes have the same contents, and the memo that finds the first one seen.             |
| `sameView.ts`          | Whether two theme views hold the same thing.                                                       |
| `theme.ts`             | Turns the variable declarations of a theme into theme classes, root rules and names.               |
| `themeChoices.ts`      | The theme choices of a request: their keys, their check, and the attributes of `<html>`.           |
| `themeScript.ts`       | The text of the inline script that puts the stored theme name on `<html>` before the first paint.  |
| `themeSet.ts`          | Reads the props of a provider with `themes`: its settings, and the name it shows.                  |
| `themeSetBlocks.ts`    | The blocks of CSS of a theme set, at the root and for a nested provider.                           |
| `themeSwitch.ts`       | The client-side store of the chosen name of each switch (the page's, or a provider's `switchKey`). |
| `themeSwitchScript.ts` | The text of the inline script that sets the stored name on the element of a provider's own switch. |
| `themeInput.ts`        | What a theme provider is given, and how it is resolved and merged over the theme above.            |
| `themeRefs.ts`         | `ThemeRefs<T>`: the type of a theme as a web style function sees it, with references for tokens.   |
| `tokenMarks.ts`        | `variable`, `fallback`, `val` and `asIs`: the marks that give an object a token mode.              |
| `tokenMode.ts`         | The parts of the token modes that `tokens`, `tokenMarks` and `defineTheme` share.                  |
| `tokenOptions.ts`      | Reads the deprecated `rawKeys` option in one place.                                                |
| `tokens.ts`            | `createTokens`: a theme object into references, declarations and views.                            |
