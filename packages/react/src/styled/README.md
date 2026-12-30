# styled/

`styled`: the factory of the client build, its server twin, and what both share. Imports `cache` and `server`.

`index.ts` re-exports `createStyled` and `createDirection`; `index.server.ts` re-exports the server `createStyled` and the same `createDirection`. Each file has its sidecar `.md` and its tests beside it.

| File                       | What it is for                                                                                   |
| -------------------------- | ------------------------------------------------------------------------------------------------ |
| `browserEffects.server.ts` | What the server build renders so that the effects of an element's values start in a browser.     |
| `Direction.ts`             | `createDirection`: `Direction`, an area in one direction as a `div` with `dir`, for both builds. |
| `liveRef.ts`               | The ref that attaches an element to the live values it reads, and passes the user's `ref` on.    |
| `styled.server.ts`         | `styled` of the server build: renders the element with its class and sends the style texts.      |
| `styled.ts`                | `styled` of the client build: makes the class in the cache in use and renders the element.       |
| `styledParts.ts`           | What both builds share: the styler of a component and what one render of it resolves to.         |
