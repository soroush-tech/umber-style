# hooks/

The hooks of the binding that no provider owns: `useMediaQuery`, `useSwitchTheme`, `useStyleValue` and `useCache`. Imports `cache`.

`index.ts` re-exports the names that other folders and the entry use; `index.server.ts` re-exports the `useStyleValue` of the server build, and `useMediaQuery` and `useSwitchTheme`, which the server build exports as client references. Each file has its sidecar `.md` and its tests beside it.

| File                      | What it is for                                                                                  |
| ------------------------- | ----------------------------------------------------------------------------------------------- |
| `useMediaQuery.ts`        | Whether a media query matches, and a new render when the answer changes.                        |
| `useCache.ts`             | `useCache` of the client build: the cache of the nearest `CacheProvider`, else the style's own. |
| `useSwitchTheme.ts`       | The name of a switch of a theme set, and the function that chooses another (the core's store).  |
| `useStyleValue.server.ts` | `useStyleValue` of the server build.                                                            |
| `useStyleValue.ts`        | `useStyleValue` of the client build: a value of a CSS variable that a component sets in place.  |
