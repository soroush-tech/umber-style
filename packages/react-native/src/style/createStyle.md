# createStyle.ts

## What it does

`bindHolder(holder, context?, options?, plugins?)` builds the whole React Native styling of one theme shape: `styled`,
`StyleSheet`, `useStyle`, `withStyle`, `apply`, `css`, `ThemeProvider`, `useTheme`, `withTheme`, `when`, `whenScheme` and the web
members that do nothing here. `createStyle(theme, options)` is `bindHolder` over a holder of that theme. With
the `animated` option, `bindHolder` binds it once (`animated.bind`) to its `remBase` and its base theme, and
gives the `Motion` it makes to `styled`, to the sheets and to `css()`. `createStyle`, not `bindHolder`, also notes the driver for `useLayoutTransition` (`registerLayoutDriver` of `../styled/liveStyle.ts`): the default style's is read from `configure`'s options. `useStyleValue` of the styling is made once here too (`createUseStyleValue(motion)` of `../styled/liveStyle.ts`): over the shared value of `motion`, or, with no `animated`, a plain value that renders the calling component on each set, so the hooks of a component never change.

## Why it exists

The default style (`defaultStyle.ts`) and an app's own style (`createStyle`) must be the same code over
different holders of the base theme. This file wires the pieces (`../theme/ThemeValue.tsx`, `../styled/styled.ts`,
`../styled/toNativeStyle.ts`, `../window/windowState.ts`, `../native/nativeTheme.ts`) into the `NativeStyle<T>` interface of `../types.ts`.
It also owns sheets: registering a sheet's entries with the platform and resolving them for conditions and
the window. With `plugins` (the native plugins that only `configure` gives; `createStyle` passes none), `useStyle` calls
the direction after its other hooks (only when a plugin has `native`) and returns the entries through them (`styled/nativePlugins.ts`),
and `styled` is made with them. Importers: `defaultStyle.ts` (`bindHolder`) and `index.ts` (`createStyle`).

## The logic

```mermaid
flowchart TD
  bind["bindHolder"] --> warn["warn about options the platform ignores"]
  bind --> tv["createThemeValue with a converter over lengthKeys and remBase"]
  bind --> motionQ{"animated given?"}
  motionQ -->|"yes"| motionNode["motion = animated.bind(remBase, base theme), in the settings of every style"]
  motionQ -->|"no"| noMotion["motion undefined: animation keys dropped as before"]
  create["StyleSheet.create(styles)"] --> fn{"a function of the theme?"}
  fn -->|"no: object sheet"| lazy["lazy record: registered with the platform on first read"]
  fn -->|"yes"| themed["themed sheet: prepare and resolve"]
  themed --> prep["prepare(theme): register once for each theme object"]
  themed --> handles["createThemedSheet, no reader and no base entry: sheet.card is a handle"]
  apply["apply, css()"] --> reject["a handle: TypeError of apply() or css()"]
  use["useStyle(sheet)"] --> ctx["read theme and condition first, always"]
  ctx --> isT{"themed sheet?"}
  isT -->|"no"| same["return the sheet itself"]
  isT -->|"yes"| key["useMediaKey over the sheet's queries"]
  key --> res["resolveEntries"]
  res --> cond{"conditional entries?"}
  cond -->|"no"| win["window entries: registered once for each set of matching queries"]
  cond -->|"yes"| fresh["conditional entries: resolved on each render, not registered"]
```

## The data

`RegisteredSheet` holds `entries` (as registered with the platform StyleSheet), `source` (the styles before
conversion), `parts` (what each entry with a key keeps, `../styled/entryParts.md`), `keys` (a `StyleKeys` for each entry), `isConditional`, `queries`, `hasScheme` and a lazy
`byWindow` map from a window key to entries. The holder is a `ThemeHolder<T>` of `../theme/ThemeValue.tsx`,
`{ baseTheme }`: `createStyle` makes one with its theme, `defaultStyle.ts` one that `configure` fills.
`SheetSettings` is `NativeSettings` without the name, `{ remBase, motion, resolvesMarked }` (`resolvesMarked` when no plugin has `native`: a marked value whose handler resolves it is then kept for `useStyle`, which reads the direction for it): the name of each entry
(`sheet entry "key"`, `css()`) is added to it where the entry is turned into a native style.

