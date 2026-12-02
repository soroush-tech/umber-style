# style/

The style of the binding as a whole: `createStyle`, which makes `styled`, `ThemeProvider`, `StyleSheet`, `useStyle`, `Global` and the rest for one theme and one engine, the wrappers `withTheme` and `withStyle`, and the default style that the entries read. Imports every other folder.

`index.ts` re-exports `createStyle.ts` and `defaultStyle.ts` for the entry of the client build; `index.server.ts` re-exports their server twins for the entry of the server build. Each file has its sidecar `.md` and its tests beside it.

| File                     | What it is for                                                                    |
| ------------------------ | --------------------------------------------------------------------------------- |
| `createStyle.server.ts`  | `createStyle` of the server build: puts the server parts together.                |
| `createStyle.ts`         | `createStyle` of the client build: puts the engine and the client parts together. |
| `createWrappers.ts`      | `withTheme` and `withStyle` over the two functions of one style, for both builds. |
| `defaultStyle.server.ts` | The default style of the server build.                                            |
| `defaultStyle.ts`        | The default style of the client build, shared by every copy of the binding.       |
| `defaultStyled.ts`       | The `styled` of a default style, a stand-in that reads the style once it is made. |
