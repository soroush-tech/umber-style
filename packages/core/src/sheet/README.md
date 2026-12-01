# sheet/

The style list of a component and the sheet that reads it: what a `style` prop holds, flattened, and the split of a list into a base and a props part. Imports `cache`, `dev` and `style`.

`index.ts` re-exports the names that other folders and the entries use; the rest of the folder stays private to it. Each file has its sidecar `.md` and its tests beside it.

| File              | What it is for                                                                  |
| ----------------- | ------------------------------------------------------------------------------- |
| `flattenStyle.ts` | Reads what a `style` prop holds into a flat list for the cache to merge.        |
| `styleBase.ts`    | Splits the style list into a base and a props part, and calls a style function. |
| `styleList.ts`    | Makes the style list of a styled component and the label that names it.         |
