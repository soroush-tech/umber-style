# global/

The global styles: `Global` of the client build, its server twin, and the client component that lets a cache take over the rules a server component wrote. Imports `cache` and `server`.

`index.ts` re-exports `createGlobal`; `index.server.ts` re-exports the server one. Each file has its sidecar `.md` and its tests beside it.

| File               | What it is for                                                                                    |
| ------------------ | ------------------------------------------------------------------------------------------------- |
| `Global.server.ts` | `Global` of the server build: sends the rules of a set once for a request, as elements.           |
| `Global.ts`        | `Global` of the client build: inserts the rules of a set into the cache and takes them out again. |
| `GlobalRelease.ts` | The browser part of the server `Global`: has the cache of the prefix take the rules over.         |
