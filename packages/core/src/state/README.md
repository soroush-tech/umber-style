# state/

What every copy of the packages shares in one program: one `Map` on `globalThis`, and the version of the core that the copies compare. Imports `dev` only.

`index.ts` re-exports the names that other folders and the entries use; the rest of the folder stays private to it. Each file has its sidecar `.md` and its tests beside it.

| File             | What it is for                                                                       |
| ---------------- | ------------------------------------------------------------------------------------ |
| `sharedState.ts` | One shared `Map` on `globalThis` for every copy of the packages, and `CORE_VERSION`. |
