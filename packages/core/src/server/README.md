# server/

What a server render needs: the style elements of a cache, the CSS of one page found from its markup, the nonce source of a request and the shape of the cache that set-ups read. Imports `cache` and `text`.

`index.ts` re-exports the names that other folders and the entries use; the rest of the folder stays private to it. Each file has its sidecar `.md` and its tests beside it.

| File               | What it is for                                                                                  |
| ------------------ | ----------------------------------------------------------------------------------------------- |
| `extractStyles.ts` | Turns what a cache holds into style elements, and the CSS of one page from its finished markup. |
| `nonceSource.ts`   | Where the nonce of a request comes from, set once and read by the server build.                 |
| `renderContext.ts` | Records the root themes a server render declared in its context, and reads them back.           |
| `scanHtml.ts`      | Reads a finished HTML document for its classes, style element keys and global markers.          |
| `umberCache.ts`    | The types of the cache as server-rendering set-ups read it.                                     |
