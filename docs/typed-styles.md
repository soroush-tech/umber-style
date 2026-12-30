# Typed styles

After this page you can tell what the compiler catches in a style on each platform, what it lets through, and how to get past it when you must; how to switch the web types to strict checking; and you know the type names an app imports, where they live, the two ways to type the theme, and how the repository keeps what the types cost the checker.

Each entry checks the keys of a style in an object literal, for its own platform:

| Entry                                                                   | Keys allowed                                                                                                                                |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `@umber-style/react`, `umber-style/react`, `@umber-style/vue`, the core | every CSS property, nested selectors and at-rules, custom properties (`--x`) and `label`; by default any other key too, unless strict is on |
| `@umber-style/react-native`                                             | the platform's view, text and image style keys; nothing nested                                                                              |
| `umber-style/react-hybrid`                                              | only the keys that both of them have, with the values that both accept                                                                      |

`umber-style/react` and `umber-style/vue` follow the web types. `umber-style/react-hybrid` is the entry for code that runs on the web and on React Native: use `umber-style/react` or `@umber-style/react` for code that only runs on the web, or you will get the stricter shared types. Before 0.12.0 `umber-style/react` was the hybrid entry; see [Migrating to 0.12.0](#migrating-to-0120).

## The web

`WebStyleObject` is the type of a style on the web: every CSS property with its values (a number where CSS takes a length, a list for fallbacks), nested styles under a selector or an at-rule, custom properties (`--name`) and `label`. `engine.css`, `createSheet`, `createStyler`, and the `styled`, `StyleSheet.create` and `style` of the web bindings take it. It comes from `@umber-style/core`. The web bindings re-export it as a type, with `WebProperties`, `WebNested`, `NestedKey`, `StyleObject`, `StyleTypeOptions`, `AlphaColor`, `SheetEntry`, `ThemeKey`, `SchemeKey` and `SchemeName`: `@umber-style/react` (both builds), `@umber-style/vue`, and every entry of `umber-style` but `umber-style/react-native`.

The typings of the CSS properties come from the standard `csstype` package. It is a `dependency` of the core and is only imported as a type, so the core has no run-time dependency on it. The declarations the core publishes refer to it, and a consumer without it would see every property as `any`.

### The default types and the strict switch

The web types have two modes. The default one is for code that moves from the styling library it used before and should compile as it is; the strict one checks keys and keywords, and is opted into once for the whole program.

By default a web style takes:

- every CSS property, with the values `csstype` knows (an editor still completes them) and also any string or number, so an object whose values were widened to `string` is accepted;
- any other key, whose value is a nested style or a value: selectors with or without `&`, at-rules, custom properties, and keys computed at run time;
- `null`, `undefined` and `false` for a value.

The `style` prop of a styled component of `@umber-style/react` takes React's `CSSProperties` too, so props spread from `HTMLAttributes` into a styled component compile.

```tsx
const pageSheet = createMemorySheet()
const { styled } = createStyle(
  { palette: { primary: '#1b5fd1' }, breakpoints: ['40em'] },
  { prefix: 'p', cache: createCache({ prefix: 'p', sheet: pageSheet }) }
)

// A value that was widened to string, where nothing typed the object.
const card = { display: 'grid', alignItems: 'start' }
styled('div')(card)

// A key computed at run time.
styled('div')(({ theme }) => ({
  gap: 8,
  [`@media (min-width: ${theme.breakpoints[0]})`]: { gap: 16 },
}))

// Any other key, with a nested style or a value: a misspelt key is not caught.
styled('div')({ backgroudColor: 'red', '> li': { margin: 0 } })

// React's CSSProperties in the style prop.
const Box = styled('div')({ padding: 8 })
const inline: CSSProperties = { marginTop: 4 }
render(<Box style={inline} />)

// @ts-expect-error a boolean is never a value
styled('div')({ padding: true })
// @ts-expect-error `label` is a string
styled('div')({ label: 1 })
```

(This is a case of `packages/react/src/styleTypes.default.test.tsx`, which also holds the shapes of a design system that compiled against these types unchanged.)

What the default catches: a value of a type that no property takes (`true`, an object for a property), a `label` that is not a string, and a misspelt key in a step of `keyframes` (a step takes properties only). What it does not catch: a misspelt key, a keyword that does not exist, and a selector without `&`, which is a descendant selector.

The strict types are switched on by one declaration, in any file of the program:

```ts
declare module '@umber-style/core' {
  interface StyleTypeOptions {
    isStrict: true
  }
}
```

`StyleTypeOptions` is an interface of the core that an app merges into, as it does with `Theme`. Every web binding re-exports it, so the declaration can name the module the app imports: `@umber-style/react`, `@umber-style/vue`, `@umber-style/css`, `@umber-style/styled` or `umber-style/react-hybrid`. It is one switch for the whole program, not for a file. The repository compiles its strict type tests with it (`tsconfig.strict.json` of `core`, `react`, `vue` and `umber-style`), and its default ones without it.

### With the strict switch

```ts
import { createStyle, type StyleObject, type WebStyleObject } from '@umber-style/react'

const { styled } = createStyle({ palette: { primary: '#1b5fd1' } })

styled('div')({
  display: 'grid',
  padding: 8,
  '&:hover': { opacity: 0.8 },
  '@media (min-width: 40em)': { padding: 16 },
  '--accent': '#1b5fd1',
})

// @ts-expect-error a key that is not a CSS property
styled('div')({ backgroudColor: 'red' })

// @ts-expect-error a value that is not a keyword of display
styled('div')({ display: 'gird' })

// Not caught: a misspelt key in an object that a variable holds.
const loose = { color: 'red', backgroudColor: 'red' }
styled('div')(loose)

// Not caught: the object that a style function returns, when it has no return type.
styled('div')(() => ({ color: 'red', backgroudColor: 'red' }))

// Caught again with a return type, or satisfies.
// @ts-expect-error a misspelt key
styled('div')((): WebStyleObject => ({ backgroudColor: 'red' }))
// @ts-expect-error a misspelt key
styled('div')(() => ({ backgroudColor: 'red' }) satisfies WebStyleObject)

// Not caught: a value that CSS cannot list is any string.
styled('div')({ color: 'not-a-colour', width: '12 parsecs' })
```

What the strict types check:

- In an object literal, a key that is not a property, a selector or an at-rule (`backgroudColor`).
- A wrong value where the property's typing is a closed set of keywords: `display: 'gird'`, `position: 'abslute'`, `flexDirection: 'rows'` and `textAlign: 'midle'` are errors. `display` is written out by the engine, because `csstype` lets any string through for it (it includes `-webkit-box` and `-webkit-inline-box`, which line clamping needs); the others come from `csstype`. A property whose typing admits any string is not checked: `cursor: 'ponter'` compiles.
- A nested style under a selector (a key with `&`, or one that starts with `:`) or an at-rule (a key that starts with `@`) is itself checked as a style.
- A key that starts with `:` (`':hover'`, `'::before'`) is the element itself, written as if it were `'&:hover'`: the rule is `.class:hover`. A key with no `&` that does not start with `:` (`'span'`, `'> li'`) is an error in an object literal, because it would be a descendant selector; the loose `StyleObject` writes it as one.

What the strict types do not check:

- A misspelt key in an object that a variable holds, or in the object that a style function returns without a return type. Give the function a return type of `WebStyleObject`, or end the literal with `satisfies WebStyleObject`.
- A value that CSS cannot list (a colour, a length with a unit): it is any string.
- Whether a selector is valid CSS.

A `style` prop of a styled component is checked like a style. With the strict types it takes no `CSSProperties`: a `style` spread from `HTMLAttributes` is a type error there.

### Steps and global styles

The steps of `keyframes` are flat web properties: a misspelt key and a nested style in a step are type errors, in both modes (by default a property of a step takes any string or number, as in a style). The key of a step is any string (`from`, `'50%'`), so a key that is not a step compiles and throws when `keyframes` runs. In `globalStyles` a key is any string (a selector or an at-rule), and the style under a selector is checked as a web style is (by default it takes any key, so the misspelt key below compiles); the descriptors of `@font-face`, `@page`, `@counter-style` and `@font-palette-values` are typed by `csstype`.

With the strict switch:

```ts
import { globalStyles, keyframes } from '@umber-style/core'

// @ts-expect-error a misspelt key
keyframes({ from: { opacty: 0 } })

// @ts-expect-error a step is flat
keyframes({ from: { opacity: 0, '&:hover': { opacity: 1 } } })

// Not caught: a step key that is not an offset is any string; it throws when called.
keyframes({ middle: { opacity: 0 } })

// @ts-expect-error a misspelt key under a selector
globalStyles({ body: { backgroudColor: 'red' } })
```

In the shared types of `umber-style/react-hybrid` the `animation*` and `transition*` keys are in the shared part of a style: React Native runs them with its animated entry, and drops them, with a development warning, without it (see [Animations](react-native.md#animations)). The shared `configure` and `createStyle` take `animated` and `remBase` (what `1rem` is on React Native, 16 by default) for that reason: the web accepts them and ignores them. `lengthKeys` is an option of both bindings. `setNonceSource` is declared in the shared types too: every build of the entry exports it.

### Keys built at run time

A key made from a value, such as a media query from a breakpoint or the key of `when()`, is a computed key. By default it is written directly, as the example above shows: the default style takes any key. With the strict types it is not: TypeScript gives every computed key in an object literal the type `string`, whatever its template literal type, and checks it against every index signature of `WebStyleObject`. The custom property signature (`--name`) takes no style, so `{ [`@media (min-width: ${bp})`]: { gap: 16 } }` is rejected, though it works at run time. No type can accept the key and still reject a style given to a custom property (the reproduction is in the limits below), so use `at(key, style)`, in either mode:

```ts
import { at } from '@umber-style/react'

styled('div')(({ theme }) => ({
  gap: 8,
  ...at(`@media (min-width: ${theme.breakpoints[0]})`, { gap: 16 }),
}))

// A misspelt property inside the style is still an error.
styled('div')(({ theme }) => ({
  // @ts-expect-error `gapp` is not a property
  ...at(`@media (min-width: ${theme.breakpoints[0]})`, { gapp: 16 }),
}))
```

`at(key, style)` returns `{ [key]: style }` typed so that it spreads into a style. The key keeps its template literal type, and `style` is checked as a style of its own. The key must be a selector with `&`, one that starts with `:`, or an at-rule (`NestedKey`). `at` is exported by `@umber-style/core`, by every binding and by `umber-style/react-hybrid`, where it is for the `web` part of a shared style. It is the same function for the keys of `when()` and `whenScheme()`: see [Theme conditions](theme-conditions.md), and for the keys of `state()`. In `@umber-style/react-native` it takes a style of the platform, so `...at(state('pressed'), { transform: [{ scale: 0.96 }] })` type-checks there, and the result keeps the type of the style.

A key that TypeScript only knows as `string` (a variable of that type) is an error in `at()`, in both modes: by default write such a key directly. With the strict types, build the key in the call, or type it with a template literal; when that is not possible, cast the whole style: `({ gap: 8, [key]: { gap: 16 } }) as WebStyleObject`.

### State keys

`state(name)` takes `'hovered' | 'pressed' | 'focused' | 'disabled'` (`StateName`): any other name is a type error. It returns `StateKey`, typed as any `` `@state ${string}` `` key, as the key of `when()` is typed as any `@theme` key. So the key passes the style types of every platform: alone or next to other keys, written directly as a computed key or spread from `at`, in a web style, a native style and a shared one (`packages/react-native/src/states.test.tsx`, `packages/react-hybrid/src/sharedConditions.test.tsx`):

```tsx
const Button = styled(Host)({ ...at(state('pressed'), { opacity: 0.7 }) })
const Card = styled(Host)(
  { opacity: 1, ...at(state('disabled'), { opacity: 0.4 }), [state('hovered')]: { opacity: 0.9 } },
  () => ({ web: { ...at(state('focused'), { outlineWidth: 2 }) } })
)

// @ts-expect-error not one of the four states
state('active')
```

The style inside `at()` is checked as for any key of `at`: as a web style (`WebNested`) on the web entries, and as a style of the platform in `@umber-style/react-native`. In `umber-style/react-hybrid` it is different: `state(name)` returns the literal key (`state('pressed')` is `'@state pressed'`, not any `@state` key), a shared style has an optional block for each of the four state keys, and the body of a block is checked as a shared style (`SharedStateStyle`): the keys both platforms have and further state blocks, with no `web` or `native` part. `at` has an overload for these keys (`SharedStateKey`) placed before the `NestedKey` one, so `at(state('pressed'), { display: 'grid' })` and the computed form `[state('hovered')]: { display: 'grid' }` are type errors at the top of a shared style, in a style function and in `StyleSheet.create`, while inside `web` the web-only keys stay valid (`web: { ...at(state('focused'), { outlineWidth: 2, display: 'grid' }) }`). The color scheme is the same: `whenScheme('dark')` returns `'@scheme dark'`, a shared style has the two scheme blocks, checked as `SharedStateStyle`, and `at` has an overload for `SharedSchemeKey`. `when()` stays as it is, since theme keys are open strings: its block is not checked. Two effects of the literal keys: `let key = state('pressed'); key = state('hovered')` stops compiling in this entry (and the same for `whenScheme`), and `[whenScheme('dark')]: { web: { ... } }` at the top is rejected (use `web: { [whenScheme('dark')]: ... }`); also, `web: { [state('focused')]: { display: 'grid' } }` compiles with the strict switch. State blocks inside `native` are not checked. A styled component of React Native and of `umber-style/react-hybrid` takes the props `pressed`, `hovered` and `focused` (`StateProps`, booleans), which tell the state to a component that does not report it itself: `<Button pressed />`. To export a component without them, type it as `SharedPublicComponent` (see Limits). The `style` prop of a styled component does not take a function.

### The escape hatch

`StyleObject`, with any key, is the loose type that the serializer works on. The default web types accept it as it is. With the strict types, to use a key that the types do not know (a property that is too new for `csstype`), cast the style to the type of the platform:

```ts
const unknownKey = { containerType: 'inline-size', somethingNew: 'x' } as StyleObject
styled('div')(unknownKey as WebStyleObject)
```

## React Native

`NativeStyleObject` is the type of a style on React Native: the keys of the platform's view, text and image styles, each with the value type of the platform, and nothing nested. `styled`, `StyleSheet.create`, the `style` prop and `apply` take it. A selector, an at-rule, a custom property, `label`, `display: 'grid'` or a misspelt key is an error in an object literal.

```ts
const Card = styled(View)({
  padding: 8,
  elevation: 2,
  transform: [{ rotate: '45deg' }],
})

// @ts-expect-error a nested selector does not exist on React Native
styled(View)({ '&:hover': { opacity: 0.8 } })
// @ts-expect-error React Native has no grid
styled(View)({ display: 'grid' })
// @ts-expect-error a misspelt property next to valid ones
styled(View)({ padding: 8, paddng: 8 })
```

(These are the cases of `packages/react-native/src/native/nativeStyle.test.tsx`, which `pnpm typecheck` compiles.)

The types come from the platform's own `ViewStyle`, `TextStyle` and `ImageStyle`, so `react-native` is a development dependency of the binding and a peer of your app. What the types cannot reject is warned about in development, once for each message:

- a shorthand with several values (`padding: '10px 20px'`, `margin: '0 auto'`);
- a value with a CSS unit (`width: '12px'`).

Nothing is warned in production. The strict switch does not change these types: they are the platform's own, and the default for the web does not loosen them. The `web`-only keys (`label`, selectors, at-rules, custom properties) are dropped when a style is turned into a native style.

The theme of the default style is the `Theme` of `@umber-style/react-native`, which extends the `Theme` of `@umber-style/core`. Declare it in the core's module for a theme that every binding shares, or in the binding's for React Native alone (`createStyle(theme)` needs no declaration):

```ts
declare module '@umber-style/react-native' {
  interface Theme extends PhoneTheme {}
}
```

A member declared in the core's `Theme` is shared by every binding and cannot be declared with another type on one of them (see [Themes](themes.md)).

## Web and mobile: `umber-style/react-hybrid`

Under the `react-native` export condition `umber-style/react-hybrid` is the React Native binding at run time. For the compiler it is always the same set of types, so one source type-checks the same whichever platform builds it. The set is the keys both platforms have, each with the values both accept:

- `display: 'grid'`, a nested selector, `elevation`, `float` or `label` at the top level of a shared style is an error.
- `display: 'flex'`, `'none'` and `'contents'` are accepted; `display: 'block'` and `'inline-block'` are errors.
- With the strict switch a length is a number, a percentage, a length in `rem` or what `px()` or `em()` returns (`8`, `'50%'`, `'14rem'`, `px(8)`, `em(1)`), and `'auto'` where both platforms take it: `width`, `height`, `minWidth`, `minHeight`, the insets, the margins and `flexBasis`. `null` is accepted where React Native types it (the sizes, the insets, the margins and the paddings). `maxWidth`, `maxHeight`, the paddings, `gap`, `rowGap`, `columnGap` and the radii take no `'auto'`. `'10px'` written by hand, a shorthand (`'4px 8px'`), `'1em'`, `'10vw'`, `'max-content'`, `calc(...)` and `var(--x)` are errors at the top level of a shared style, though `'10px'` does draw on React Native (the binding converts it): one spelling for one value. A length in `rem` is the one unit that both platforms take: it is `'14rem'` in the rule of the web, and on React Native the binding makes it 14 times the `remBase` of `configure` (16 by default). `px(8)` is `'8px'` on the web and `8` on React Native; its type, `SharedPx`, is `${number}px` with a mark that only `px()` puts on, so the strict types take it and still refuse a `'10px'` written by hand. `rem(14)` writes it with a helper of the same name in every binding: `'14rem'` on the web, and on React Native the number of pixels, `224`, already computed with that base; it throws for a value that is not a finite number. `add`, `subtract`, `multiply`, `divide` and `negate` take lengths in `rem` too (`multiply('14rem', 2)`). Their result is a number or a length in `rem`, which a length key takes. Without the strict switch the platform's own types apply: a number, a percentage and `'auto'` are accepted, and so is `'10px'`, because React Native types a dimension as `number | string`; it warns about it in development. Keys that React Native types as numbers only (`borderWidth`, `fontSize`, `letterSpacing`, `outlineWidth`) take a number in both modes, and `fontSize` and `letterSpacing` an `em()` value too. `lineHeight` is the exception: a bare number means a factor of the font size on the web (`1.5`) and a number of points on React Native (`20`), so in a shared style write the unit, `lineHeight: px(20)` (`20px` on the web, `20` on React Native) or `lineHeight: rem(1.25)` (`1.25rem` and `20`), or a theme value written with them (`lineHeights: { body: px(20) }`, read as `theme.lineHeights.body`). With the strict switch a bare number is a type error at the top level of a shared style, and a factor is written for the web alone: `web: { lineHeight: 1.5 }`. Without it the number still compiles, and nothing warns: at run time the shared source is the web binding on the web and the React Native binding on a phone, so a `20` cannot be told from a web factor or from points written on purpose.
- `fontWeight` takes any number besides the weights both platforms have, so a theme whose weights are typed `number` needs no cast. On React Native a number that is not a multiple of 100 between 100 and 900 is rounded to the nearest hundred and held in that range (`450` becomes `500`, `1000` becomes `900`).

A shared style has two parts for one platform each, so that a platform-only thing stays visible in the shared code:

```ts
const Box = styled(Host)({
  padding: 8,
  web: { '&:hover': { opacity: 0.8 }, display: 'grid' },
  native: { elevation: 2, transform: [{ rotate: '45deg' }] },
})
```

`web` takes a web style and `native` takes a native style, so a nested selector inside `native` is an error, and, with the strict switch, a native-only key inside `web` is one too (by default `web` takes any key, as a web style does). The types are `SharedStyleObject`, `WebStyleObject` and `NativeStyleObject`. `SharedStyleObject` is from `@umber-style/core`, and `umber-style/react-hybrid` re-exports it with the other shared style types (`SharedKey`, `SharedProperties`, `SharedStyleResult`, `SharedStyleFunction`, `SharedStyleInput`, `SharedSheetStyles`, `SharedSheetInput`, `SharedObjectSheet`, `SharedStyleValue`, `SharedPercent`, `SharedTheme`, `SharedStateKey`, `SharedSchemeKey`, `SharedStateStyle`, `SharedAnyStyleInput`); `WebStyleObject` is from `@umber-style/core` and `NativeStyleObject` from `@umber-style/react-native`.

The `theme` of a style function and of a function sheet (`StyleSheet.create((theme) => ...)`) is `SharedTheme<T>`, declared in `@umber-style/core` and exported by `umber-style/react-hybrid`: the theme as React Native holds it. It maps by value and by key. By value: what `px()`, `rem()`, `ms()` and `s()` write (`SharedPx`, `SharedRem`, `SharedMs`, `SharedS`, or a literal `'<number>px'` or `'<number>rem'`, which React Native converts too) is a `number` wherever it is in the theme (a `px()` or `rem()` value outside the length keys is a `SharedLengthNumber`, a number marked as a length, which a strict `lineHeight` takes and a bare number it does not), in an array or an object at any depth, whatever the key and with no key list: `letterSpacings: { tight: px(-0.5) }` is `{ tight: number }`, and `space: px(0, 4, 8)` is `[number, number, number]`. By key: `SharedTheme<T, K>`, where `K` is the length keys (the type parameter stays after 1.0, given explicitly; only the runtime `lengthKeys` option is deprecated and removed in 1.0), by default `space`, `sizes`, `radii`, `fontSizes` and `borderWidths`. Under `K` every step of a scale (an array's items, an object's members), whether typed as a length literal (`'8px'`, `'1rem'`, `'8'`) or as a plain `string`, is a `number`; a literal that is no length (`'auto'`, `'50%'`) stays, a step that is an object (a preset such as `sizes.md = { paddingTop: 2 }`) is not entered, and the rest of the theme, the keys outside `K`, is `T`. A keyword step typed as a plain `string` (`auto: string` whose value is `'auto'`) is a `number` too, while React Native keeps it as it is: type it as its literal (`auto: 'auto'`). So `borderWidth: theme.borderWidths.thin` compiles whether the token is `'1px' as const` or a `string`, where the raw type was rejected by the keys that take a number only. A `turn()` value (`SharedTurn`) is a `SharedDeg` there, the `'90deg'` text that React Native holds, and a `deg()` value stays as it is. What `em()` returns, and a string typed `` `${number}em` `` (a literal `'-0.05em' as const`, or the template type), is a `SharedEm` wherever it is, as React Native reads that text too, so a strict shared style takes it wherever it takes `em()`; a plain `string` stays a `string`. Write the lengths of a theme with `px()` and no key list is needed. A style with other length keys (deprecated: `lengthKeys` warns in development and goes in 1.0) passes them to `createStyle`, and its style functions and function sheets get `SharedTheme<T, K>` with those keys:

```ts
const { styled } = createStyle(theme, { lengthKeys: ['space', 'radii', 'letterSpacings'] })
// theme.letterSpacings.tight is a number in its style functions
```

The `lengthKeys` option goes in 1.0; the type parameter does not. After 1.0 name the keys as a type argument, with no option: `createStyle<AppTheme, 'space' | 'sizes'>(theme)` (when `K` is given, `T` is given too). The default `K` is still the default keys.

A library that sets its keys once with `configure({ lengthKeys })` and uses the default `styled` names them in its type, `SharedStyled<Theme, 'space' | 'radii' | 'letterSpacings'>` (`SharedStyleSheet<Theme, K>` for `StyleSheet`). The default `styled` is typed with the default keys, and a `SharedStyled` of one key list does not assign to one of another, so it takes a cast (`styled as unknown as SharedStyled<Theme, Keys>`). A library that writes its lengths with `px()` needs neither the keys nor the cast: the theme maps by value ([#222](https://github.com/soroush-tech/umber-style/issues/222)). `@umber-style/react-native` names the type with the default keys `NativeTheme<T>`. `keyframes`, `globalStyles` and `Global` get `SharedTheme<T, K>` too, so the function of a keyframes step or of global styles is typed with what it receives, and each of the four assigns to the design system's own types (`SharedStyleBase<SharedTheme<T, K>>['keyframes']`) with no cast ([#253](https://github.com/soroush-tech/umber-style/issues/253)). `useTheme()`, `withTheme` and `ThemeContext` keep the real `T`. Two things follow:

- A function that annotates its theme, `({ theme }: { theme: AppTheme })`, must name `SharedTheme<AppTheme>` when the theme has length keys (an annotation of a theme with no such key is unchanged).
- On the web the value is still a string (or a `var()` reference), so `theme.space[1] * 2` compiles and is `NaN` there. Use `multiply`, `add` and the other helpers, which take a token on both platforms.

A theme on the default style with lengths under other keys (`letterSpacings`, `icon`) writes them with `px()` or `rem()` and names its types without `K`: with `letterSpacings: { tight: px(-0.5) }` and `icon: { sm: px(16) }`, `SharedStyled<AppTheme>`, `SharedStyleSheet<AppTheme>` and `SharedStyleBase<AppTheme>['keyframes']` and `['Global']` take the style's `styled`, `StyleSheet`, `keyframes` and `Global` with no cast, and `theme.letterSpacings.tight + theme.icon.sm` is a `number` in a style function (`packages/react-hybrid/src/sharedTheme.test.tsx`). A step written as text under a key that is not a length key stays text: React Native converts text to a number under the length keys only, so its type stays `string`. An `em` value, which `px()` cannot say, is text on both platforms.

A function sheet whose styles are keywords, `StyleSheet.create((theme) => ({ row: { flexDirection: 'row', alignItems: 'center' } }))`, or `() => ...` with no parameter, compiles: the literals stay literals. `packages/react-hybrid/src/sharedTheme.test.tsx` compiles these cases in the default, the strict and the native programs.

The shared style types are declared in `@umber-style/core`, not derived from React Native's types, so a web app that does not have `react-native` installed has them checked too: `display: 'grid'` at the top level of a shared style is an error there as well, and a package that is no binding, such as the shared style helpers of a design system, names them by depending on the core alone. The `native` part takes the style of the platform once `@umber-style/react-native` is loaded, which it fills by merging into the core's `NativeStyleTypes`; with no binding loaded it takes any keys. The type of the `animated` option (`AnimatedDriver`) is filled the same way: it is the React Native binding's driver where the binding is loaded, so a driver written against it has typed parameters, and an opaque driver otherwise ([#290](https://github.com/soroush-tech/umber-style/issues/290)). The declarations of `umber-style/react-hybrid` load the binding under one condition only: under `react-native` (an app compiled with `customConditions: ['react-native']`, as a React Native app is) the `native` part is checked against the platform's styles, and under any other condition, the web's and `react-server`, nothing loads `@umber-style/react-native` or `react-native`, so a web app that does not have `react-native` compiles the entry with `skipLibCheck` off and its `native` part takes any key ([#278](https://github.com/soroush-tech/umber-style/issues/278)). A hybrid library that is compiled without the condition and wants its `native` part checked adds one import in one of its files, `import type {} from '@umber-style/react-native'` (the merge applies to the whole program, and the library depends on the binding and on `react-native` for its types). `packages/react-hybrid/src/sharedStyleDrift.test.ts` compares the declared keys and values with the installed React Native.

`useStyleValue` is in the shared types, in its common form only: `useStyleValue(10)` or `useStyleValue('10%')` returns `[value, setValue]`, where `value` has `get()` (the number, or the percentage as text, as the first value was) and is a property value of a shared style, `{ left }`, at the top level or in `web`; `setValue` takes a value of the same kind or a function of the previous one. There is no unit argument, no helper that takes the value, no `.value` and no animation: they belong to the entry of one platform (see [Writing styles](writing-styles.md#a-value-that-changes-without-a-render)). On React Native it works with no animated entry too, as a plain value that renders the calling component once per set (with the entry the library's value renders nothing); the server types have it too, as the web server build does. The types are `SharedStyleValue`, `SharedStyleValueSetter` and `SharedUseStyleValue`, and `packages/react-hybrid/src/sharedStyleValue.test.tsx` runs one component on both platforms and checks them.

A tag name such as `'div'` type-checks in shared code and throws on React Native, so give `styled` a component there. See [Style sheets and the style prop](style-sheets.md) for a pattern that does this.

`SharedAnyStyleInput<T>` is the style input of any props, `SharedStyleInput<T, any>`, for a list that collects styles written for different props, for example the styles of several nesting levels of a library. The list spreads into `styled(...)(...list)`, with or without a type argument for the props, with no cast. A style object is still checked, a function still has to return a shared style, and the props of the component do not widen:

```ts
const byNumber: SharedStyleFunction<Theme, { a: number }> = ({ a }) => ({ padding: a })
const byString: SharedStyleFunction<Theme, { b: string }> = ({ b }) => ({ web: { content: b } })
const list: SharedAnyStyleInput<Theme>[] = [byNumber, byString, { opacity: 1 }]
const Typed = styled(Host)<{ a: number; b: string }>(...list)
```

To use a key that a type does not know, cast the style to the type of the platform: `style as WebStyleObject`, or `style as NativeStyleObject`.

The cases above are those of `packages/react-hybrid/src/sharedTypes.test.tsx`, which `pnpm typecheck` compiles twice with the strict switch, with and without the `react-native` export condition (`tsconfig.strict.json`, `tsconfig.strict.native.json`). The server declarations are compiled with the `react-server` condition (`packages/react-hybrid/src/sharedServerTypes.test.tsx`).

### Migrating to 0.12.0

Up to 0.11.0 the entry `umber-style/react` was the hybrid one described above. From 0.12.0 it is the web binding with its own full types (a top-level selector and `display: 'grid'` are accepted, and `useStyleValue` is there), like the other entries of a platform, and the hybrid entry is `umber-style/react-hybrid`, with the conditions `umber-style/react` had: the web binding by default, the React Native binding under `react-native`, the server build under `react-server`, and the shared types. The move is one line:

- Code that runs on React Native, or on the web and React Native from one source, imports `umber-style/react-hybrid` where it imported `umber-style/react`.
- Code that runs on the web only keeps `umber-style/react`, and gets the full web types. It no longer resolves to the React Native binding under the `react-native` condition: a bundler for React Native gets the web binding from that import.

`umber-style/react-native` is unchanged. A module augmentation of the strict switch (`declare module 'umber-style/react' { interface StyleTypeOptions { isStrict: true } }`) names the entry whose types the code compiles against: `umber-style/react-hybrid` for shared code.

## Vue

Vue uses the web types for styles, in the same two modes: `declare module '@umber-style/vue' { interface StyleTypeOptions { isStrict: true } }` switches them to strict. A styled component's props are not typed but for one: `styled` returns a component that takes any attributes, with `style` typed `StyleProp`, so a string (`style: 'width: 3px'`) is a type error, as in React, and `h(Box, useAttrs())` is one too (see [Limits](#limits)). A function style receives the attributes as a `Record<string, unknown>`, with the ones that the annotation of its parameter names typed as it names them (see [The props of a styled component](#the-props-of-a-styled-component)). `StyleProp` and `SheetStyleProp` are exported for a component of your own that types its `style` (see [Sheet entries only](#sheet-entries-only)).

## The theme of a style function: `ThemeRefs`

On the web a token is `var(--name)` at run time, so a style function is given the theme typed that way: `ThemeRefs<AppTheme>`, from `@umber-style/core`, which `@umber-style/react` and `@umber-style/vue` re-export. A token of mode `variable` or `fallback` is `` `var(--${string})` ``; a token of mode `val`, a part of mode `asIs` (`breakpoints` and `components` by default), a boolean, a function, `null` and `undefined` keep their types. Where the theme is typed as references the compiler catches `theme.space[1] * 2`, which compiled before and produced `NaN` at run time. From `packages/react/src/style/themeRefs.types.test.tsx` and `packages/vue/src/themeRefs.types.test.ts`:

```tsx
const theme = defineTheme({
  palette: { primary: '#0000ff' },
  space: [0, 4, 8],
  breakpoints: ['40em'],
  zIndex: val({ modal: 10 }),
})
const { styled } = createStyle(theme)

const Box = styled('div')(({ theme: view }) => ({
  color: view.palette.primary, // `var(--${string})`
  zIndex: view.zIndex.modal, // number: val keeps the real type
  padding: view.space[1], // a reference: good where a length goes
  // @ts-expect-error a reference is not a number: it cannot be multiplied
  margin: view.space[1] * 2,
  maxWidth: view.breakpoints[0], // string: breakpoints keep their real type
  paddingBlock: multiply(view.space[1], 2), // calc(var(--space-1) * 2)
}))
```

It applies to `styled` (a function, a template, and the `Interpolation` and `CreateStyled` defaults), to `StyleSheet.create` given a function, to `keyframes`, to `globalStyles` and to `Global`, in both web bindings and in the server build of React. `useTheme()`, `withTheme`, `ThemeContext`, `ThemeProvider`, `themeClass` and `when` keep the real theme. A function that annotates its parameter writes `ThemeRefs<AppTheme>` (`(theme: ThemeRefs<AppTheme>) => ...`).

The mode of a part is read, in this order, from the `$modes` of the theme for its path, and from the part around it. The marks (`variable()`, `fallback()`, `val()`, `asIs()`) are read by `defineTheme`, whose type names each of them under `$modes`; a theme of an `interface` says its modes with an optional `readonly $modes?: { readonly sizes: 'asIs' }`, which is read as a required one is (see [Themes](themes.md#a-library-that-declares-the-modes-of-its-theme)). For several registered themes a part is kept as it is only where every theme says so; the old names `reference`, `inline` and `raw` are read as the new ones. With the strict switch a property also takes a reference, so `position: theme.palette.primary` passes where a closed set of keywords would refuse a string.

A mark gives back its argument with the mark in its type, and the result is accepted where the plain value is, also into a type whose members are all optional and with no type argument: `interface Layout { gutter?: number }` and `{ layout: asIs({}) }` compile, as do `val({})`, `variable({})` and `fallback({})` (`packages/core/src/theme/tokenMarks.test.ts`). The type of the mark is not exported: name the type you give (`Layout`).

To keep a number a number in a style function, mark its part `val()` or `asIs()`, or take it from `useTheme()`; to compute with a token use `multiply`, `divide`, `add`, `subtract` and `negate` ([Tokens](tokens.md#arithmetic-on-tokens)).

## The props of a styled component

The props of a styled component's own are the type argument (`styled('p')<{ tone?: 'info' | 'danger' }>(...)`), or, with no type argument, the props that the annotation of a function style names: in the arguments of `styled`, and in a template. `theme` is never one of them: the component reads the theme of its provider. From `packages/react/src/style/inferredProps.types.test.tsx`:

```tsx
const A = styled('button')(
  ({ theme: view, tone = 'a' }: { theme: ThemeRefs<AppTheme>; tone?: 'a' | 'b' }) => ({
    color: view.palette[tone],
  })
)

const H = styled.h1`
  opacity: ${({ isMuted }: { isMuted?: boolean }) => (isMuted ? 0.5 : 1)};
  color: ${({ theme: view }: { theme: ThemeRefs<AppTheme> }) => view.palette.a};
`

;<A tone="b" type="button" />
;<H isMuted>x</H>
// @ts-expect-error a prop of the component's own takes its values only
;<A tone="c" />
// @ts-expect-error a boolean prop takes no number
;<H isMuted={1} />
```

A prop that the annotation requires is required on the component. `theme` in the annotation is checked against what the function receives, `ThemeRefs<AppTheme>` on the web: annotated with the real theme (`theme: AppTheme`, whose tokens are numbers) it is a type error. Write `ThemeRefs<AppTheme>` as its type, or leave `theme` out of the annotation. A `theme` given in the type argument is not a prop of the component either.

The props are not inferred from a function with no annotation: the component takes the props of its tag alone, and a function that reads props of its own gives them with the type argument, as before. A template that holds a styled component (a selector, `` styled.div`${Other} { ... }` ``) infers none either: its functions are typed with the props of the type argument, so give the props that an annotated function in it names with the type argument: without it, that function is a type error (or, where it names `theme` too, its other props are not the component's). With several annotated functions, the props are those of the annotation that holds the others (`{ tone?: 'a' | 'b' }` and `{ tone?: 'a' | 'b'; size?: number }` give `tone` and `size`); where neither holds the other, those of the first, and a later function that names none of them is a type error. Name all the props in one annotation, or give the type argument.

In Vue the component still takes any attribute: an annotated function style reads the attributes that it names with their types, a required one too, and its `theme` is checked against the references in the same way (`packages/vue/src/inferredProps.types.test.ts`). In `umber-style/react-hybrid` the props are inferred as in React, `theme` left out; there the theme of a function style is `SharedTheme<T>` (`packages/react-hybrid/src/sharedTypes.test.tsx`, `sharedTheme.test.tsx`).

## Sheet entries only

Each binding and `umber-style/react-hybrid` export two types for a `style` prop: `StyleProp`, what the `style` of a styled component takes, and `SheetStyleProp`, the part of it that takes sheet entries only, for a design system whose components take no plain style objects. The names are the same everywhere.

| Package                     | `StyleProp` takes                                                                               | `SheetStyleProp` takes                                                                                                      |
| --------------------------- | ----------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `@umber-style/react`        | entries, handles, web style objects, `CSSProperties` (not with the strict switch), falsy, lists | entries (`StyleSheet.create`, `useStyle`, `css()`), handles, `false`, `null`, `undefined`, nested lists                     |
| `@umber-style/vue`          | entries, handles, web style objects, falsy, lists                                               | the same as React                                                                                                           |
| `@umber-style/react-native` | native style objects (the platform's own included), handles, falsy, lists                       | `SheetStyleProp<S = ViewStyle>`: the entries of the binding (`StyleSheet.create`, `useStyle`), handles, falsy, nested lists |
| `umber-style/react-hybrid`  | `SharedStyleProp`: shared entries, handles, shared style objects, falsy, lists                  | shared entries (`StyleSheet.create`, `useStyle`, `css()`), handles, falsy, nested lists                                     |

A plain style object and a string are type errors in `SheetStyleProp`, on every platform. A `SheetStyleProp` is a `StyleProp`, so a component passes it on to the `style` of one of its parts as it is. From `packages/react/src/style/sheetStyleProp.types.test.tsx`:

```tsx
const object = StyleSheet.create({ a: { color: 'red' } })
const themed = StyleSheet.create((theme) => ({ b: { color: theme.palette.primary } }))
const accepted: SheetStyleProp[] = [
  object.a,
  themed.b,
  [object.a, [themed.b, false]],
  null,
  undefined,
  false,
  css({ color: 'red' }),
]
const asStyle: StyleProp = accepted

// @ts-expect-error a plain object
const plain: SheetStyleProp = { color: 'red' }
// @ts-expect-error a string
const text: SheetStyleProp = 'x'
```

`themed.b` is a handle, typed `ThemedEntry` ([Style sheets](style-sheets.md#a-sheet-of-the-theme-without-a-hook)). It carries its sheet's names, so a misspelt name is a type error, and it is not taken by `apply`, `css()`, `useStyle` or the `style` of a plain element.

On React Native an entry of the binding is typed `NativeSheetEntry`: a native style with a mark that exists for the compiler only, which a plain object and a style of the platform's `StyleSheet.create` do not have; `StyleProp` still takes both. `S` is the kind of the component the prop is for, `ViewStyle`, `TextStyle` or `ImageStyle`, and picks the keys the entry is typed with; an entry of the binding has every key, so it fits every kind. From `packages/react-native/src/theme/themedStyle.test.tsx`:

```tsx
const object = StyleSheet.create({ box: { margin: 1 }, label: { fontSize: 12 } })
const view: SheetStyleProp[] = [object.box, sheet.card, [false, [null, sheet.tone]], undefined]
const text: SheetStyleProp<TextStyle> = [object.label, sheet.card]
const image: SheetStyleProp<ImageStyle> = object.box

const own = platformSheet.create({ box: { margin: 1 } })
// @ts-expect-error a plain object
const plain: SheetStyleProp = { margin: 1 }
// @ts-expect-error a style of the platform StyleSheet
const registered: SheetStyleProp = own.box
const taken: StyleProp = [{ margin: 1 }, own.box]
```

In `umber-style/react-hybrid` the one type serves both platforms: `packages/react-hybrid/src/sharedSheetStyleProp.test.tsx` is compiled with and without the `react-native` export condition.

A prop typed `SheetStyleProp` takes entries from the side it is on: a style does not cross from a server component to a client component ([A style passed from a server component](style-sheets.md#a-style-passed-from-a-server-component)).

## Server components

Under the `react-server` condition `@umber-style/react` has `useTheme` (a plain function that returns the base theme), `readTheme` (another name of it), and no `ThemeContext`. The compiler picks the server types when its configuration has the `react-server` custom condition (`"customConditions": ["react-server"]` in `compilerOptions`). Without it the types are those of the client build: `readTheme` is reported as missing, and `useTheme` is typed in both. Both `@umber-style/react` and `umber-style/react-hybrid` follow the condition: under it, `umber-style/react-hybrid` has `useTheme` and `readTheme`, because that is what it is at run time. See [Server rendering](server-rendering.md).

## The type names apps import

These names describe the same shapes as the types that existing apps import today (the list of names comes from the issue), so that code written against them compiles with only the scope of its imports changed. They are UmberStyle's own types: code that mixes them with types of another library may not line up.

One import of an app that moves over changes by more than the scope: the prop filter. Its path names the platform, because each platform takes other props: `import isPropValid from '@umber-style/is-prop-valid/react'` (or `/vue`, `/react-native`), and the package has no root entry. See [Prop filters](prop-filters.md).

| Name                     | What it is                                                                                                                                                                  | Declared in                                                                   |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `CSSObject`              | A style written as an object on the web: `WebStyleObject` under another name                                                                                                | `@umber-style/core`                                                           |
| `Keyframes`              | What `keyframes` returns: the name of the animation, a plain `string`                                                                                                       | `@umber-style/core`                                                           |
| `SerializedStyles`       | What `css()` of a web binding returns: a sheet entry, `SheetEntry`                                                                                                          | `@umber-style/core`                                                           |
| `Interpolation<Props>`   | Anything `styled` takes: a style object, a `css()` value or entry, a function of the props and `theme` (the references of `Theme`), `null`, `undefined`, `false`, or a list | `@umber-style/core`; each binding with its `Theme`                            |
| `Theme`                  | The theme of the default style, an interface an app merges its theme into                                                                                                   | `@umber-style/core`, and each web binding                                     |
| `ThemeRefs<T>`           | The theme `T` as a style function sees it on the web: a reference, `` `var(--${string})` ``, for each token of mode `variable` or `fallback`                                | `@umber-style/core`; `@umber-style/react` and `@umber-style/vue` re-export it |
| `UmberCache`             | The cache of `@umber-style/cache`                                                                                                                                           | `@umber-style/core`                                                           |
| `StyledComponent`        | A component made by `styled`: a React component in `@umber-style/react`, a Vue component in `@umber-style/vue`                                                              | each web binding                                                              |
| `StyledOptions`          | The options of `styled(tag, options)`                                                                                                                                       | each binding                                                                  |
| `FilteringStyledOptions` | `StyledOptions` whose `shouldForwardProp` is a type guard                                                                                                                   | each web binding                                                              |
| `CreateStyled`           | The type of `styled` itself, with its tag shorthands                                                                                                                        | each web binding                                                              |
| `PropsOf<C>`             | The props of a component or a tag                                                                                                                                           | each web binding                                                              |
| `CreateStyledComponent`  | What `styled(tag, options)` returns, with the props of the component given as type arguments: the type a wrapper of `styled` returns                                        | `@umber-style/react`                                                          |

`@umber-style/react` (both builds) exports all of them, and `@umber-style/vue` all but `CreateStyledComponent`; `@umber-style/css` re-exports the six of the core; `@umber-style/styled` re-exports the component types of `@umber-style/react` with `CSSObject`, `Interpolation` and `Theme`; each of them also re-exports `StyleTypeOptions`; `@umber-style/cache` re-exports `UmberCache`. A file needs one import, from the package of its framework:

```tsx
import type { CSSObject, Keyframes, SerializedStyles, StyledComponent } from '@umber-style/react'

const card: CSSObject = { padding: 8, '&:hover': { opacity: 0.8 } }
const raised: SerializedStyles = css(card)
const fade: Keyframes = keyframes`to { opacity: 1; }`

interface ButtonProps {
  tone: 'primary' | 'danger'
}
const Button: StyledComponent<'button', ButtonProps> = styled('button')<ButtonProps>(
  ({ theme, tone }) => ({ color: tone === 'primary' ? theme.palette.primary : 'firebrick' })
)
```

Where the shapes differ from the types apps import today:

- `StyledComponent<C, P>` takes the tag first and the props of its own second (`StyledComponent<'button', ButtonProps>`), not the props first.
- `SerializedStyles` is a sheet entry, not an object with the CSS text: it prints as its class name.
- `Keyframes` is a `string`: it is the name, and it is used as one.

### A `shouldForwardProp` type guard

When `shouldForwardProp` is a type guard, the component takes only the props of the tag that it names, and its own props:

```tsx
const options = {
  shouldForwardProp: (prop: string): prop is 'href' | 'children' =>
    prop === 'href' || prop === 'children',
} satisfies FilteringStyledOptions<ComponentProps<'a'>, 'href' | 'children'>

const Link = styled(
  'a',
  options
)<{ isActive?: boolean }>(({ isActive }) => ({
  fontWeight: isActive ? 'bold' : 'normal',
}))

// @ts-expect-error `title` is not forwarded, so it is not a prop
const dropped = <Link title="x" />
```

TypeScript reads some filters as type guards by themselves: `(prop) => prop === 'id'` is one, and narrows the props to `id`. Give such a filter a `boolean` return type to keep every prop of the tag: `(prop): boolean => prop === 'id'`. A filter like `(prop) => prop !== 'tone'` is not a type guard and keeps them all.

### A wrapper of `styled`

A design system often has a `styled` of its own, which adds options and styles and passes the rest to `styled`. It is typed with `CreateStyledComponent<ComponentProps, SpecificComponentProps, JSXProps>`: the props of the component, in two parts (a wrapper puts its own, such as `as`, in the first, and the props of the tag in the second), and props that only the element takes (`ref`). Called with styles, it makes a component that takes all of them, the props given as its type argument (`<{ tone?: string }>`) or named by the annotation of a function style, `as` and `style`. A function style reads the same props, the ones of the type argument over the others, and `theme`. `StyledFactory`, what `styled(tag)` returns, is `CreateStyledComponent` with the props of the tag. `StyledOptions<Props>` takes the props of the tag as a type argument that changes nothing, so that a wrapper can name it next to `FilteringStyledOptions<Props, Forwarded>`.

```tsx
/** `CreateStyledComponent` over the theme of the app, seen as references: what a style function gets. */
type AppStyled<
  Props,
  Specific extends object = object,
  JSXProps extends object = object,
> = CreateStyledComponent<Props & object, Specific, JSXProps, ThemeRefs<AppTheme>>

type WrappedTags = {
  [Tag in keyof JSX.IntrinsicElements]: AppStyled<{ as?: ElementType }, JSX.IntrinsicElements[Tag]>
}

interface WrappedStyled extends WrappedTags {
  <Tag extends keyof JSX.IntrinsicElements>(
    tag: Tag,
    options?: StyledOptions<JSX.IntrinsicElements[Tag]> & CustomizationOptions
  ): AppStyled<{ as?: ElementType }, JSX.IntrinsicElements[Tag]>
  // ...and the forms for a component, and with FilteringStyledOptions.
}

const styled = Object.assign(
  createCustomizable as unknown as CreateStyled<ThemeRefs<AppTheme>>,
  baseStyled
) as unknown as WrappedStyled

const Box = styled('div', { name: 'Box', label: 'Box' })<{ tone?: 'primary' | 'text' }>(
  ({ theme, tone = 'primary', ...props }) => ({
    color: theme.palette[tone],
    padding: theme.space[1],
  })
)
```

`theme` is `ThemeRefs<AppTheme>` and `props` holds the props of a `div`, with no annotation, under `strict`. A wrapper that used to put `theme?: AppTheme` among the props of the component to type `theme` drops it and gives the theme as the fourth type argument of `CreateStyledComponent` (`CreateStyled<ThemeRefs<AppTheme>>` for `styled` itself): a `theme` among the props would be intersected with the references and make a reference look like the real value again. `Object.assign` copies the tag shorthands, which are own members of `styled` (see [Writing styles](writing-styles.md#tag-shorthands)). The two assertions (`as unknown as`) stay: the wrapper is a function written by hand that forwards to `styled`, and TypeScript cannot check such a function against the overloads of `styled`, so its type is given, not checked. A mistake in the wrapper is not a type error; the tests of the components it makes are what find it. The whole wrapper, with five forms, a class component with a `ref`, and a function of the theme that returns a list, is `packages/react/src/styled/styledWrapper.types.test.tsx`.

The `theme` of `ThemeProvider` of the default style takes the theme of such an app as it is, an object or a function of the theme above whose parameter the app types, while the app has not declared its members in `Theme`:

```tsx
const derive = (outer: AppTheme): AppTheme => ({ ...outer, name: `${outer.name} derived` })

<ThemeProvider theme={appTheme}>
  <ThemeProvider theme={derive}>{children}</ThemeProvider>
</ThemeProvider>
```

A `Theme` with no members of its own has one optional member, and TypeScript rejects an object that shares no member with a type whose members are all optional. So while `Theme` has no other member, the provider takes any object, or a function of the theme above. Once an app declares its theme in `Theme`, the provider takes that theme, or a part of it, and checks it.

### `Register`, the themes of the app

The theme of the default style of every binding is the interface `Theme` (below). When an app fills `Register` with its themes, `Theme` takes their shape: the core's `Theme` extends one object type made of them, with the keys that every theme has, each typed with the union of the themes' values, and each binding's `Theme` extends the core's. `Interpolation`, `CreateStyled` and `CreateStyledComponent` read `Theme` as their default theme. A declaration file writes an interface by name, so a library that re-exports or wraps an API with an inferred type (`export const useDsTheme = () => useTheme()`) writes `Theme`, and the app's themes reach it. When an app fills both, `Theme` has the members of both. How to fill it, and how a library fills it for its apps, is in [Themes](themes.md#way-3-register-the-themes-of-the-app). A key that only one theme has is an error where it is read, and themes of different shapes are not compared.

### The interface `Theme`, the older way

The core declares `Theme`. Each web binding declares its own `Theme`, which extends the core's, and that one is the theme of its default style: of `styled`, `useTheme`, `StyleSheet` and `ThemeProvider` imported directly. An app adds its members in either module, or in both. Derive the declaration from the theme object, as here, so that the type and the value cannot drift apart (the repository's lint rule `no-empty-object-type` allows this one empty `extends`); `createStyle(theme)` needs no declaration at all:

```ts
// For every binding: the theme shared by React, Vue and React Native, derived from the object.
const shared = { palette: { primary: '#0000ff', onPrimary: '#ffffff' }, space: [0, 4] }
type SharedTheme = typeof shared

declare module '@umber-style/core' {
  interface Theme extends SharedTheme {}
}

// For React alone, as apps declare their theme today with the scope changed.
declare module '@umber-style/react' {
  interface Theme {
    radii?: { card: number }
  }
}
```

The theme of `@umber-style/react` then has `palette`, `space` and `radii`. The same works with `@umber-style/vue`. Both forms are compiled together by the repository's type tests (`packages/react/src/style/augmentation.test.tsx`, `packages/vue/src/defaultStyle.test.ts`). `@umber-style/react-native` has no `Theme` of its own: it reads the core's. The types of `umber-style/react-hybrid` use the `Theme` of `@umber-style/react`.

An engine made for the default style of a binding (`configure({ engine })`) is typed with that binding's `Theme`: `createLazyEngine<Theme>()`, with `Theme` imported from the binding. One made with the core's `Theme` is accepted while the binding adds no required member of its own.

## How the cost of the types is kept

A design system often has a base component whose props are the attributes of an element and its groups of style props: several hundred members. Each component styled from it makes the type checker build the props of the base without the props the component names, twice: the props a function style reads, and the props of the element. Filtering hundreds of keys once for each component is what costs.

The types of `@umber-style/react` skip that work where it changes nothing. Where the props given as the type argument name no prop of the tag (`styled(Flex)<{ isOpen: boolean }>`), nothing is removed, so the props of the tag are used as they are: one type for each tag, made once and shared by every component styled from it. Where they share props (props that extend the base's, `interface PanelProps extends FlexProps`), the props of the tag without them are computed as before. The types are the same either way; what compiles and what is an error did not change.

On the design system these types were measured with (220 `styled` calls, a base of several hundred props, a wrapper of `styled` with five overloads), `tsc --noEmit --extendedDiagnostics` with TypeScript 7.0.2 counted, against the published declarations:

| Types of `@umber-style/react` | Instantiations | Types   | Memory | Check time |
| ----------------------------- | -------------- | ------- | ------ | ---------- |
| 0.1.0                         | 1,938,543      | 349,873 | 695 MB | 0.748 s    |
| 0.1.1                         | 1,374,738      | 274,576 | 674 MB | 0.703 s    |

(The median of three runs, on one machine. The same package with the styling library it moved from counted 1,036,010 instantiations, 223,083 types, 632 MB and 0.652 s.)

`pnpm typecheck` keeps the cost from growing back. The typecheck of `@umber-style/react` ends with `scripts/check-type-cost.mjs`, which compiles `packages/react/type-cost/designSystem.tsx`: the shapes above written fresh, a base component of about 370 props, a wrapper of `styled` with the five overloads, twenty components styled from the base (six with props that extend the base's, fourteen with a few of their own) an element of each, a theme of about a hundred tokens through `defineTheme`, whose `$modes` are typed from its paths and its marks, and the style functions of a `createStyle` over that theme (a function style, a function sheet, `keyframes`), which read tokens of every mode through `ThemeRefs` (about 7,300 instantiations). It subtracts the count of `engineOnly.ts`, which imports the same modules and uses nothing, so the number is the cost of those shapes and not of the engine's own source. It fails when the number is above the budget in the script, 177,000: about 1% over the 175,511 that the types count now (169,874 before `as` kept the props of the original next to those of what it names, [#415](https://github.com/soroush-tech/umber-style/issues/415); 165,045 before `as` took the props of what it names, [#322](https://github.com/soroush-tech/umber-style/issues/322); 152,811 before it also related the references of two different themes, a style function annotated with `ThemeRefs` of a plain theme type given to a `createStyle` over a `defineTheme` theme, which cost about 2,380,000 instantiations when the search for a mode below a part walked the theme, [#140](https://github.com/soroush-tech/umber-style/issues/140); 153,191 before `theme` took a name and `switchKey` was added to the call signature for `themes`, #181; 153,193 before that call signature, #179; 149,358 before the factory call of a styled component checked its props against the parameter of `mapProps`, #144; 148,398 before the props of a styled component were inferred from the annotation of a function style, #117; 145,508 before `defineTheme` wrote the marks into the type of `$modes`, #121; 138,196 before the types read the theme as references, #11). The types of 0.1.0 count 175,941 there.

The same script measures the app of the register chain of `fixtures/register-bridge` ([Themes](themes.md)), which reads its registered themes by every API through the built declarations of two libraries: the typecheck of that app ends with `check-type-cost.mjs register-chain`. It subtracts a program that imports the design-system layer and uses nothing (`chain-app/baseline/index.ts`), and fails above 21,600: about 10% over the 19,666 that the types count now (15,595 before #415; 14,334 before `as` took the props of what it names, #322; 14,275 as quoted before, 14,097 before the call signature for `themes` of `ThemeProvider`, #179; 13,872 before #144, 13,720 before #117).

The third fixture is a design system written once on `umber-style/react-hybrid` (`packages/react-hybrid/type-cost/designSystem.tsx`): a theme through `defineTheme`, a `createStyle` over it, a sheet from `StyleSheet.create`, and twelve components styled over `View`, `Text` and `Pressable` with the shared style types (state blocks through `at(state(...))`, `web` and `native` parts, style functions that read the theme and the component's props), and the public type of two of them (`SharedPublicComponent`). The typecheck of `@umber-style/react-hybrid` ends with `check-type-cost.mjs hybrid`, which compiles both programs with the `react-native` condition, as a library for React Native does (so the binding's types are loaded in both and the number is the cost of the design system, not of loading the binding: without the condition the same count reads about 15,700 because the binding's own work is then not subtracted), and subtracts a program that imports the same modules and uses nothing (`engineOnly.ts`). It fails above 14,300: about 20% over the 11,858 that the types counted before the shared style types moved into `@umber-style/core` ([#197](https://github.com/soroush-tech/umber-style/issues/197)); they counted 12,538 after the strict shared lengths ([#193](https://github.com/soroush-tech/umber-style/issues/193)) and counted 11,924 with the theme of a style function typed as `SharedTheme<T>` ([#195](https://github.com/soroush-tech/umber-style/issues/195)); the script measured 8,918 before the state and scheme blocks of a shared style were checked counted 10,205 with those checks ([#194](https://github.com/soroush-tech/umber-style/issues/194)) and counts 12,508 now (10,567 before `as` took the props of the component it names, [#322](https://github.com/soroush-tech/umber-style/issues/322)).

The number is a count of instantiations: how many times the checker made a generic type for some type arguments (a `Pick`, an `Omit`, each member of a conditional type). For one version of TypeScript and of `@types/react` it is the same on every run, where a time is not, so a budget can be exact. The script compiles with `--singleThreaded`: with several checkers, a type that two files need is made once in each, and how the files are shared out moves the total. When TypeScript or `@types/react` is upgraded, the count moves: measure it again and set the budget the same way.

## Limits

- With TypeScript 7.1, a library whose emitted declarations name React's types only through a binding (it re-exports `styled` or `ThemeProvider` with no annotation, and imports nothing from `react`) gets TS2883, "cannot be named without a reference to ... @types/react ... not portable", though it is the same package: TypeScript writes `import('react')` in the declarations only when the library itself resolves `react`. An `import type {} from 'react'` in the library's entry is enough; a library of React components already has one (`fixtures/register-bridge/styling`).
- `ThemeRefs` reads `$modes` only, an optional one that an interface declares included: the `modes` option of the engine and the deprecated `rawKeys` are not seen, so a token given its mode there is typed by the mode of its part in the theme. A mark of a theme that did not go through `defineTheme` is not read. A mode on one item of an array is typed by the mode of the array. An optional `$modes` is not checked against a theme object, and `defineTheme` names the marks to six levels down. A CSS-wide keyword as a token (`inherit`) is typed as a reference. Marks and literal `$modes` paths below `breakpoints` and `components` are read. See [Tokens](tokens.md#limits).
- Inside a function that is generic over the theme (`<T extends AppTheme>`), the members of `ThemeRefs<T>` are not resolved: use a theme type that is not generic there.
- `ThemeRefs<any>` is an object whose members are `any`, not `any` itself.
- The theme of a style function of shared code (`umber-style/react-hybrid`) is `SharedTheme<T>`, the real theme with the steps of the length keys as numbers, and React Native gives real values: neither uses `ThemeRefs`. The key list is the default of the web unless it is given: `createStyle` infers it from its `lengthKeys` or takes it as a type argument (`createStyle<AppTheme, 'space' | 'sizes'>(theme)`, which stays after 1.0), and the default `styled` and `StyleSheet` are typed with it by `SharedStyled<Theme, K>`; `configure({ lengthKeys })` alone does not change the types of the default style, so a library with other keys casts the default `styled` once, or writes its lengths with `px()`, which `SharedTheme` maps by value (#222). A keyword step typed as a plain `string` under a length key is a `number` in the type and the keyword at run time: type it as its literal. Arithmetic on a token compiles and is `NaN` on the web. The plain-JavaScript `Engine<T>` and `Tokens.refs` keep the real type `T`.
- The props of a styled component are inferred from the annotation of a function style only: a function with no annotation gives none, and a template that holds a styled component (a selector) infers none, so the props that an annotated function in it names are given with the type argument (`` styled.div<{ isOpen?: boolean }>`...` ``), and without it that function is a type error or its props are not the component's. With several annotated functions, the props are those of the annotation that holds the others, else those of the first one, and a later function that names none of them is a type error.
- A wrapper of `styled` written by hand is typed with assertions: its function is not checked against the overloads of `styled`, and a mistake in it is not a type error ([A wrapper of `styled`](#a-wrapper-of-styled)).
- Without the `react-native` condition the `native` part of a shared style is not checked, because the binding that checks it is not loaded (above); `pnpm smoke:packed` compiles the entry in a web app with no `react-native`, `skipLibCheck` off, and under the condition with a key that is no style of the platform. The shared style types leave out the object forms that React Native takes for `backgroundImage`, `backgroundPosition`, `backgroundRepeat`, `backgroundSize`, `boxShadow`, `filter` and `transform` (the text forms are accepted), and its own color object.
- The values of colours and lengths are not checked, on any platform, but for the top level of a shared style with the strict switch (see [Web and mobile](#web-and-mobile-umber-stylereact-hybrid)): a length inside `web` or `native` is the platform's own, and a length that is a text with a unit is an error only there.
- The `style` attribute of a Vue styled component is typed as `StyleProp`, and nothing else is: a string is a type error and still throws at run time; a string in a list and a static `style="..."` of a template work at run time but are type errors where they are checked, and a template is checked only by `vue-tsc`, which the repository does not run. Forwarding `attrs` to a styled component needs `style` declared as a prop typed `StyleProp` ([Vue](vue.md#limits)); the `CSSProperties` of Vue is not accepted. A `ref<StyleProp>` is "excessively deep" to TypeScript 7.0.2: use `shallowRef`.
- On React Native the kind `S` of `SheetStyleProp<S>` does not tell a text entry from a view entry: the entries of the binding are typed with every key. The mark of `NativeSheetEntry` is not checked at run time; a value cast to it passes.
- `SheetEntry` is an interface of one member, `className`: an object of your own with a `className` string type-checks as an entry.
- `StateKey` is any `@state` key on the web and React Native entries, so a key written by hand (`'@state pressd'`) type-checks there: only the argument of `state()` is checked. In `umber-style/react-hybrid` the key is the literal one and a misspelt key is not a state block. The state props are typed on every styled component, also one whose styles name no state, where they are forwarded as any prop. A library hides them from its users with `SharedPublicComponent<C, P>` (`export const Button: SharedPublicComponent<typeof Pressable, Props> = Root`, with no cast): the same props without `pressed`, `hovered` and `focused`, while `Root` keeps them inside the library.
- By default a misspelt key, a keyword that does not exist (`display: 'gird'`) and a selector without `&` compile, in a nested style as at the top: that is the price of the drop-in. The strict switch catches them again, for the whole program; it cannot be switched on for one file.
- By default the extra keys of a style must hold a style or a value: an object typed with another key whose value is neither (a shared style with its `native` part, given to the `styled` of a web binding) is a type error where the strict types accepted it, because the strict types have no index signature for such a key.
- By default a style typed by an interface, such as a variable of type `CSSProperties`, is not taken as an argument of `styled`, `css` or a sheet: an interface has no index signature. The `style` prop takes `CSSProperties`; elsewhere spread it, `{ ...inline }`.
- The `style` declared by the props of a component's own (props that extend `HTMLAttributes` have one) is replaced by the `style` of the styled component, which takes everything it took; before it was the intersection of the two, in both modes.
- With the strict switch, a computed key written directly in a web style object is a type error, whatever its type: use `at()`. The cause is in TypeScript, and was reproduced with 7.0.2. The computed key becomes a `string` index signature of the object, which has to satisfy every index signature of the target, the custom property one included:

  ```ts
  declare const key: `@media ${string}`
  type Nested = { color?: string }
  // Accepted: no custom property signature.
  const a: { color?: string; [k: `@${string}`]: Nested } = { [key]: { color: 'red' } }
  // Rejected: 'string' and '`--${string}`' index signatures are incompatible.
  const b: { [k: `--${string}`]: string; [k: `@${string}`]: Nested } = { [key]: { color: 'red' } }
  ```

  Letting the custom property signature take a style would accept the key and also accept `'--x': { color: 'red' }`.

- The shared types are an intersection: a valid web style (`display: 'block'`) is a type error in shared code and goes in `web`.
- Types do not know which props of a host element `shouldForwardProp` forwards, unless it is a type guard: then they narrow the props to the ones it names, also for a component tag, which receives every prop at run time.
- `styled(tag)` has four call forms (a function first, a template whose props are inferred, a template that holds a styled component, styles). A mistake in a style is reported against the styles form, and an error message can list the other forms too.
- A function style reads the props of the tag too, and the props of the type argument (or of its annotation) win over them: a prop that both name (`size` of an `input`) has the type of the type argument, not an intersection of the two.
- The cost of the types is still above that of the styling library an app moves from, on the one design system it was measured with: 33% more instantiations, 23% more types, 7% more memory and 8% more check time. Most of the rest is where a component's props extend the base's, and the props of the base without them are computed for each component.
- The budgets of `check-type-cost.mjs` count instantiations, single-threaded, on three fixtures, in the workspace. They do not measure time or memory, nor the cost of a shape that no fixture has; the check times above were measured on one machine, which other work on it moves by several percent.
- `Register` gives its shape to `Theme`, which types the default style of each binding and of the umbrella, and the default theme of `Interpolation`, `CreateStyled` and `CreateStyledComponent`; a theme given by hand (`createStyle(theme)`, `Styled<MyTheme>`) keeps its own. There is one registry for a program. The shape is one object, not the union of the themes, so the theme cannot be narrowed by one of its values, and themes typed with `Theme` itself cannot be registered (a cycle: see the Limits of [Themes](themes.md#limits)).
- While `Theme` has no member of its own, the `theme` of `ThemeProvider` of the default style is not checked against the app's theme, and a function given to it with no type on its parameter gets `object`. `useTheme()` then returns `Theme`, which has none of the app's members: declare them in `Theme`, or cast.
- With the strict switch, the `style` prop of a styled component takes sheet entries and web style objects, not React's `CSSProperties`: props spread from `HTMLAttributes` into a styled component (`<Root {...rest} />` with `style` in `rest`) are a type error. TypeScript reports it twice: the error, and "Expression produces a union type that is too complex to represent", which it hits while it explains the first. It was reproduced with a union that holds the strict style and an object of many keys that does not fit it; a union that holds only the properties does not give it, which points at the pattern index signatures of the strict style. The default types give neither error.
- With the strict switch, a style object whose type was inferred where nothing typed it (a function with no return type that is not written in the call, or a variable) has `display: string`, which is not one of the values of `display`: give it a return type of `WebStyleObject`, use `satisfies`, or write `'flex' as const`.
- The examples of `Register` were compiled by the type tests of `packages/umber-style/register-types/` and by the bridge of `fixtures/register-bridge`.
- The examples were compiled by the type tests of `packages/react/src/styleTypes.default.test.tsx`, `packages/react/src/typeNames.types.test.tsx`, `packages/react/src/styled/styledWrapper.types.test.tsx`, `packages/react/src/style/augmentation.test.tsx`, `packages/react/src/style/themeRefs.types.test.tsx`, `packages/react/src/style/inferredProps.types.test.tsx`, `packages/core/src/theme/themeRefs.test.ts`, `packages/vue/src/css.test.ts`, `packages/vue/src/themeRefs.types.test.ts`, `packages/vue/src/inferredProps.types.test.ts` and `packages/vue/src/styleProp.types.test.ts`; the strict ones with the switch (`packages/react/src/webStyle.test.tsx`, `packages/core/src/sheet/globalStyles.test.ts`). The wrapper of `packages/react/src/styled/styledWrapper.types.test.tsx` has the shape of the one of a design system that was compiled against these types; `packages/react/src/styleTypes.default.test.tsx` holds the shapes of its components that the strict types reject: the `CSSProperties` of a spread, a widened value, a computed key.
- The examples were compiled with TypeScript 7.0.2. Other versions were not tried.
