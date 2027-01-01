# types.ts

## What it does

Types only: the public shapes of the React Native binding. The main one is `NativeStyle<T>`, what
`createStyle` and the default style return. The rest are the options (`StyleOptions`, `StyledOptions`), the
props of the components (`ThemeProviderProps`, `CacheProviderProps`, `ThemeScopeProps`, `GlobalProps`), the
`styled` and `css` types, `NativeStyleSheet`, and the wrappers of `withTheme` and `withStyle`
(`WrappedComponent` and `StyleWrapper`, the same types as in the React binding, and `PropsTaking`,
re-exported from the core). It also holds the contract between the binding and its
animated entry: `AnimatedDriver` (the value `animated`), `MotionContext` and `Motion`; the shared value that `useStyleValue` returns, `NativeStyleValue<V>` (a structural copy of Reanimated 4's `SharedValue`, so the types need no import of the library), with `UseStyleValue` (its two overloads, a number and a percentage) and the `style` prop's types, which take a shared value in place of a value at a top-level key and in the items of `transform` (`NativeLiveStyleObject`, behind `StyleProp`); and the contract with a native plugin,
`NativePlugin` (`name` and an optional plain `native(style, { dir, isAlignMirrored })`), `NativePluginContext` and
`NativeDirection`, which `configure({ plugins })` takes. There is no run-time
code.

## Why it exists

The binding keeps the names and props of the web binding so one source compiles for both platforms. This
file states which of those props are used here and which are accepted and ignored (`className`, `isRoot`,
the `value` of `CacheProvider`, `Global` props). It also states where the theme is native (`NativeTheme<T>`:
lengths are numbers) and where it is given as written (`T`). `./style/createStyle.ts`, `./style/defaultStyle.ts`,
`./styled/styled.ts`, `./theme/ThemeValue.tsx`, `./style/CacheProvider.ts` and `index.ts` import it.

## The logic

```mermaid
flowchart TD
  t["theme shape T"] --> ns["NativeStyle of T"]
  ns --> rd["what reads the theme gets NativeTheme of T"]
  ns --> tk["what takes a theme takes T"]
  rd --> r1["useTheme, withTheme, ThemeContext, style functions, sheet functions"]
  tk --> r2["ThemeProvider, when"]
  ns --> same["web members kept so one source runs on both"]
  same --> r3["Global, ThemeScope, themeClass, keyframes, globalStyles"]
  r3 --> inert["they do nothing, or return nothing, on React Native"]
  opts["StyleOptions.animated: an AnimatedDriver"] --> bindNode["bind(MotionContext): one Motion for each styling"]
  bindNode --> motionMembers["translate, reduce, wrap: called by toNativeStyle and styled"]
```

## The data

- `withTheme` takes a component whose `theme` takes `NativeTheme<T>`, and `withStyle` has the three
  overloads of `useStyle`, each returning a `StyleWrapper` of `NativeSheetEntry` entries; the wrapper is
  `WrappedComponent<C, Name>`, the props of `C` with its `ref`, minus `Name`, and its statics but React's
  (`WrapperOwnStatics` of the core, which also holds `PropsTaking`: `packages/core/src/engine/createComponentWrappers.md`).
- `StyleOptions<T>` extends the core's `BindingOptions<T>` with `remBase` (default 16) and `animated`.
  Only `remBase`, `lengthKeys` and `animated` are used; any other option is ignored with a development
  warning.
- `AnimatedDriver` is `{ bind(context), layoutTransition(timing) }` (`LayoutTransitionTiming` is `{ duration, easing, delay }`, the easing a worklet) and is merged into the core's `NativeStyleTypes` as `driver`, so the core's `AnimatedDriver`, which the shared declarations of `umber-style` name, is this one in a program that loads the binding (#278, #290); `MotionContext` is `{ remBase, readTheme }`; `Motion` is
  `{ translate(style, name), reduce(style), wrap(component), isAnimated(component), useValue(initial), isValue(value) }`. The binding calls them; an app only passes
  `animated` along.
- `StyledOptions` extends `StylerOptions` with `shouldForwardProp` (default: every prop but `as`, `theme`,
  `style`).
- `StyledComponent<C, P>` takes the props of the tag, `P`, the state props, `as` (any element type) and `style`. With a
  component in `as` it also takes that component's props (#322), declared in
  `asTypes.ts` (`asTypes.md`).
- A function style that annotates `theme` names it in `P`, but the component reads the theme of its provider and
  takes none from a prop (#294). Where `P` names a `theme`, `Styled` returns `StyledComponent<C, P>` and a second
  form of it with `theme` optional (`OptionalTheme<P>`, each member of a union taken alone), so an element needs
  no `theme` and `ComponentProps` reads it as optional. The form is added, not put in place of `P`: a wrapper of
  `styled` that is generic over `P` still returns a `StyledComponent<C, P>`, and a call that passes a `theme`
  still type-checks. React and the hybrid leave `theme` out of the props instead.
- `StateProps` (declared in the core, re-exported here, #278) is `{ pressed?, hovered?, focused? }`, booleans: what tells a styled component a state its
  `state()` keys name, for a component that does not report it itself (`./styled/styled.ts` reads them).
- The `style` prop takes style objects, handles of a sheet made from a function of the theme
  (`ThemedEntry`), falsy values and nested arrays (`StyleProp`).
- `SheetStyleProp<S = ViewStyle>` takes entries only (#89): an entry of the binding (`NativeSheetMark` with
  the keys of `S` as `NativeStyleObject` types them), a handle, `false`, `null`, `undefined` and nested
  lists. A plain object and a style of the platform's own `StyleSheet.create` are type errors: they have no
  mark. `S` picks the keys only: the binding's entries are typed with every key, so they fit every kind,
  an image's included, whose `overflow` takes fewer values than the union does.
- `NativeStyleSheet<T>` is the platform `StyleSheet` with `create` replaced by two overloads: an object sheet
  gives its styles at once, typed `NativeSheetEntry`, a function of the theme gives a `SheetDefinition`
  for `useStyle` and a handle for each name (`ThemedEntries<K, 'resolve' | 'prepare'>`). `useStyle` has
  an overload for that form, which returns `NativeSheetEntry` for each name.

## What it guarantees

- A sheet made from an object is typed as its own styles, and `useStyle` returns it as it is.
- `SheetDefinition.entries` is never set at run time; it only carries the types.
- `css` is overloaded with the template form first and the styles form last, so a mistake in a style
  object is reported against a style (the comment says so).

## Decisions

- Every type of the core that the declarations of this package name is re-exported here (#108): a library that depends on the binding alone and hands an API on as a value gets declarations that name these types, and a package manager that lets a package see only what it lists cannot resolve them through `@umber-style/core`. TypeScript names a type through a re-export it can reach, so the binding is that path. `pnpm smoke:packed` lists what the built declarations name from the core and the entry does not export (`scripts/public-types.md`), and fails on one. `Theme` is the binding's own (`themeTypes.ts`, which the entry re-exports) and not the core's re-exported. `PropsTaking` and `WrapperOwnStatics` come from the main entry of the core.
- `mapProps` is checked at the factory, as in the React binding (`packages/react/src/styledTypes.md`): `Styled` captures the parameter `In` of `mapProps` from its option (`StyledOptions<In>`, `never` by default) and the factory it returns has `this: MapPropsFits<ComponentProps<C> & P & StateProps, In>`, so (with a `MapPropsFits` of this file's own) the props of the component must fit the parameter. The result is checked only where it is annotated.
- `ThemeProviderProps` accepts `className` and `isRoot` and never renders an element: the provider is
  invisible on the tree.
- The state props are on every styled component, not only on one whose styles name a state: the type of a
  component does not know its styles' keys. A component whose styles name no state forwards them as any
  other prop, as before.
- The `style` prop does not take a function: an author's own function `style` reaches the binding only by
  a cast, and is composed only where the styles name a state (`./styled/styled.md`).
- Types describing web-only features remain (`GlobalInput`, `KeyframesInput`) so that a web source typechecks.
- The binding names the entry only by these types: the binding never imports the entry, so that an app
  without it never loads the animation library. `animated` is a value given to `createStyle` or
  `configure`, never an import done for its side effect, which a bundler drops under `"sideEffects": false`.
- The members of `Motion` are public types, because `AnimatedDriver` names them, and are documented as the
  binding's, not an app's.

## The props of a set

`ThemeSetProviderProps<T, N>` is the second call signature of `ThemeProvider`, as on the web: `theme` is a name of `themes` that controls it, `switchKey` gives a nested provider its own switch, and `attribute` and `storageKey` are accepted and ignored (nothing is stored). `ThemeSet<T>` is the set that the context holds.
