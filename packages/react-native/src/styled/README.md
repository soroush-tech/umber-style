# styled/

The `styled` factory and the step that turns a style into the one the platform takes: keys picked, conditions matched, values converted. Imports `native`, `state`, `theme` and `window`.

`index.ts` re-exports the names that other folders use. Each file has its sidecar `.md` and its tests beside it.

| File               | What it is for                                                                            |
| ------------------ | ----------------------------------------------------------------------------------------- |
| `styled.ts`        | `createStyled`: the component factory, its states, media keys and pressable handling.     |
| `toNativeStyle.ts` | Turns one style object into the platform's style for the current theme, window and state. |
