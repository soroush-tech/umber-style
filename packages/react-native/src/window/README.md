# window/

The window and the system settings: the media keys of a style, the state of the window that they are matched against, the warnings of a development build, and the guard that freezes a theme given to app code. Imports `native`.

`index.ts` re-exports the names that other folders and the entries use. Each file has its sidecar `.md` and its tests beside it.

| File             | What it is for                                                                             |
| ---------------- | ------------------------------------------------------------------------------------------ |
| `devGuard.ts`    | Wraps a theme in development so a write throws, and names the owner of a style function.   |
| `mediaQuery.ts`  | Reads a media key and matches it against the state of the window.                          |
| `warnStyle.ts`   | The warnings of the binding, printed in development.                                       |
| `windowState.ts` | Reads the window, the color scheme and reduced motion, and the hooks that follow a change. |
