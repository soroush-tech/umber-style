# script/

The inline script that applies a stored theme before the first paint: the component that renders the text the core makes. It has no hook and no context, so the client build and the server build share it. Imports no other folder.

`index.ts` re-exports the names that other folders and the entries use. `index.ts` is for the client build and `index.server.ts` for the server build: they export the same names, because the component has no hook and no context. Each file has its sidecar `.md` and its tests beside it.

| File              | What it is for                                                           |
| ----------------- | ------------------------------------------------------------------------ |
| `ThemeScript.tsx` | `ThemeScript`: a `<script>` with the text of `themeScript`, and a nonce. |
