# native/

What the binding knows of the platform's own values: the objects it reads from `react-native`, the types of a native style and of a sheet entry, the theme in the platform's lengths, the lengths in `em`, units and the math on them, and `alpha`. Imports no other folder.

`index.ts` re-exports the names that other folders and the entries use. Each file has its sidecar `.md` and its tests beside it.

| File              | What it is for                                                                                  |
| ----------------- | ----------------------------------------------------------------------------------------------- |
| `alpha.ts`        | `alpha`: a color with an opacity.                                                               |
| `calc.ts`         | `add`, `subtract`, `multiply`, `divide`, `negate` and `rem` over numbers and percents.          |
| `em.ts`           | Finds the lengths in `em` of a style and turns them into points, or takes them out.             |
| `layoutDriver.ts` | The types of the layout transition the animation driver makes.                                  |
| `nativeStyle.ts`  | The types of a native style, of a sheet entry and of the input of `styled`.                     |
| `nativeTheme.ts`  | The theme with its lengths as numbers, and the keys it converts by default.                     |
| `platform.ts`     | The one place the binding imports the values of `react-native`, so a test can stand in for it.  |
| `shorthands.ts`   | The shorthands and the keys they cover, so the later key wins as on the web.                    |
| `units.ts`        | Reads `px`, `rem` and plain numbers into the numbers the platform takes, for the keys it knows. |
