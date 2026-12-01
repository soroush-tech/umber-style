# cache/

The cache and everything that compiles into it or that it needs while it writes: the cache and its sheets, the serializer, the sheet entries, the theme classes, `@keyframes` and global rules, the template parser, the live values and the registry that copies of the engine share. These files import one another in a cycle (the cache calls the serializer, which reads a live value, which declares a rule on the cache), and a cycle cannot cross folders, so they stay in one. Imports `text`, `dev` and `style`.

`index.ts` re-exports the names that other folders and the entries use; the rest of the folder stays private to it. Each file has its sidecar `.md` and its tests beside it.

| File                   | What it is for                                                                                     |
| ---------------------- | -------------------------------------------------------------------------------------------------- |
| `cache.ts`             | `createCache`: classes, rules, theme variables, global rules and the sheets that hold them.        |
| `cacheRegistry.ts`     | The first cache of each prefix in each document, and the page check each prefix shares.            |
| `calc.ts`              | Arithmetic on tokens: `multiply`, `divide`, `add`, `subtract` and `negate`.                        |
| `classValues.ts`       | Splits the values given to `css` into styles to merge and class names to pass through.             |
| `contentMemo.ts`       | The memo of a cache that maps the contents of a merged style to the class made for it.             |
| `documentNonce.ts`     | The nonce of a page in the browser, read from a style or a script element.                         |
| `findInvalidValues.ts` | Lists the declared values no CSS property can take, and the unknown `@scheme` keys.                |
| `fingerprint.ts`       | The options of a cache that change its output, as one short text, and the diff of two.             |
| `globalStyles.ts`      | `globalStyles`: the handle of rules that are not a class (selectors and at-rules).                 |
| `keyframes.ts`         | `keyframes`: registers an animation and returns its name; the registry the cache reads.            |
| `liveValue.ts`         | The engine side of `useStyleValue`: a value read through a variable and the rule that declares it. |
| `scanStyleText.ts`     | Reads the CSS text of an engine's style element in one pass into what it holds.                    |
| `serialize.ts`         | Turns a style object into flat CSS rules and merges style objects.                                 |
| `sharedState.ts`       | One shared `Map` on `globalThis` for every copy of the packages, and `CORE_VERSION`.               |
| `sheetEntry.ts`        | Makes and reads the entries a sheet holds for each name.                                           |
| `styleTypes.ts`        | The types an app annotates a style with and the shapes `styled`, `css()` and the tags take.        |
| `templateStyle.ts`     | Reads the CSS text of a tagged template into a style object.                                       |
| `theme.ts`             | Turns the variable declarations of a theme into theme classes, root rules and names.               |
| `themedEntry.ts`       | The handles of a sheet made from a function of the theme.                                          |
