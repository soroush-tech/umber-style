# choices/

The theme choices of a request (`ThemeChoices` of the core) as the providers pass them down, for the providers and hooks of the client build. Imports no other folder.

`index.ts` re-exports the names that other folders use. Each file has its sidecar `.md`; its tests are beside the providers (`theme/themeChoices*.test.tsx`).

| File              | What it is for                                                                  |
| ----------------- | ------------------------------------------------------------------------------- |
| `themeChoices.ts` | The context of the choices: what a provider passes on and what the hooks start. |
