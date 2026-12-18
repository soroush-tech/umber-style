# cache/

The cache of the binding: the provider that gives a subtree its cache, and the watch that warns when a provider gives a cache of another prefix. Both belong to the client build; the server build exports the provider as a client reference. Imports no other folder.

`index.ts` re-exports the names that other folders and the entries use. `index.server.ts` re-exports `CacheProvider` alone, for the server build, which exports it as a client reference: the server build makes no context, and the watch is not in it. Each file has its sidecar `.md` and its tests beside it.

| File                     | What it is for                                                             |
| ------------------------ | -------------------------------------------------------------------------- |
| `CacheProvider.tsx`      | The context that gives a subtree a cache, and the hook that reads it.      |
| `watchProvidedCaches.ts` | Warns once when a provider gives a cache whose prefix is not the engine's. |
