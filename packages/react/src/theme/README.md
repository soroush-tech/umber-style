# theme/

The providers of a theme: the `ThemeProvider` of the client build and its server twin, what every provider shares, the readers of the theme, and the merge of a theme that crossed from a server component. Imports `cache` and `server`.

`index.ts` re-exports the names that other folders use; the rest of the folder stays private to it. `index.server.ts` re-exports the server provider, and `ThemeScope` and `useThemeClass` (client references), for the files of the server build. Each file has its sidecar `.md` and its tests beside it.

| File                      | What it is for                                                                                               |
| ------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `providerState.ts`        | What every provider shares: the marks, the contexts of a prefix, `completeTheme`.                            |
| `hydratedContext.ts`      | What a provider gave at its first render, which the render of a late hydration reads.                        |
| `ProviderScope.tsx`       | The browser part of a server provider (re-exports what `providerState.ts` holds).                            |
| `useIsServerHtml.ts`      | Whether a provider is in the HTML a server sent, so whether its inline script can run.                       |
| `useSwitchName.ts`        | The name that the switch of a provider shows, and what the provider does to hold the switch.                 |
| `keepRootRule.ts`         | Leaves one root rule of a prefix in the style elements React keeps.                                          |
| `ThemeProvider.server.ts` | `ThemeProvider` of the server build: no hook, no context, a theme that crosses to client components as data. |
| `ThemeProvider.tsx`       | `ThemeProvider` of the client build: merges the theme, declares it in the cache and gives it to the subtree. |
| `ThemeValue.tsx`          | The readers of the theme of one style: `useTheme`, the view function styles read, `ThemeScope`.              |
| `DefaultThemeScope.tsx`   | `ThemeScope` and `useThemeClass` of the default style, as a client reference of the server build.            |
| `crossedTheme.ts`         | Merges a theme that crossed from a server component over the one below it.                                   |
| `plainTheme.ts`           | Keeps the part of a theme that is plain data, and lists what it left out.                                    |
