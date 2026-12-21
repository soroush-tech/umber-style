# types.ts

## What it does

Holds the types of the engine's public surface that no one file owns: `EngineOptions` (the options of
`createEngine`), `ColorScheme`, the style function types (`StyleResult`, `StyleFunction`, `StyleInput`),
`StylerOptions`, the sheet types (`SheetStyles`, `SheetInput`, `ObjectSheet`, `SheetEntries`,
`ThemedSheet`), the `Theme` interface that every API is typed with, and `Register`, where an app names its themes,
which give `Theme` its shape. No runtime code.

## Why it exists

The engine and the three bindings talk in these types: a binding passes `EngineOptions` to the engine, a
styled component is made from `StyleInput` values, a sheet is made from `SheetInput`. Core owns them so
that the bindings share one definition. `Theme` is the one an app extends by declaration merging:
`declare module '@umber-style/core' { interface Theme extends MyTheme {} }`. Importers: `./engine/createEngine.ts`,
`./sheet/styleBase.ts`, `./sheet/styleTypes.ts`, `./engine/css.ts` and `index.ts`.

## The logic

```mermaid
flowchart TD
  opts["EngineOptions extends TokenOptions"] --> eng["createEngine(options)"]
  eng --> cache{"options.cache given?"}
  cache -->|yes| usec["use it"]
  cache -->|no| makec["make one from the cache options in EngineOptions"]
  si["StyleInput = WebStyleObject or StyleFunction"] --> sres["StyleResult: object, nothing, or a list"]
  sheetin["SheetInput = Record of styles, or a function of the theme"] --> obj{"object?"}
  obj -->|yes| entries["SheetEntries: one SheetEntry for each name"]
  obj -->|no| themed["ThemedSheet: resolve(theme?) gives entries"]
  app["app code"] --> merge["interface Theme: merged by the app"]
  app --> reg["interface Register: themes merged by the app, or by a library for it"]
  reg --> res{"Register has themes?"}
  res -->|yes| shape["RegisteredShape: the keys every theme has, each the union of their values"]
  res -->|no| none["RegisteredShape: no members"]
  shape --> theme["interface Theme extends RegisteredShape"]
  none --> theme
  merge --> theme
  theme --> api["every API, which a declaration file writes as Theme"]
```

`StyleResult` allows nested lists, so a function may return a list of results, and they merge in order.
`ObjectSheet<K>` adds `call?: never` so that a function of the theme is not taken for an object sheet.

## The data

`EngineOptions` adds to the token options: `prefix`, `suffix`, `hasLabels`, `hasLayers`,
`hasColorFallbacks`, `hasValueRepair`, `hasVendorPrefixes`, `hasScope`, `hasPruning`, `hasBaseClass`,
`hasStyleMemo`, `hasInputMemo`, `hasDevChecks`, `speedy`, `nonce`, `alwaysDeclare` and `cache`. Each comment gives its default (for example
`hasLayers` default true, `hasValueRepair` default false, `hasVendorPrefixes` default true).
`StylerOptions` has `name`, `slot` (default `root`), `label` and `inputMemo` (whether this component keeps what its style functions gave for an input; it wins over `hasInputMemo`, `style/inputMemo.md`).

## What it guarantees

- No runtime code; importing it changes no bundle.
- `Theme` has no members of its own (the optional `_theme` only keeps it from being empty), so an app's
  members are the only ones: those of the themes it registers and those it merges.
- `Theme extends RegisteredShape`, a conditional whose check has no type parameter: `Register extends { themes: infer Themes } ? { [K in keyof Themes[keyof Themes]]: Themes[keyof Themes][K] } : Record<never, never>`. Where a package is built, `Register` is empty and it has no members; where an app compiles, it is one object type with statically known members, so an interface may extend it in both programs. The mapped type reads the themes through an indexed access, not a type parameter, so it does not distribute: `keyof` of the union of the themes is the keys they all have, and each value is the union of theirs (`mode: 'light' | 'dark'`). `Register` has one optional member that only keeps it from being empty, as `Theme` has.
- When an app fills `Register` and also merges members into `Theme`, the theme has both: a member of `Theme` that no theme has is added, and one that a theme has must be assignable to the registered one, else the merge is an error (`Interface 'Theme' incorrectly extends interface ...`).
- A sheet's entries are made on first access, and a rule is written when an entry is first used.

## Decisions

- `Register` feeds the `Theme` interface, and the APIs are typed with `Theme` alone, not with a type evaluated from `Register`. A declaration file writes an interface by name, so a type that any package writes out in full, inferred or not (`() => Theme`, `Styled<Theme>`), is read again in the app's program, where the app's `Register` is filled: no export needs an annotation for it, in this repository or in a library over it. A conditional type that a build evaluates was written as its result (`Theme`, while `Register` was empty), so a library that wrapped an API lost the app's themes.
- The themes are a record and the theme is one shape made of them, not one chosen theme: the types cannot know which theme renders. A key that only one theme has is not a key of the theme, so it is an error where it is read; the themes are not compared with each other. The cost against a union of the themes: the theme cannot be narrowed by one of its values (`if (theme.mode === 'dark') theme.onlyDark`), because the shape no longer says which values go together.
- Rejected: `Theme` as the union itself. An interface cannot be a union, and a type alias would be evaluated where a package is built, which is the problem this solves.
- `hasDevChecks` follows the environment by default (on when `process.env.NODE_ENV` is `development`), with
  `true` forcing it in a test run; with a `cache` given, the engine's checks follow the option, else that
  cache's.
- Options marked "used when the engine makes its cache" have no effect on a cache that is passed in,
  except `hasVendorPrefixes`, which also applies over a given cache.

## Limits

- The types check the shape of a style, not the CSS it writes.
- `Theme` is empty until an app registers its themes or merges into it, so a theme-typed function has no member types by default.
- An app that types its themes with `Theme` (`const light: Theme = {...}`) and registers them makes a cycle: `Theme` extends the shape of themes typed by `Theme`. The checker reports `Type alias 'RegisteredShape' circularly references itself` and `Type 'Theme' recursively references itself as a base type`, in the declaration files of the packages, so with `skipLibCheck` they are silent and `Theme` has no members. Themes are typed by their values, or by an interface of the app's own.
- A library that merges an interface of its own into `Theme` (`interface Theme extends LibraryTheme {}`) while its apps register themes gives `Theme` two bases with the same key of different types: `Interface 'Theme' cannot simultaneously extend types 'Theme' and 'LibraryTheme'`, reported in the declaration files (silent with `skipLibCheck`). The registered shape is the first base and wins. A library avoids it by merging its interface only while `Register` has no themes: `interface Theme extends LibraryFallback {}`, with `type LibraryFallback = LibraryRegister extends { themes: unknown } ? Record<never, never> : LibraryTheme` (`fixtures/register-bridge/lib/fallback.d.ts`).
