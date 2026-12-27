# style/

The style of the binding as a whole: `createStyle`, which makes `styled`, `ThemeProvider`, `StyleSheet`, `useStyle` and the rest for one theme, the wrappers `withTheme` and `withStyle`, the default style the entries read, and `CacheProvider`. Imports every other folder.

`index.ts` re-exports the names that the entries use. Each file has its sidecar `.md` and its tests beside it.

| File                | What it is for                                                                      |
| ------------------- | ----------------------------------------------------------------------------------- |
| `at.ts`             | `at` of the core, which takes a style of the platform here.                         |
| `CacheProvider.ts`  | `CacheProvider`: renders its children, as there is no CSS to write.                 |
| `createStyle.ts`    | `createStyle` and `bindHolder`: puts the parts of the binding together for a theme. |
| `createWrappers.ts` | `withTheme` and `withStyle` over the two hooks of one style.                        |
| `defaultStyle.ts`   | The default style, shared by every copy of the binding.                             |
