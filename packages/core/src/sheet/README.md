# sheet/

What a component's styles are before they reach the cache: the entries a sheet holds (and the handles of a sheet made from a function of the theme), the style list of a component flattened and split into a base and a props part, the CSS text of a template, `keyframes` and the handle of global styles, and the types an app annotates a style with. Imports `dev`, `state`, `style` and `text`, and the types of the cache in `../cacheTypes.ts` and of the engine in `../types.ts`, both at the root of `src`.

`index.ts` re-exports the names that other folders and the entries use; the rest of the folder stays private to it. Each file has its sidecar `.md` and its tests beside it.

| File               | What it is for                                                                              |
| ------------------ | ------------------------------------------------------------------------------------------- |
| `flattenStyle.ts`  | Reads what a `style` prop holds into a flat list for the cache to merge.                    |
| `globalStyles.ts`  | `globalStyles`: the handle of rules that are not a class (selectors and at-rules).          |
| `keyframes.ts`     | `keyframes`: registers an animation and returns its name; the registry the cache reads.     |
| `sheetEntry.ts`    | Makes and reads the entries a sheet holds for each name.                                    |
| `styleBase.ts`     | Splits the style list into a base and a props part, and calls a style function.             |
| `styleList.ts`     | Makes the style list of a styled component and the label that names it.                     |
| `styleTypes.ts`    | The types an app annotates a style with and the shapes `styled`, `css()` and the tags take. |
| `templateStyle.ts` | Reads the CSS text of a tagged template into a style object.                                |
| `themedEntry.ts`   | The handles of a sheet made from a function of the theme.                                   |