## What it guarantees

- A sheet takes no `em` (#283): every entry is made by `toSheetStyle`, which leaves out each length in `em` of
  what `toNativeStyle` made and warns with the entry (or `css()`) and the property. An entry is registered with
  the platform before any element exists, so there is no size to read it against.

- Every object given out for an entry whose source has a state, attribute, media or condition key (registered,
  for a window, or resolved for the providers) keeps that entry's parts, so that the `style` of a styled
  component resolves them for itself. The object is the style a plain `View` takes, without the parts. A
  copy that `apply()` makes without a covered key keeps them; the result of `css()` does not.
- A function sheet is registered once for each native theme object (`WeakMap`), not on each render.
- An object sheet registers on first read of a key, once, with no theme and no condition; it is its own
  registered styles and `useStyle` returns it unchanged.
- The hooks of a component never change between renders: the contexts and the window key are read first,
  for every sheet.
- Entries that depend only on the window are registered once for each set of matching queries; entries with
  a `when()` or `whenScheme()` key are resolved on each render and never registered.
- `css()` merges its styles in order, last key wins, drops falsy values and flattens lists; a function or a
  non-object throws a `TypeError`. It merges with `assignInOrder` (`../native/shorthands.md`): a later
  shorthand removes the longhands it covers from the earlier styles, and a later longhand stays after an
  earlier shorthand.
- `Global`, `ThemeScope`, `useThemeClass`, `themeClass` do nothing (`Global` renders `null`, `ThemeScope` its
  children, `themeClass` returns `''`, `useThemeClass` `undefined`); `keyframes` and `globalStyles` come from
  the core so one source runs on both.
- `apply(...entries)` returns `{ style: [...] }` with falsy entries removed and `dropCovered` run over it: an
  entry that holds a key a later one covers is copied without it, and the list is the same one when nothing
  conflicts. A handle is a `TypeError`
  there and in `css()`: no theme is known.
- A sheet made from a function is wrapped by `createThemedSheet` (`packages/core/src/sheet/themedEntry.md` of the core): each name
  is a handle that a styled component replaces by this sheet's entry (`../theme/themedStyle.md`), with this sheet's
  `prepare` and `resolve`, which pass through the wrapper. It gives no `readEntry` (nothing calls it here),
  and reading the key of a handle (a plain `View` flattens its `style`, `JSON.stringify` reads it) is the
  `TypeError` of a plain element.
- The entries of `StyleSheet.create` and `useStyle` are typed `NativeSheetEntry` (`../native/nativeStyle.md`).
- With `animated`, a sheet entry and `css()` keep their animation and transition keys, translated: the
  entry can be given to a component that the library animates. Steps that are a function of the theme are
  resolved against the base theme as it was given (the empty theme when there is none).

## Decisions

- Registered styles go through the platform's `StyleSheet.create` after `toNativeStyle` removed web-only keys.
  An entry with an animation or transition key is kept out of it, whole (`../styled/registerStyles.md`).
- Warnings name the entry (`sheet entry "key"`) or `css()`.
- The scheme is watched only when a sheet has a `whenScheme()` key and no provider gives a scheme
  (`shouldWatchScheme`).
- `resolve(theme, condition)` of a sheet reads the key with `hasScheme` false; it is for direct calls, and
  `useStyle` is the path that watches the scheme.

## Limits

- Only `remBase`, `lengthKeys`, `animated` and `hasInputMemo` of the options are used; the rest warn in development.
- Steps that are a function of the theme follow the base theme, not the theme of a provider.
- A function sheet is called with the theme guarded in development (`guardTheme`, label `StyleSheet`); its
  registered entries stay kept by the theme itself.
- A sheet entry is not a component: `useStyle` does not watch reduced motion for it, and nothing wraps the
  component it is given to (see `../styled/styled.md`).
- A `state()` key in a sheet entry applies where the entry is given to the `style` of a styled component,
  which is the component it follows; on a plain view, and in `css()`, it never applies and is left out
  without a warning.
