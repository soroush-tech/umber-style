# conditions.ts

## What it does

Decides whether a condition key in a style (`when(theme)`, `when('dark')`, `whenScheme('dark')` or `state('pressed')`) holds
right now. It gives `when` its key (`createNativeThemeKey`), reads the scheme name a provider was given
(`readSchemeName`), and answers `matchesCondition(key, current, interaction?)` against the nearest
provider's `NativeCondition` and, for a state key, the `InteractionState` of the component.

## Why it exists

On the web a condition becomes a CSS scope or scheme rule that the browser's cascade settles. React Native
has no cascade, so the binding keeps the condition key in the style and compares it at render time against
the theme object and color scheme of the nearest provider. The key syntax and `readCondition` are the
core's; this file adds the native meaning of a theme key: an id that stands for one theme object, compared
by identity. Importers: `../theme/ThemeValue.tsx` (`readSchemeName`, `NativeCondition`), `../styled/toNativeStyle.ts`
(`matchesCondition`), `../style/createStyle.ts` (`createNativeThemeKey`), `../styled/styled.ts` (the type).

## The logic

```mermaid
flowchart TD
  named["when(name)"] --> nk["createThemeNameKey(name): @theme name:dark"]
  when["when(theme)"] --> known{"theme object has an id?"}
  known -->|"no"| mint["new id n0, n1, ... stored both ways"]
  known -->|"yes"| reuse["same id"]
  mint --> key["createThemeKey(id)"]
  reuse --> key
  m["matchesCondition(key, current, interaction)"] --> st{"readState: a state key?"}
  st -->|"yes"| inter["interaction of that state is true?"]
  st -->|"no"| at{"readAttributeKey: an attribute key?"}
  at -->|"yes"| attr["its name is in interaction.attributes?"]
  at -->|"no"| rc{"readCondition: a condition key and a current?"}
  rc -->|"no"| f["false"]
  rc -->|"yes"| kind{"kind"}
  kind -->|"name"| nm["current.name is the name?"]
  kind -->|"theme"| cmp["themesById(id) is current.theme?"]
  kind -->|"scheme"| sch["current.colorScheme, else the system scheme, equals the scheme?"]
```

## The data

`InteractionState` is `{ hovered?, pressed?, focused?, disabled?, attributes? }`, booleans named as the platform names
them (`Pressable` gives `{ pressed }`); a state that is not given does not hold. `attributes` lists the data
attributes that are on (`['data-on']`): an attribute key `&[data-on]` (`readAttributeKey` reads its name; the
web selector that tests for an attribute) holds when its name is in it. It is how the toggle and enter triggers of
`@umber-style/motion` apply here, with no new state name in the core. `../styled/styled.ts` makes it
(`interaction.ts`), `../styled/toNativeStyle.ts` passes it down.

`NativeCondition` is `{ theme: object | undefined, colorScheme: SchemeName | undefined, name?: string }`: the
object given to the nearest provider's `theme` prop (the base theme with no provider), the scheme of the
nearest provider that has one, and the name that the nearest provider with `themes` shows (undefined when none
is above). `when(name)` is the key of the core's `createThemeNameKey`, the same text as on the web, and holds
when `name` is that name: a follower shows the name of the set above it, so a provider given one `theme` inside
a set does not change it, as on the web, where the attribute above decides. The id table is two maps, `themesById` (a `Map`) and `idsByTheme` (a `WeakMap`), with ids
`n0`, `n1`, and so on.

## What it guarantees

- The same theme object always gets the same id, so equal `when(theme)` calls give equal keys.
- The tables are shared state under the name `react-native.theme-ids@1`, so two copies of the binding in one
  program never give one id to two themes (the comment on the declaration says so; `../copies.test.tsx`).
- `matchesCondition` returns `false` for a key that is not a condition key, and for no `current`; a state key
  is decided by `interaction` alone, and with no `interaction` it does not hold.
- A scheme key with no scheme on the provider falls back to `Appearance.getColorScheme()`.
- `readSchemeName` maps anything but `'light'` or `'dark'` (`light dark`, nothing) to `undefined`.

## Decisions

- The theme is matched by identity of the object given to `ThemeProvider`, not by its contents.
  `../theme/ThemeValue.tsx` stores that given object (not the merged one) in the condition for this reason.
- Ids are counted (`n` plus the table size), which is why the tables must be shared between copies.

## Limits

- `themesById` is a `Map` that holds each theme object for the life of the program (not weak), so an object
  passed to `when` is never freed. The code shows it; no reason is recorded.
- The `colorScheme` argument of `when` is not used on this platform (`../types.ts`).
