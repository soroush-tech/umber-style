# registry/

The style registry of the Next.js App Router: the one component of the binding that imports `next`. It is a `'use client'` module, in the client build only. Imports `cache` and `server`.

`index.ts` re-exports `StyleRegistry` and its types for `internal.ts` (which `@umber-style/next` re-exports) and for the deprecated entry `../next.tsx`. The file has its sidecar `.md` and its tests beside it.

| File                | What it is for                                                                            |
| ------------------- | ----------------------------------------------------------------------------------------- |
| `StyleRegistry.tsx` | The component: a store for each request, written with the hook of Next.js on every flush. |
