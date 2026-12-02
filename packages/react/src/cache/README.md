# cache/

The cache of the binding: the provider that gives a subtree its cache, and the watch that warns when a provider gives a cache of another prefix. Both belong to the client build only. Imports no other folder.

`index.ts` re-exports the names that other folders and the entries use. There is no `index.server.ts`: the server build has no context to carry a cache, and no file of it imports this folder. Each file has its sidecar `.md` and its tests beside it.

| File                     | What it is for                                                             |
| ------------------------ | -------------------------------------------------------------------------- |
| `CacheProvider.tsx`      | The context that gives a subtree a cache, and the hook that reads it.      |
| `watchProvidedCaches.ts` | Warns once when a provider gives a cache whose prefix is not the engine's. |
