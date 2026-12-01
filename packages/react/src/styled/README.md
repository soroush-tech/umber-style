# styled/

`styled`: the factory of the client build, its server twin, and what both share. Imports `cache` and `server`.

`index.ts` re-exports `createStyled`; `index.server.ts` re-exports the server one. Each file has its sidecar `.md` and its tests beside it.

| File               | What it is for                                                                              |
| ------------------ | ------------------------------------------------------------------------------------------- |
| `styled.server.ts` | `styled` of the server build: renders the element with its class and sends the style texts. |
| `styled.ts`        | `styled` of the client build: makes the class in the cache in use and renders the element.  |
| `styledParts.ts`   | What both builds share: the styler of a component and what one render of it resolves to.    |
