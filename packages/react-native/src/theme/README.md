# theme/

The theme of a component: the contexts and readers that give a style its theme, and the sheet that is a function of the theme. Imports `native`, `state` and `window`.

`index.ts` re-exports the names that other folders use. Each file has its sidecar `.md` and its tests beside it.

| File             | What it is for                                                                      |
| ---------------- | ----------------------------------------------------------------------------------- |
| `ThemeValue.tsx` | `createThemeValue`: the providers and the hooks that read the theme of one style.   |
| `themedStyle.ts` | A sheet entry that is a function of the theme, resolved when the component renders. |
