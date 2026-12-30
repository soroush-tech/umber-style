# cache/

The cache of an engine and the parts that make it: the options and the state the parts share, the making of a class, the writing of rules (layers, theme classes, `@property` and `@keyframes`), the held classes, the entries, the global rules, the reading of the page a server rendered, the CSS of one page, and the sheets that hold the rules. Imports `dev`, `sheet`, `state`, `style`, `text` and `theme`, and the types of the cache in `../cacheTypes.ts`, which sits at the root of `src` so that the folders below this one can name `Cache` without importing it.

`index.ts` re-exports the names that other folders and the entries use; the rest of the folder stays private to it. Each file has its sidecar `.md` and its tests beside it.

| File                   | What it is for                                                                                                    |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `adoptPage.ts`         | Reads the style elements of the page, now and as they arrive, and takes in what a server wrote.                   |
| `cache.ts`             | `createCache`: reads the options, makes the state and the parts, and puts the members together.                   |
| `cacheRegistry.ts`     | The first cache of each prefix in each document, and the page check each prefix shares.                           |
| `carryStyles.ts`       | What the composing values of a class carry from the classes under it.                                             |
| `cacheState.ts`        | The types of what the parts of a cache share, and the layers.                                                     |
| `classValues.ts`       | Splits the values given to `css` into styles to merge and class names to pass through.                            |
| `contentMemo.ts`       | The memo of a cache that maps the contents of a merged style to the class made for it.                            |
| `extractPage.ts`       | The full rules of a theme, and the CSS of one page found from the classes it holds.                               |
| `findInvalidValues.ts` | Lists the declared values no CSS property can take, and the unknown `@scheme` keys.                               |
| `fingerprint.ts`       | The options of a cache that change its output, as one short text, and the diff of two.                            |
| `makeClass.ts`         | Makes a class from the values given to `css`: merge, name, memos; the held classes and the entries.               |
| `refusedCache.ts`      | The cache with other options than the server's: it holds nothing and throws at its first use.                     |
| `resetEpoch.ts`        | The count of `resetForTests` calls, which each cache compares to forget its root state.                           |
| `scanStyleText.ts`     | Reads the CSS text of an engine's style element in one pass into what it holds.                                   |
| `sheets.ts`            | The sheets a cache writes to: in memory, in a document, and the one a cache makes for itself.                     |
| `valueReports.ts`      | What a cache with the development checks says about a value no CSS property takes.                                |
| `writeRules.ts`        | Writes rules into the sheet: layers, a rule once, themes, the root rule, `@property`, `@keyframes`, global rules. |
