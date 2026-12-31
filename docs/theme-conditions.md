# Theme conditions

After this page you can write a style that applies only in one theme or one colour scheme: a border only in dark, a shadow only in light, a rule for a specific brand.

Most differences between themes are tokens, and a token needs no condition: the variable changes and the style follows. Use a condition when there is no token to carry the difference.

## `when` and `whenScheme`

Two functions make style keys. They come from the engine, from every binding, and from `createStyle`:

- `when(theme, colorScheme?)` is a key for "the nearest theme is this theme".
- `when(name)` is a key for "the nearest switch shows the theme named `name`", for a page whose provider has `themes`: see [Conditions with several themes](#conditions-with-several-themes-whenname).
- `whenScheme('light' | 'dark')` is a key for "the nearest colour scheme is this one".

The value under a key is a nested style. It may hold selectors and at-rules. In a web style object a key from `when()` is a computed key: the default types take it written directly, and with the strict ones it is written with `at(key, style)`, which spreads `{ [key]: style }` and keeps the style checked: see [Typed styles](typed-styles.md). On React Native, and in a shared style outside its `web` part, the computed key is written directly (see below).

```tsx
import { at, createStyle } from '@umber-style/react'

const lightTheme = {
  palette: { primary: '#1b5fd1', surface: '#ffffff' },
  space: [0, 4, 8, 16],
}
const darkTheme = { palette: { primary: '#8ab4ff', surface: '#101114' } }

const { styled, ThemeProvider, when, whenScheme } = createStyle(lightTheme, { prefix: 'umber' })

const Card = styled('div', { name: 'Card' })({
  border: 'none',
  ...at(when(darkTheme, 'dark'), { border: '1px solid white', '&:hover': { borderColor: 'red' } }),
  ...at(whenScheme('dark'), { boxShadow: 'none' }),
})

const App = () => (
  <ThemeProvider theme={lightTheme} colorScheme="light">
    <Card />
    <ThemeProvider theme={darkTheme} colorScheme="dark">
      <Card />
    </ThemeProvider>
  </ThemeProvider>
)
```

The markup has one class for both cards. The rules decide which applies:

```html
<meta name="umber-root" content="umber-root-45dnwr" />
<div class="umber-card-root-c8wvsy"></div>
<div class="umber-theme-8yk78z umber-boundary umber-scheme-dark umber-scope">
  <div class="umber-card-root-c8wvsy"></div>
</div>
```

The outermost provider renders no element: its theme and its `color-scheme: light` are declared on `:root`, which carries no marker class. So the first card follows the system preference for `whenScheme('dark')`, and no `when()` of the light theme can match it. Where a condition must see the theme of the root, put the theme class on `<html>` and render the provider with `isRoot`: see [The root theme and switching](root-theme.md). The nested provider carries the class of the theme it was given (`umber-theme-8yk78z`, which `when(darkTheme, 'dark')` names), and the markers; directly under the outermost provider it has no second theme class (see [Themes](themes.md#the-provider)).

```text
@layer umber-components{.umber-card-root-c8wvsy{border:none;}}
@layer umber-components{@scope (.umber-theme-8yk78z) to (.umber-boundary){.umber-card-root-c8wvsy{border:1px solid white;}.umber-card-root-c8wvsy:hover{border-color:red;}}}
@layer umber-components{@scope (.umber-scheme-dark) to (.umber-scheme-light,.umber-scheme-dark){.umber-card-root-c8wvsy{box-shadow:none;}}}
@layer umber-components{@media (prefers-color-scheme: dark){.umber-card-root-c8wvsy:where(:not(.umber-scheme-light,.umber-scheme-dark,.umber-scheme-light *,.umber-scheme-dark *)){box-shadow:none;}}}
```

The first rule is the base style. The scoped rule beats it: it has the same specificity and a scoped rule wins over an unscoped one before source order is looked at. The guarded media rule has no specificity.

## Conditions with several themes: `when(name)`

A provider given `themes` ([The root theme and switching](root-theme.md#several-themes-themes)) puts no theme class on `<html>`: the name of the theme is the value of an attribute, `data-theme` by default. `when()` takes that name as a string, and `whenScheme()` reads it too, so a condition sees the theme of the page and of an area with its own switch:

```tsx
import { at, createStyle } from '@umber-style/react'

const light = { palette: { surface: '#ffffff' } }
const dark = { palette: { surface: '#000000' } }

const { styled, ThemeProvider, when, whenScheme } = createStyle(light, { prefix: 'umber' })

// The sun and the moon: two icons, one shown by the theme of the nearest switch.
const Sun = styled('span', { name: 'Sun' })({
  display: 'inline',
  ...at(when('dark'), { display: 'none' }),
})
const Moon = styled('span', { name: 'Moon' })({
  display: 'none',
  ...at(when('dark'), { display: 'inline' }),
})
const Shadow = styled('p', { name: 'Shadow' })({
  boxShadow: 'none',
  ...at(whenScheme('dark'), { boxShadow: 'rgb(1, 2, 3) 0px 0px 1px 0px' }),
})

const App = () => (
  <ThemeProvider themes={{ light, dark }} defaultTheme="light">
    <Sun>sun</Sun>
    <Moon>moon</Moon>
    <Shadow>text</Shadow>
  </ThemeProvider>
)
```

The sun shows while `<html>` has no attribute (the default, `light`) and while it says `light`; the moon shows when it says `dark`. Only an attribute changes, so no component renders again.

The CSS of `when('dark')` is one scoped rule, from the nearest element with the attribute `dark` down to the next element that has the attribute:

```text
@layer umber-components{@scope ([data-theme="dark"]) to ([data-theme]){.umber-moon-root-1awpm1g{display:inline;}}}
```

- **The nearest switch decides.** The scope stops at the next element with the attribute, so a nested provider with a `switchKey` (it carries its own attribute) cuts the page off: inside an area that shows `light` on a page that shows `dark`, `when('dark')` does not match, and `when('light')` does. A nested provider with no `switchKey` has no attribute, so it does not stop the scope: the elements below it still follow the nearest switch above.
- **No attribute.** While `<html>` has no attribute (no name is chosen, or with no script), the page shows its default, and the style follows it. For a default that is a name, the rules of that name also apply to the elements that have no attribute on them or above them, `.card:where(:not([data-theme],[data-theme] *))`, with no specificity. For `defaultTheme: 'system'` the light choice (`light` by default) applies under `@media not (prefers-color-scheme: dark)` and the dark choice under `@media (prefers-color-scheme: dark)`, the same as the CSS of the theme: `@media (prefers-color-scheme: dark){.card:where(:not([data-theme],[data-theme] *)){...}}`. A name that the default does not show has no such rule.
- **An element marked `system`.** Where the page's set has a named default and [follows the device](root-theme.md#following-the-device-system), choosing "system" writes `data-theme="system"`. The rules of `when(name)` for the two names that `system` picks, and of `whenScheme` for their schemes, are then also written inside their media query under the marked element: `@media (prefers-color-scheme: dark){@scope ([data-theme="system"]) to ([data-theme]){.card{...}}}`, and `@media not (prefers-color-scheme: dark){...}` for the light one.
- **The name is a string.** It is written into an attribute selector, so it is letters, digits, underscores and hyphens, as the names of `themes` are, and anything else is a `TypeError`. A name that the provider has no theme for is never shown, so its rule never applies. The attribute is the one the page's provider was given (`attribute`), once that provider has declared its set; before that, `data-theme`.
- **The specificity is the one of the other conditions**: the style inside the scope beats the base style (same specificity, and a scoped rule wins first), and the rule for no attribute has the specificity of the base style and comes after it.

`whenScheme('dark')` in a page with `themes` matches the nearest attribute whose name has the colour scheme `dark`: the names that `colorSchemes` gives that scheme, and `dark` (and the name `system` picks for the dark choice) with no `colorSchemes`. The scope is the same, with every such name as a start: `@scope ([data-theme="dark"],[data-theme="night"]) to (.umber-scheme-light,.umber-scheme-dark,[data-theme])`. The scope that starts at a scheme marker class is still there, and now also stops at an attribute, and the attribute scope stops at a marker class, so the nearest of the two decides when a page has both. With no attribute above the element:

- for `defaultTheme: 'system'` the system preference decides, as before: `@media (prefers-color-scheme: dark)`;
- for a default that is a name, the colour scheme of that name decides, and the system preference does not: a page whose default is `light` shows `whenScheme('dark')` styles never, on a dark system, until the attribute says otherwise.

That rule fixes the media rule of `whenScheme` for these pages: it used to apply whenever there was no scheme marker class above, so `data-theme="light"` on a dark system still matched `whenScheme('dark')`. Its guard now excludes an element with the attribute on it or above it. A page with no provider given `themes` has the rules shown above, as they were.

The set that the conditions read is the one of the outermost provider with `themes`. It is declared before the subtree below renders, so a style compiled below it sees it. A style is compiled when it is first used, not when it is defined: a `styled` component at its first render, and an entry of `StyleSheet.create` at its first use in a render, so a component or sheet defined at the top of a module is fine. Three cases compile before the provider has declared its set and keep the rules of before it: a `styled` component or sheet entry that first renders above, or before, the outermost provider with `themes`; a class made by `css(...)` at the top of a module, which compiles when it is called; and a `styled` component read as a selector at the top of a module (``[`${Box}:hover &`]``), which makes its class when the module loads, so it keeps it also where every element of it renders below the provider. For the `css(...)` class, make it inside a component, or put the condition in a styled component. For the selector, give the component a `target` (`styled('div', { target: 'my-box' })`): it is then read as `.my-box`, and nothing is compiled until it renders.

Keeping the old rules means that `whenScheme()` has no rule for the attribute, and that its media rule does not look at `data-theme`: on a device set to dark, a `whenScheme('dark')` style applies also on a page that shows the light theme. A `when(name)` style keeps its rule for `data-theme`, but has none for a page with no attribute, and none for an `attribute` of another name. The engine does not make the class again because a class is named by its rules, and an element may already have it. `packages/core/src/engine/createEngine.lateThemeSet.test.ts` pins these cases.

## What "nearest" means

`when(theme)` applies where the nearest theme element above is `theme`. `themeClass(theme)` adds the `umber-boundary` class to every theme element, and the rule is an `@scope` that starts at the theme's class and ends at the next boundary. So a nested theme cuts the outer one off: in a page with themes A, then B inside it, then A inside B, a `when(A)` rule applies below the first A, not below B, and again below the second A.

Pass the same `colorScheme` to `when` that you give the provider. `when(darkTheme, 'dark')` and `when(darkTheme)` are different theme classes, and only the one that the provider rendered matches.

`whenScheme('dark')` applies where the nearest theme that was given a `colorScheme` has that scheme. With no such theme above, the system preference decides: that is the `@media (prefers-color-scheme: dark)` rule, guarded so that it does not apply below a theme that has a scheme of its own. A theme with no `colorScheme`, or with `'light dark'`, is not a scheme boundary.

## Without `@scope`

Pass `hasScope: false` (to `createStyle`, `createEngine` or `createCache`) to write the plain form instead:

```text
@layer umber-components{:where(.umber-theme-l0twti) .umber-oko3jm{border:1px solid white;}}
```

It matches below any element with that theme class, nested themes included, so it is wrong for nested themes: a `when(A)` rule would also apply inside B when B is inside A. There is no detection at run time: choose the option.

## React Native

On React Native there are no classes. A condition is matched when the component renders:

- `when(theme)` applies where the nearest provider was given that theme object. The comparison is by identity: the same object, not an equal one. With no provider above, the base theme given to `createStyle(theme)` or `configure({ serverTheme })` counts.
- `whenScheme(scheme)` applies where the nearest provider with a `colorScheme` has it; with none above, the platform's colour scheme at render time. A provider given `themes` has the scheme of the name it shows (`colorSchemes`).
- `when(name)` applies where the nearest provider given `themes` shows that name: a follower shows the name of the set above it, a provider with a `switchKey` shows its own, and a provider given one `theme` does not change the name. With no provider with `themes` above, it does not match. There is no attribute: the provider's context holds the name, and a component with a `when(name)` key renders again when it changes.

The matching parts are merged over the rest of the style, in order, on each render. A component that has a condition key reads the provider context; one without does not.

```tsx
const Card = styled(View)({
  padding: 8,
  [when(dark)]: { padding: 4 },
  [whenScheme('dark')]: { opacity: 0.5 },
})
```

`colorScheme` of `when(theme, colorScheme)` is not used on React Native. The same source, with `when` and `whenScheme` at the top of a shared style, matches the nearest provider on React Native and compiles to the scoped rules on the web: see [Style sheets and the style prop](style-sheets.md).

## State keys

A third kind of condition key names what the element is doing, not the theme around it: `state('hovered')`, `state('pressed')`, `state('focused')` and `state('disabled')` ([Writing styles](writing-styles.md#interaction-states)). It is written with `at` like the keys above, and it nests in them and they in it:

```ts
const nested = {
  [when(dark)]: { ...at(state('pressed'), { opacity: 0.5 }) },
  '@media (min-width: 600px)': { ...at(state('disabled'), { opacity: 0.3 }) },
}
```

On the web a state key is not scoped: it is the selector written by hand for its state (`&:active` for `pressed`), so inside `when(dark)` the rule above is the scoped rule of `.card:active`. On React Native it is matched when the component renders, as `when()` is, against the component's state instead of the nearest provider: see [React Native](react-native.md#interaction-states). `packages/core/src/style/state.test.ts` checks that the nested form gives the same rules and class as the selectors written by hand, and `packages/react-native/src/states.test.tsx` that a state part inside a `when()` part, and a media and a scheme part inside a state part, apply on React Native.

## Limits

- A conditional style applies to the descendants of the theme element, not to the element that carries the theme class. With the class on `<html>` this is the whole page below it.
- The outermost provider given `theme` (not `themes`), without `isRoot`, declares its theme on `:root` and gives no marker: below it and outside any nested provider, `when()` of its theme does not match and `whenScheme()` follows the system preference. A provider given `themes` is read through its attribute: `when(name)` and `whenScheme()` see it.
- `when(name)` and `whenScheme()` read the attribute, so they follow the name that the nearest switch shows, not the theme that a follower provider in between gives: a follower with `themes={{ light: dark, dark: light }}` shows the other theme in colours, and its conditions still read the name of the switch above it. They also know the names and the colour schemes of the outermost provider only: a nested provider with a `switchKey` and names of its own has `when(name)` for them, and no scheme for `whenScheme()` unless the page's provider names them too.
- A class made before the outermost provider with `themes` has declared its set keeps its rules: that of a component or sheet entry first rendered above or before the provider, of `css(...)` at the top of a module, and of a component read as a selector at the top of a module (give it a `target`). Its `whenScheme()` media rule does not look at `data-theme`: see [the set that the conditions read](#conditions-with-several-themes-whenname).
- With `hasScope: false`, `when(name)` and `whenScheme()` write the descendant form, `:where([data-theme="dark"]) .card`, which matches below any element with that attribute, nested switch areas included: it is wrong for a page with an area that shows another name.
- A condition inside a `::before` selector cannot take the guard that `whenScheme` needs for the system preference, nor the guard of `when(name)` for a page with no attribute.
- Call `when(theme)` after the base theme is known (`createStyle(theme)` or `configure({ serverTheme })`). It makes the theme class like `themeClass` does, and if there is no base theme yet, the theme you pass gives the engine its shape (not a given base theme: see [Themes](themes.md#the-base-theme)).
- `@scope` needs a browser that supports it. One that does not drops those rules and keeps the rest, so the style falls back to the base style. The first versions are Chrome 118, Edge 118, Firefox 146 and Safari 26.4: see [Browser and platform support](browser-support.md).
- The "nearest theme" behaviour is checked in a test with jsdom, which evaluates `@scope`, inside a layer too: a card under A, then B, then A gets the conditional style below the first A, not below B, and again below the second A (`packages/core/src/engine/createEngine.conditions.test.ts`). `whenScheme` and the system-preference rule of a page with no `themes` are checked as rule text only. The conditions of a page with `themes` were checked in Chromium (`packages/react/src/theme/themeConditions.browser.test.tsx`): the sun and the moon above switch with the attribute, `data-theme="light"` on a dark system does not match `whenScheme('dark')`, a page whose default is `light` ignores the system, an area that shows `light` on a dark page follows the area, and a follower provider in between does not break it. The rule text is in `packages/core/src/style/serialize.conditions.test.ts`.
- Typing: with the strict style types, a computed key made by `when()` written directly in a web style object is a type error, because TypeScript types a computed key as `string`: use `at()`, as above. The style inside `at()` is checked like any style. See [Typed styles](typed-styles.md).
- On React Native the types accept the condition keys and do not check what is inside them.
- A state key is not a scoped rule on the web: it is a selector, decided by the browser on the element itself. What a state means on React Native, and what was not observed there, is in [React Native](react-native.md#limits).
