# state/

What a component knows of its own state, and the conditions of a style that depend on it: `hovered`, `pressed`, `focused` and `disabled`, the schemes and the themes. Imports `native`.

`index.ts` re-exports the names that other folders use. Each file has its sidecar `.md` and its tests beside it.

| File             | What it is for                                                                                 |
| ---------------- | ---------------------------------------------------------------------------------------------- |
| `conditions.ts`  | The conditions of a native style, the key of a theme and the match against a state.            |
| `interaction.ts` | Reads the states of a component from its props and keeps hover and focus, with their handlers. |
