# The root theme and switching

After this page you can give the whole page several themes and switch between them with no render of a styled component, store the choice and apply it before the first paint, give an area its own colours or its own switch, render the chosen theme on a server, add a theme while the page runs, and render a static page with its CSS.

There are three ways to put the theme of the page on the document. The first gives the provider several named themes and keys them to an attribute on `<html>`: it needs no render to switch, and it is where this page starts. The second needs nothing from you: the outermost provider declares one theme on `:root`. The third, the lower level, is yours to drive: a theme class on `<html>`, with `isRoot` on the provider. All work in every binding, and on one page they meet in a stated way: a class on `<html>` wins over `:root`.

## The four cases

One provider with `themes` and four ways to nest under it cover what a page asks of several themes. The code below is the page of the fixtures (`fixtures/shared/src/themesPage.tsx`, rendered at `/themes` by the Vike and App Router fixtures and run by `e2e/helpers/themes.ts` in Chromium), with its styles left out. The head of the document holds `<ThemeScript>` ([below](#applying-the-stored-choice-themescript)), which puts the stored choice on `<html>` before the first paint (with none, the page follows the system here, so it puts nothing).

**1. One switch for the page.** The outermost provider has the themes and the name to show while nothing is chosen. `useSwitchTheme()` switches it from anywhere:

```tsx
;<ThemeProvider
  themes={{ light: lightTheme, dark: darkTheme, contrast: contrastTheme }}
  defaultTheme="system"
  colorSchemes={{ contrast: 'dark' }}
>
  <Page />
</ThemeProvider>

function PageSwitch() {
  const [name, setTheme] = useSwitchTheme<typeof pageThemes>()
  // ...a button for each name calls setTheme(name)
}
```

**2. A modal in the opposite colours.** A nested provider that swaps the names, with no `defaultTheme`. It follows the page, so it is the dark theme while the page is light. Its `colorSchemes` follow what it shows, not the names, so its form controls and scrollbars match:

```tsx
<ThemeProvider
  themes={{ light: darkTheme, dark: lightTheme, contrast: lightTheme }}
  colorSchemes={{ light: 'dark', dark: 'light', contrast: 'light' }}
>
  <Modal />
</ThemeProvider>
```

**3. A section with its own colours for each theme.** A nested provider with its own `themes` and no `defaultTheme`, again following the page:

```tsx
<ThemeProvider themes={sectionThemes}>
  <Section />
</ThemeProvider>
```

**4. An area with its own switch.** A nested provider with a `switchKey` and a `defaultTheme` of its own. Only this one has a switch; what is inside it that follows a switch follows this one, not the page. `useSwitchTheme('panel')` switches it from inside the panel and from outside it:

```tsx
;<ThemeProvider themes={panelThemes} defaultTheme="dark" switchKey="panel">
  <Panel />
  <ThemeProvider themes={sectionThemes}>{/* follows the panel, not the page */}</ThemeProvider>
</ThemeProvider>

const [panelName, setPanelTheme] = useSwitchTheme<typeof panelThemes>('panel')
```

The page switch has a `system` button too: under its `'system'` default it forgets the choice, and the page follows the system again ([below](#following-the-device-system)). The e2e spec switches the page through its three names, and back to `system`, and checks the computed colour and `color-scheme` of each box: the page, the modal (the opposite of the page), the section (its own surface for each name) and the panel and the section inside it (unchanged by the page). It switches the panel from outside and from inside and checks that the page stays. A reload keeps both choices, and a page whose scripts of the bundle are refused (only the inline scripts run) already shows the stored choices, so that is not the work of the hydration.

## Several themes: `themes`

Give the provider `themes` instead of `theme`: one theme for each name, and the name to show while nothing else is chosen.

```tsx
<ThemeProvider themes={{ light, dark, contrast }} defaultTheme="light">
  <Page />
</ThemeProvider>
```

The names are letters, digits, underscores and hyphens, and none is `system`. `defaultTheme` is one of them, shown until one is chosen, or `'system'`, which follows the system's colour scheme. The outermost provider may leave it out: it is then `'system'` when the provider [follows the device](#following-the-device-system) (it was given `system`), else the first name of `themes`. A provider with a `switchKey` must give it, and a nested provider that follows the page may leave it out (below). Every theme is merged over the theme above, as `theme` is, and a function theme receives the theme above. The other props are all optional:

| Prop           | What it does                                                                                                                                                               |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `colorSchemes` | The `color-scheme` of each name. `light` and `dark` (and the names `system` picks) have their own by default; any other name has none, and its rule has no `color-scheme`. |
| `system`       | Turns on [following the device](#following-the-device-system): `true` for the themes `light` and `dark`, or `{ light, dark }` names; both must be in `themes`.             |
| `attribute`    | The attribute that holds the name, `data-` and lowercase letters, digits and hyphens. Default `data-theme`.                                                                |
| `storageKey`   | The `localStorage` key of the stored choice, which `themeScript` reads. Default `umber-theme`; `umber-theme:<switchKey>` for a nested provider with a `switchKey`.         |
| `choices`      | The theme choices of a request, for a server that renders them: see [theme cookies](#the-chosen-theme-from-a-server-theme-cookies).                                        |
| `theme`        | The name to show: it controls the provider, which then ignores its switch (below). One of the names.                                                                       |
| `switchKey`    | For a nested provider: a key, unique in the app, that gives the provider a switch of its own (below).                                                                      |

A nested provider with no `switchKey` follows the nearest switch, so it has no default of its own to give: with no `defaultTheme` it takes that switch's default, which is the page's (the outermost provider's) or, inside an area with a `switchKey`, that area's, `'system'` included. Its CSS for a page with no attribute is then the same as if it had been given that default. A follower given no `system` also takes that of the switch above, when its own `themes` have both names. The inherited name must be one of its own `themes` too (or `'system'` with both names `system` picks): a follower that holds only some names of the page gives its own `defaultTheme`, which is taken as given and need not be the switch's. A provider with a `switchKey` has to give `defaultTheme`, and a follower with no provider with `themes` above to take it from (below a provider given one `theme`) too: leaving it out there is a `TypeError`.

`isRoot` and `colorScheme` cannot go with `themes`, and `theme` can only be the name to show, not a theme object: that is a `TypeError` in every build, with a message that says what to use (`colorSchemes` for `colorScheme`, `themes` for a theme object). So is a `defaultTheme` or `theme` that is not a name of `themes`, a name that does not fit, `system` as a name, `system` or `'system'` when `themes` lacks a name it picks, a `switchKey` that is empty, a `switchKey` on the outermost provider, and a missing `defaultTheme` where it is neither implied nor inherited. A provider given `theme` (an object) alone is as it was: the same ids, the same rules and elements.

The four cases above are one outermost provider and, below it, a provider that swaps the names (2), one with its own colours (3) and one with a `switchKey` (4). Cases 1 to 3 need one switch; case 4 adds a second.

### The outermost provider

The outermost provider with `themes` renders no element. It declares the whole set as one rule in the `theme` layer, and one style element on a server render, whatever the number of names:

```text
@layer umber-theme{
  :where(:root),:root[data-theme="light"],:host([data-theme="light"]){--umber-palette-text:#1a1a1a;color-scheme:light;}
  :root[data-theme="dark"],:host([data-theme="dark"]){--umber-palette-text:#f2f2f2;color-scheme:dark;}
  :root[data-theme="contrast"],:host([data-theme="contrast"]){--umber-palette-text:#000000;}
}
```

- The block of the default theme is also on `:where(:root)`, whose specificity is 0: what a page shows with no attribute, and with no script. Each theme's variables are written once.
- Each name has a block for the document root and for a shadow host (`:host`), so a custom element in a shadow root takes the page's theme: custom properties inherit through the host.
- Every block declares the whole merged theme of its name, pruned to the variables that rules use, and grows as rules come in, like the `:root` rule below. Its variables are those of the page: the extraction of a page ([Server rendering](server-rendering.md)) holds the set with no option, pruned to the page.
- `<html>` always holds a name: the stored choice, else the default. `themeScript` writes it before the first paint ([Applying the stored choice](#applying-the-stored-choice-themescript) takes the same names, so the page passes the set to both), and the provider writes it once it has mounted. The one exception is a page that follows the device under a `'system'` default, below. A provider with a switch of its own writes it on its own element. A switch changes that one attribute: nothing renders again, and no styled component reads anything.
- There is no `prefers-color-scheme` rule unless the provider follows the device.

### Following the device: `system`

Following the system's colour scheme is off unless the provider asks for it, with the `system` prop (`system` for the themes `light` and `dark`, or `system={{ light: 'day', dark: 'night' }}`) or `defaultTheme="system"`. Off, `'system'` is no choice: it is not in `useSelectTheme`'s `themes`, and `setTheme('system')` is an unknown name (a warning in development, ignored). On, `useSelectTheme` lists `'system'` last and `setTheme('system')` chooses it; the name is then `'system'`, `useTheme()` shows the system's theme, and the browser picks between the two themes by CSS, live, with no script resolving a name.

The CSS of a set with `light` and `dark`, for each set-up (in the `umber-theme` layer):

**Off, default `light`** (`<ThemeProvider themes={{ light, dark }}>`):

```text
:where(:root),:root[data-theme="light"],:host([data-theme="light"]){--umber-palette-text:#1a1a1a;color-scheme:light;}
:root[data-theme="dark"],:host([data-theme="dark"]){--umber-palette-text:#f2f2f2;color-scheme:dark;}
```

**Off, default `dark`** (`defaultTheme="dark"`):

```text
:where(:root),:root[data-theme="dark"],:host([data-theme="dark"]){--umber-palette-text:#f2f2f2;color-scheme:dark;}
:root[data-theme="light"],:host([data-theme="light"]){--umber-palette-text:#1a1a1a;color-scheme:light;}
```

**Off, other names** (`themes={{ pink, blue }}`): the first name is the default.

```text
:where(:root),:root[data-theme="pink"],:host([data-theme="pink"]){--umber-palette-text:#aa0055;}
:root[data-theme="blue"],:host([data-theme="blue"]){--umber-palette-text:#0033aa;}
```

**On, `'system'` default** (`system`, or `defaultTheme="system"`): the light block is the one of `:where(:root)`, and a media rule shows the dark theme while there is no attribute.

```text
:where(:root),:root[data-theme="light"],:host([data-theme="light"]){--umber-palette-text:#1a1a1a;color-scheme:light;}
:root[data-theme="dark"],:host([data-theme="dark"]){--umber-palette-text:#f2f2f2;color-scheme:dark;}
@media (prefers-color-scheme: dark){:where(:root:not([data-theme])){--umber-palette-text:#f2f2f2;color-scheme:dark;}}
```

**On, named default** (`system defaultTheme="dark"`): `'system'` is a choice like a name, written on the element as `data-theme="system"`, and two media rules on it let the browser pick.

```text
:where(:root),:root[data-theme="dark"],:host([data-theme="dark"]){--umber-palette-text:#f2f2f2;color-scheme:dark;}
:root[data-theme="light"],:host([data-theme="light"]){--umber-palette-text:#1a1a1a;color-scheme:light;}
@media (prefers-color-scheme: dark){:root[data-theme="system"],:host([data-theme="system"]){--umber-palette-text:#f2f2f2;color-scheme:dark;}}
@media not (prefers-color-scheme: dark){:root[data-theme="system"],:host([data-theme="system"]){--umber-palette-text:#1a1a1a;color-scheme:light;}}
```

The engine writes these texts (`packages/core/src/engine/createEngine.themeSet.test.ts`). A theme is repeated only in the copies inside the media queries.

| Set-up                 | Attribute while nothing is chosen | After `setTheme('system')`                                                                         |
| ---------------------- | --------------------------------- | -------------------------------------------------------------------------------------------------- |
| off                    | the default name                  | ignored: `'system'` is no choice                                                                   |
| on, `'system'` default | none: CSS follows the system      | the same: the stored name is removed from `localStorage` and the attribute from the element        |
| on, named default      | the default name                  | `'system'` is stored and the attribute is `system`; `themeScript` writes it before the first paint |

`useTheme()` reads the theme of the name that the switch shows: the default while no name is known, then the chosen one. While the switch follows the system (its name is `'system'`) it is the theme of the system's scheme, read with `matchMedia` once the provider has mounted and again when it changes; in a server render and the render of a hydration it is the light choice, unless the server was [given a name](#the-chosen-theme-from-a-server-theme-cookies). On React Native, where there is no attribute, the outermost provider renders the theme of the chosen name, else its `defaultTheme` and, for `'system'`, the one that the platform's colour scheme picks, and renders again when that scheme changes.

A provider below another gets the set that the one above gave, in a context that the binding keeps for what nests below it: its names, default, attribute, storage key, system choice, colour schemes, and the whole theme of each name. A nested provider starts each of its names from the theme that name has above. The context is not part of the API.

### Switching: `useSwitchTheme` and `useSelectTheme`

`useSwitchTheme(switchKey?)` returns `[name, setTheme]` in React, React Native and Vue (in Vue the name is a ref, and the composable is called in `setup`). With no key it is the switch of the page: the outermost provider with `themes`. With a key it is the switch of the nested provider given that `switchKey`. `useSelectTheme(switchKey?)` returns `[current, setTheme, themes]`: the same name and setter, and the names to choose from, for a [picker](#a-theme-picker).

```tsx
const themes = { light, dark }
const [name, setTheme] = useSwitchTheme<typeof themes>() // the page; setTheme takes 'light' | 'dark'
const [panelName, setPanelTheme] = useSwitchTheme('panel') // the provider with switchKey="panel"; setPanelTheme takes any string
```

- `switchKey` is an id that finds the provider. It has nothing to do with the theme names, and two panels with the same names have two keys.
- The generic is for the types only. `useSwitchTheme<typeof themes>(key)` limits `setTheme` to the names of `themes` and `'system'` (the type cannot tell whether the provider follows the device), and types `name` as one of those or `undefined` (`useSelectTheme` the same, and `themes` as a list of them); without it `setTheme` takes any string, and the provider checks the name at run time: an unknown name (or a key that no provider holds) is a warning in development and is ignored.
- `setTheme(name)` stores the choice (`localStorage`, key `umber-theme` for the page and `umber-theme:<switchKey>` for a panel, or the provider's `storageKey`; a blocked storage keeps it in memory) and writes the attribute: `<html>` for the page, the provider's element for a panel. Nothing renders again but what reads the name and `useTheme()` under that provider. A styled component reads variables, not the name, so none of them renders again (`packages/react/src/theme/themeSwitch.browser.test.tsx`, with a counter). On React Native there is no attribute, so a component reads the theme through context and renders again.
- With `theme={name}` on the provider the switch is yours: the provider shows that name, writes it, and ignores the store. `useSwitchTheme` gives that name too (after mount; on a server and in the render of a hydration it is `undefined`, unless the provider was given [`choices`](#the-chosen-theme-from-a-server-theme-cookies)), and follows the prop when it changes. `setTheme` there stores the choice (`localStorage`, and what the hook shows once the provider is no longer controlled) but the shown name stays the prop's: the app decides.
- A nested provider without a `switchKey` has no switch: it follows the nearest element above that has the attribute, the panel's if it is inside one.
- A nested provider with a `switchKey` has the attribute on its element (the chosen name, else its default; none while it follows the system under a `'system'` default, and `system` when that was chosen under a named one) and, as its first child, a tiny inline script that reads its stored choice and sets the attribute before the first paint of that element. The script is in the HTML a server sends, and stays through its hydration; a provider that the browser renders first (a page with no server render, a navigation or a part shown later) renders none, as a script would not run there, and takes the stored choice when it mounts. Both scripts, this one and `ThemeScript`, take the nonce of the page (the cache's, or the request's under `setNonceSource`). Its class has a rule for each name under `[data-theme="<name>"]`, written as below.

### A theme picker

`useSelectTheme` gives all that a picker needs, for two themes and `system` or for any number. This is `packages/react/src/theme/themePicker.docs.test.tsx`:

```tsx
const themes = { light, dark }

// <ThemeProvider themes={themes} system>: the default is then 'system'
function ThemePicker() {
  const [current, setTheme, names] = useSelectTheme<typeof themes>()
  return names.map((name) => (
    <button key={name} type="button" aria-pressed={current === name} onClick={() => setTheme(name)}>
      {name}
    </button>
  ))
}
```

With `light`, `dark` and `system` the buttons are `light`, `dark` and `system`, and `system` is pressed until another is chosen. With more themes (`{ light, dark, pink }`) there is a button for each, then `system`. Without `system` there is no `system` button, and the first theme is the default (`{ pink, blue }`: `pink`). In Vue the composable is called in `setup` and `current` and `themes` are refs (`current.value`, `themes.value`).

The list is empty, and `current` is `undefined`, in a server render and in the render of a hydration (in Vue, until the component is mounted): keep the space of the picker, or it arrives and moves what is below it. A server that was [given the choices](#the-chosen-theme-from-a-server-theme-cookies) fills `current`; the list is still empty.

### What is right at the first paint, and what is corrected after

The server cannot read `localStorage` ([theme cookies](#the-chosen-theme-from-a-server-theme-cookies) tell it the choice; what follows is without them). A script that sets the attribute runs before React does. So at the first paint the page is the stored choice (or, with none, the default, or the system's scheme under a `'system'` default) in everything that CSS decides, and a moment later (the hydration, which reads the stored choice) it is that in everything that JavaScript decides:

| Right at the first paint (CSS)                                                           | Corrected right after hydration (JavaScript)                                                   |
| ---------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| every theme token that is a CSS variable, in the page and in nested followers and panels | what `useTheme()` reads, and what a component renders from it                                  |
| `color-scheme`                                                                           | markup chosen in JavaScript (a logo for the dark theme)                                        |
| a CSS condition on the attribute                                                         | a part of the theme that is `asIs` and differs between names (no variable carries it)          |
| nested followers, through `@scope`                                                       | `name` of `useSwitchTheme`, which is `undefined` in the server render and the hydration render |

The name is `undefined` in the server render and in the render of a hydration, so the markup is the one the server sent. After it the store reads the stored choice, else, for a switch with a named default, the attribute of the element (one that holds the default is not a choice), and every `useSwitchTheme(key)` gets it. Where nothing is chosen it is `'system'` under a `'system'` default, and the default's name under a named one, on a page rendered only on the client too. Two providers that hold one switch (two roots of one page) each show their own default, and the hooks report that of the one that mounted last.

**Keep the space of what is filled in after hydration.** Anything that a page fills in after it has hydrated (a readout of a computed colour, the name of the current theme, a logo that JavaScript chooses) must keep its space from the first paint, or the text arrives and moves what is below it. The fixture page has a readout under each box that is written in an effect: its element has a line height and a `minHeight` of one line, so the empty readout of the server render already takes the room of the filled one. The e2e spec of the page reads the layout shifts of a reload (a `PerformanceObserver` on `layout-shift`, buffered) and expects a sum of 0.

**Why a swapped follower needs `colorSchemes`.** A nested provider declares a `color-scheme` only when it is given `colorSchemes`; without it the area keeps the one of the page. A modal that shows the dark theme on a light page and gives none would have dark colours and the controls and scrollbars of a light page. Give it the scheme of what it shows, for each name: `{ light: 'dark', dark: 'light' }`.

A theme part that is `asIs` (`breakpoints` and `components` by default, or marked) has no variable, so a switch of the attribute cannot change it in the CSS. When two themes of one provider differ in such a part, development and tests warn once (anything but production). Put what differs in tokens (variables), or in a CSS condition on the attribute, and keep `asIs` for what is the same in every theme.

### A nested provider that follows the page

A nested provider given `themes` and no `switchKey` has a wrapper with no attribute. Its class holds what it changes, for each name, and the attribute above decides which applies:

```text
.umber-theme-x:not([data-theme]){--umber-palette-text:#ff0000;}
@scope ([data-theme="dark"]) to ([data-theme]){.umber-theme-x:not([data-theme]){--umber-palette-text:#ff8888;}}
```

- The first rule is the provider's default theme: its `defaultTheme`, or the default of the switch above when it was given none. The others are one for each other name, inside `@scope` from the nearest element with that attribute down to the next element that has one, so a provider inside a fixed one follows that one, not the page.
- A follower of a switch that follows the device does too. For a `'system'` default (given or taken from above) the dark theme is in `@media (prefers-color-scheme: dark)` inside a scope of the root with no attribute, or of an element marked `system`. For a named default it has a dark and a light rule inside a scope of the marked element:

```text
@media (prefers-color-scheme: dark){@scope ([data-theme="system"]) to ([data-theme]){.umber-theme-x:not([data-theme]){--umber-palette-text:#ff8888;}}}
@media not (prefers-color-scheme: dark){@scope ([data-theme="system"]) to ([data-theme]){.umber-theme-x:not([data-theme]){--umber-palette-text:#ff0000;}}}
```

- A name that the provider has no theme for shows its default theme. A colour scheme is declared only when `colorSchemes` is given: the page declares its own.
- The class sits in the `theme` layer and is pruned like a theme class. Its function themes receive the theme of the provider above for the default name. The merged class for portal content (see [Themes](themes.md)) is the provider's own: the themes of nested providers above it are not merged into it.

### A nested provider with a switch of its own: `switchKey`

A nested provider given a `switchKey` renders its element with the attribute of its default name, and writes one rule for each name under its class. It follows the device with its own `system` or `defaultTheme="system"`, not with the page's:

```text
.umber-theme-x[data-theme="light"]{--umber-palette-text:#1a1a1a;color-scheme:light;}
.umber-theme-x[data-theme="dark"]{--umber-palette-text:#ff8888;color-scheme:dark;}
```

- Each rule has the whole merged theme of its name: what the provider changes, and what it inherits from the outer provider for that name, so the panel never mixes with the page, whatever the page shows.
- Only the variables that matter are written: one that is the same in every name and in every state that the provider above can show is left to the page, which gives that value anyway. A variable that the panel sets to one value in every name is still written when the page's value differs between its states.
- The colour scheme of each name is always declared. For a `'system'` default the element has no attribute until a name is chosen: the light block is also on `.class:not([data-theme])`, and the dark theme sits in `@media (prefers-color-scheme: dark)` on that selector. For a named default that follows the device, two media rules are on `.class[data-theme="system"]`. Off, there is no media rule.
- Providers below it that follow the page follow the panel, since their `@scope` stops at the attribute of the panel. A `ThemeScope` repeats the attribute that is shown now.
- The element has `suppressHydrationWarning` in React and `data-allow-mismatch="attribute"` in Vue, for the attribute only: the script may set another name than the server rendered, before hydration.

These were checked in a real browser (`packages/react/src/theme/themeSet.browser.test.tsx`, `themeSwitch.browser.test.tsx` and `themeSystem.browser.test.tsx`, where `setTheme('system')` returns the page and a panel to the emulated scheme, a choice wins whatever the device, and a set that does not follow it keeps its attribute): the attribute switches every element and `color-scheme` with no styled component rendering again, `'system'` follows an emulated scheme until the attribute is set, a theme class on an inner element still wins, a shadow root takes the page's theme, a follower switches with the page, one inside a panel follows the panel, the page and a panel switch apart, and the script of a panel has set its stored name before React hydrates it, with no warning.

A style can be written for one theme or one colour scheme of the set, at the root and inside an area with its own switch: `when('dark')` and `whenScheme('dark')` read the attribute ([Theme conditions](theme-conditions.md#conditions-with-several-themes-whenname)). The sun and the moon of that page, `data-theme="light"` on a dark system, and an area that shows another theme than the page were checked in Chromium (`packages/react/src/theme/themeConditions.browser.test.tsx`).

The same page in a classic server render and in the server components build is in `packages/react/src/theme/themeSet.ssr.test.tsx` and `themeSet.scope.test.tsx`.

## The default: the theme on `:root`

The outermost `ThemeProvider` (one with no provider above it) renders no element and puts no class on `<html>`. It declares the variables of its theme on the document root, in one rule in the `theme` layer:

```text
@layer umber-theme{:where(:root){--umber-palette-text:#1a1a1a;--umber-palette-surface:#ffffff;--umber-space-3:16px;color-scheme:light;}}
```

- Everything sees the variables: the elements of the app, plain elements, portal content, and the rules for `html` and `body` that `Global` writes.
- `colorScheme` sets `color-scheme` in that rule.
- With pruning (the default) the rule declares only the variables that rules use, and grows as rules come in, like a theme class.
- A change of the provider's theme rewrites that one rule. No styled component renders again; what reads `useTheme()` does. So switching light and dark is a change of the `theme` you give the provider, for example from state.
- The selector is `:where(:root)`, whose specificity is 0: a theme class on `<html>` wins over it, whatever the order of the rules.

In the browser the rule is written in an insertion effect (React) or in `setup` and when the theme changes (Vue). On a server it is written during the render: a classic server render gets it from `extractPageStyles` (a Vue render with the `context` of `renderToString(app, context)`), and the providers of the React builds send it as a `<style href precedence>` element, keyed `umber-root-<hash>`. See [Server rendering](server-rendering.md).

In the server components build the root theme can change from the server: a cookie and `router.refresh()`, after which the root layout renders `<ThemeProvider theme={dark}>`. React keeps a style element for the life of the document, so the element of the earlier root theme is still there. Once the new one is committed, the provider leaves one root rule of its prefix live: the one of its own theme, written again into its element when an earlier change deleted it there, and none in the other elements that React keeps for that prefix. This works with no client-side engine at all; the elements of the browser's cache and of a registry are not touched.

An engine has one root theme. Two outermost providers that share an engine (two React roots on one page, or two providers side by side with nothing above them) share the rule: the theme of the one that was written last is there, for both. See [Themes](themes.md). A prerender is not that: it renders many pages one after the other on one engine, and the root that a page's outermost provider declared is part of that page and of no other, so pages whose outermost providers differ (one given `themes`, one with `isRoot`, one with a theme, one with none) each get their own root rules; see [Server rendering](server-rendering.md).

The default gives no marker class at the root. `when(theme)` and `whenScheme()` work with classes (see [Theme conditions](theme-conditions.md)), and `:root` has none, so below the outermost provider and outside any nested one, `when(rootTheme)` does not match and `whenScheme()` follows the system preference, whatever `colorScheme` the provider has. A page that needs either at the root uses the class on `<html>`, below, or a provider given `themes` ([Several themes](#several-themes-themes)), whose conditions read the attribute.

## The class on `<html>`: `isRoot`

This is the lower level: the class and the script are yours, and nothing here is keyed by an attribute. With `isRoot` the provider renders no element, no class and no rule. It does two things: it gives the engine the shape of its theme (when the engine has none yet, and not as a given base theme: see [Themes](themes.md#the-base-theme); a provider of the server components build never does) and it feeds the context for `useTheme` and function styles of client components (in the server components build, through its browser part). You put the class on an ancestor you control, usually `<html>`, and the call that gives you the class, `themeClass`, makes the rule: see below.

```tsx
const App = () => (
  <ThemeProvider theme={lightTheme} colorScheme="light" isRoot>
    <Page />
  </ThemeProvider>
)
```

Use it when the page switches its theme by a class on `<html>` (a script that applies a stored choice before the first paint, below), or when conditions must see the theme of the root: the class carries the boundary and scheme markers. `isRoot` is a prop of the provider in every binding. React Native accepts it and ignores it, because React Native has no classes. Providers below it are nested providers, as below any other. A nested provider declares only what it and the nested providers above it change: for every other token it follows the class on `<html>`, so switching that class reaches inside it too, a provider in portal content included (`packages/react/src/theme/themeProvider.browser.test.tsx`).

A root provider makes no theme class, so its `colorScheme` makes no rule and changes nothing in the markup: the class that matters is the one you got from `themeClass(theme, colorScheme)` and put on `<html>`. Call `themeClass` for the root theme, at start-up, as for every theme you switch to. An app that never calls it has no rule for its root theme at all, and a root provider does not make one for it.

## The class string of a theme

`themeClass(theme, colorScheme)` returns the class string for a theme: the theme class, `umber-boundary`, and `umber-scheme-light` or `umber-scheme-dark` for those two schemes:

```ts
themeClass(lightTheme, 'light') // 'umber-theme-s44g65 umber-boundary umber-scheme-light'
themeClass(darkTheme, 'dark') //   'umber-theme-tk7v2e umber-boundary umber-scheme-dark'
```

Calling it makes the rule of the theme class, so call it for each theme you will switch between, once, at start-up. The class name is a hash of the theme's declarations, so the server and the browser produce the same names for the same themes.

A theme class on `<html>` replaces the one that was there: only one of them applies at a time. A token that the dark theme does not give is not declared under the dark class, so a style that uses it has no value. Give the theme you switch to every token the page uses. A class declares only the variables that some rule uses: see [Tokens](tokens.md).

## A static page, with the choice applied before the first paint

This renders a whole page to a string with no React on the client. The page holds the CSS, `<html>` has the default class, and a script in the head applies the stored choice before the first paint:

```tsx
import { renderToStaticMarkup } from 'react-dom/server'
import { extractPageStyles } from '@umber-style/core'
import { createStyle } from '@umber-style/react'

const lightTheme = {
  palette: { primary: '#1b5fd1', text: '#1a1a1a', surface: '#ffffff' },
  space: [0, 4, 8, 16],
}
const darkTheme = {
  ...lightTheme,
  palette: { primary: '#8ab4ff', text: '#f2f2f2', surface: '#101114' },
}

const { styled, ThemeProvider, themeClass, cache } = createStyle(lightTheme, {
  prefix: 'umber',
})

const light = themeClass(lightTheme, 'light')
const dark = themeClass(darkTheme, 'dark')

const Page = styled('main', { name: 'Page' })(({ theme }) => ({
  backgroundColor: theme.palette.surface,
  color: theme.palette.text,
  padding: theme.space[3],
}))

const body = renderToStaticMarkup(
  <ThemeProvider theme={lightTheme} colorScheme="light" isRoot>
    <Page>Hello</Page>
  </ThemeProvider>
)

// The themes that no element of the body has (the one on <html>, the one it can switch to) go in `themes`.
const { tag } = extractPageStyles(cache, body, { themes: [light, dark] })

const choose = `document.documentElement.className = localStorage.getItem('theme') === 'dark' ? ${JSON.stringify(dark)} : ${JSON.stringify(light)}`

const html = [
  '<!doctype html>',
  `<html class="${light}">`,
  `<head>${tag}<script>${choose}</script></head>`,
  `<body>${body}</body>`,
  '</html>',
].join('')
```

`extractPageStyles` is called after the render and reads the finished markup, so it holds the rules of this page and of the themes you name, and nothing else. The output is one document (the markup shown with line breaks, the CSS as the engine writes it):

```text
<!doctype html>
<html class="umber-theme-s44g65 umber-boundary umber-scheme-light">
  <head>
    <style data-style="umber" data-options="p=umber;x=;l=1;y=1;r=1;b=1;s=1;f=1;t=">@layer umber-theme,umber-global,umber-components,umber-overrides;@layer umber-theme{.umber-theme-s44g65{--umber-palette-surface:#ffffff;--umber-palette-text:#1a1a1a;--umber-space-3:16px;color-scheme:light;}}@layer umber-theme{.umber-theme-tk7v2e{--umber-palette-surface:#101114;--umber-palette-text:#f2f2f2;--umber-space-3:16px;color-scheme:dark;}}@layer umber-components{.umber-page-root-1h3tp5s{background-color:var(--umber-palette-surface);color:var(--umber-palette-text);padding:var(--umber-space-3);}}</style>
    <script>
      document.documentElement.className =
        localStorage.getItem('theme') === 'dark'
          ? 'umber-theme-tk7v2e umber-boundary umber-scheme-dark'
          : 'umber-theme-s44g65 umber-boundary umber-scheme-light'
    </script>
  </head>
  <body>
    <main class="umber-page-root-1h3tp5s">Hello</main>
  </body>
</html>
```

The `data-options` attribute is the stamp of the options of the cache. A browser cache created later on the same page compares it with its own: see [Server rendering](server-rendering.md).

The head script runs while the document is still being parsed, before the body is painted, so the page has the stored theme from its first frame.

### The same page with the default provider

A page can also render the default provider (no `isRoot`): its theme is on `:root`, and the themes it offers are classes for `<html>`, as above. A class on `<html>` wins over `:root`, so the script needs to set a class only for a theme other than the default:

```tsx
const { styled, ThemeProvider, themeClass, cache } = createStyle(lightTheme, {
  prefix: 'umber',
  hasServerStyleElements: false,
})

const dark = themeClass(darkTheme, 'dark')

const body = renderToStaticMarkup(
  <ThemeProvider theme={lightTheme} colorScheme="light">
    <Page>Hello</Page>
  </ThemeProvider>
)

const { tag } = extractPageStyles(cache, body, { themes: [dark] })

const choose = `if (localStorage.getItem('theme') === 'dark') document.documentElement.className = ${JSON.stringify(dark)}`
```

The CSS of the page, one rule on a line:

```text
@layer umber-theme,umber-global,umber-components,umber-overrides;
@layer umber-theme{:where(:root){--umber-palette-text:#1a1a1a;--umber-palette-surface:#ffffff;--umber-space-3:16px;color-scheme:light;}}
@layer umber-theme{.umber-theme-tk7v2e{--umber-palette-text:#f2f2f2;--umber-palette-surface:#101114;--umber-space-3:16px;color-scheme:dark;}}
@layer umber-components{.umber-page-root-1h3tp5s{background-color:var(--umber-palette-surface);color:var(--umber-palette-text);padding:var(--umber-space-3);}}
```

The body is `<meta name="umber-root" content="umber-root-s44g65"><main class="umber-page-root-1h3tp5s">Hello</main>`: the marker that names the root (see [Server rendering](server-rendering.md)), and the page with no wrapper. That the dark class on `<html>` wins over `:root` was checked in Chromium (`packages/react/src/theme/themeProvider.browser.test.tsx`); the CSS above is asserted in `packages/react/src/theme/providers.docs.ssr.test.tsx`. Under the default light theme, `whenScheme('dark')` at the root follows the system preference (see above); under the dark class it has the scheme marker. The script is an inline script: a strict content security policy needs a nonce or a hash for it. See [No inline styles](no-inline-styles.md).

## Switching at run time

With the default provider, a switch is a new `theme` for it: the `:root` rule is rewritten, and no styled component renders again, as above.

With the class on `<html>`, a switch is a class change. No component re-renders and no style is recomputed:

```ts
function setThemeName(name: 'light' | 'dark') {
  document.documentElement.className = name === 'dark' ? dark : light
  localStorage.setItem('theme', name)
}
```

In a document loaded with the page above, the computed value of `--umber-palette-surface` under the `light` class is `#ffffff` and under the `dark` class `#101114`. That was checked in jsdom with the real rules.

To follow the system setting when nothing is stored, read `matchMedia('(prefers-color-scheme: dark)').matches` in the same script. That is plain browser API and is not part of the engine.

## Adding a theme at run time

A theme class is made when you ask for it, so a new theme needs no build and no render:

```ts
const brand = { palette: { surface: '#fff4d6' } }
const section = document.createElement('section')
section.className = themeClass(brand)
```

`themeClass(brand)` inserts the rule of the theme (`.umber-theme-1lpp26f{--umber-palette-surface:#fff4d6;}`) into the style element and returns `umber-theme-1lpp26f umber-boundary`. Everything below `section` that uses `--umber-palette-surface` now has the new value, and the rest comes from the theme above.

The same works for any element, in any binding, since the class is plain: `getEngine().themeClass(...)` on the default style, or `themeClass` from `createStyle`.

## Registering the themes the page offers

A theme that you switch to with a class on `<html>` is known to the engine of the browser only if the code of the browser asked for its class. Nothing renders a provider for it, so without that the engine would not know the theme exists, and a token that is first used after a navigation (a page with a component that no earlier page showed) would have no value under it.

The call is `themeClass(theme, colorScheme)`, the same one the build makes. Put it in the module that both the server and the browser import, or in the client entry, for every theme the page offers:

```ts
// style.ts, imported by the server and by the client entry
export const lightClass = themeClass(lightTheme, 'light')
export const darkClass = themeClass(darkTheme, 'dark')
```

A registered theme class is completed as rules arrive: when a rule first uses a variable, the variable is appended to every registered class that declares it, whether the rule came from a component that rendered in the browser or from a style element that the server or the framework added to the page (the engine reads those too). End-to-end scenario H runs this in every fixture: land on a page, switch to dark, navigate in the browser to a page with a component that uses a token that no earlier page used, and check with `findMissingStyles` and the computed colour that it has its value.

## Applying the stored choice: `themeScript`

`themeScript(options)` of `@umber-style/core` returns the text of an inline script, with no `<script>` tag, that puts the name of the theme on `<html>` as an attribute before the first paint:

```ts
const text = themeScript({ names: ['light', 'dark'], defaultTheme: 'light' })
```

| Option         | Default       | What it is                                                                                                                                                         |
| -------------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `names`        | required      | Every theme name the page can show. Letters, digits, underscores and hyphens only. A stored value is accepted only when it is one of them. `system` is not a name. |
| `defaultTheme` | see the text  | The provider's: one of `names`, or `'system'`. Left out it is `'system'` with `system`, else the first name.                                                       |
| `attribute`    | `data-theme`  | The attribute of `<html>`. It must be `data-` and lowercase letters, digits and hyphens.                                                                           |
| `storageKey`   | `umber-theme` | The `localStorage` key that holds the stored choice.                                                                                                               |
| `system`       | off           | Turns on following the device: `true` for `light` and `dark`, or the two names. Both must be in `names`.                                                           |
| `choices`      | none          | What a server rendered with ([theme cookies](#the-chosen-theme-from-a-server-theme-cookies)). The script then also corrects a stale attribute.                     |

The script sets the attribute to the stored choice when it is one of `names` (or `'system'`, a choice under a named default that follows the device), else to the default. Under a `'system'` default with nothing valid stored it sets nothing, and the CSS follows the system. So the CSS of a page is the default theme on `:where(:root)` (specificity 0, which is what the outermost provider writes), for a `'system'` default the dark theme in `@media (prefers-color-scheme: dark)` on a root with no attribute (the provider writes that too), and each theme on `:root[data-theme="<name>"]`, which wins by specificity. A page that styles its themes by hand, with no provider, writes those rules itself. A blocked storage leaves the default; with no script at all the attribute is absent and the CSS shows the default. The text depends only on the options (of `choices`, only on whether it was given, not on what it holds), so a policy can allow it by hash, or by a nonce on the element.

`ThemeScript` of `@umber-style/react` and of `@umber-style/vue` renders it, with a `nonce` prop and the options as props. Put it in the head of a server render; in React, put `suppressHydrationWarning` on `<html>`, since the attribute is set after the server's HTML was made:

```tsx
<head>
  <ThemeScript names={['light', 'dark']} defaultTheme="system" nonce={nonce} />
</head>
```

React Native has no document, so `@umber-style/react-native` has no `ThemeScript`; `ThemeScript` of `@umber-style/react-hybrid` is the one above on the web and renders nothing on React Native, so one source can put it in its head for both (`packages/react-hybrid/src/themeScript.test.tsx`). A client-side render of the component does not run the script (the browser runs only the scripts of the HTML it parses): a page that only mounts on the client puts the text of `themeScript(...)` in its `index.html`. The script is tested in `packages/core/src/theme/themeScript.test.ts` against stand-ins for `document`, `localStorage` and `matchMedia`, and the markup in `packages/react/src/script/ThemeScript.test.tsx` and `packages/vue/src/ThemeScript.test.ts`; and Chromium ran it in the end-to-end tests of `/themes` (a page with its scripts refused still has the stored choice).

## The chosen theme from a server: theme cookies

The choice is stored in `localStorage`, which no server sees. So the first HTML of a server has the default theme until a script runs: `themeScript` corrects the attribute before the first paint, and what JavaScript decides (the name, `useTheme()`, markup chosen from them) is the default until the hydration. A browser sends its cookies with every request, so a cookie lets the server render the chosen theme.

Two functions of `@umber-style/server/cookie` do it (on Next.js, of `@umber-style/next/cookie`: see [Next.js](nextjs.md#theme-cookies)):

- `themeCookie()`, a plugin of `configure`, keeps the choice of each theme switch in a cookie too.
- `readThemeChoices(cookieHeader)` reads the `Cookie` header of a request. What it returns is the `choices`.

```sh
pnpm add @umber-style/server
```

A whole page, for any server that has the header. This is `packages/umber-style/readme-examples/server.cookie.react.test.tsx`, which renders it, hydrates it and switches it:

```tsx
import {
  configure,
  createStyle,
  themeAttributes,
  ThemeScript,
  useSwitchTheme,
  type ThemeChoices,
} from '@umber-style/react'
import { readThemeChoices, themeCookie } from '@umber-style/server/cookie'
import { renderToStaticMarkup, renderToString } from 'react-dom/server'

// The module that the server and the browser both import. The plugin keeps each choice in a cookie.
configure({ plugins: [themeCookie()] })

const themes = {
  light: { palette: { surface: '#ffffff', text: '#1a1a1a' } },
  dark: { palette: { surface: '#101114', text: '#f2f2f2' } },
}
const { styled, ThemeProvider } = createStyle(themes.light)

const Main = styled('main')(({ theme }) => ({
  backgroundColor: theme.palette.surface,
  color: theme.palette.text,
}))

function Toggle() {
  const [name, setTheme] = useSwitchTheme<typeof themes>()
  return (
    <button onClick={() => setTheme(name === 'dark' ? 'light' : 'dark')}>{name ?? 'light'}</button>
  )
}

export const App = ({ choices }: { choices: ThemeChoices }) => (
  <ThemeProvider themes={themes} defaultTheme="light" choices={choices}>
    <Main>
      <Toggle />
    </Main>
  </ThemeProvider>
)

// On the server, for each request: render with the choices of its Cookie header.
export function render(cookieHeader: string | undefined) {
  const choices = readThemeChoices(cookieHeader)
  const options = { names: Object.keys(themes), defaultTheme: 'light', choices }
  const attributes = Object.entries(themeAttributes(options))
    .map(([name, value]) => ` ${name}="${value}"`)
    .join('')
  const script = renderToStaticMarkup(<ThemeScript {...options} />)
  const html = renderToString(<App choices={choices} />)
  // The browser needs the same choices. readThemeChoices lets no `<` through.
  const data = `<script>window.themeChoices = ${JSON.stringify(choices)}</script>`
  return `<!doctype html><html${attributes}><head>${script}${data}</head><body><div id="root">${html}</div></body></html>`
}

// In the browser:
// hydrateRoot(document.getElementById('root')!, <App choices={window.themeChoices} />)
```

In the browser, `window.themeChoices` is what the server wrote into the page; with TypeScript, declare `themeChoices: ThemeChoices` on `Window`. The HTML differs from one visitor to the next, so send it with `Cache-Control: private` or `Vary: Cookie`, or a shared cache gives one visitor the theme of another. Vue has its own example in [Vue](vue.md#the-theme-the-visitor-chose-on-a-server), and a Vike app in [Server rendering](server-rendering.md#the-theme-the-visitor-chose).

Three things make it work:

- **One `configure`.** Give `themeCookie()` to the `plugins` of the app's one [`configure`](react.md#configure-once-at-the-top-of-the-app), beside any other plugin, also when the app makes its styles with `createStyle`. The module that calls it runs in the browser before a switch mounts. On a server and on React Native the plugin does nothing.
- **The same `choices` on both sides.** The provider gets on the server and in the browser what the server read. With different values the hydration does not match the HTML.
- **`choices` on the script too.** `<html>` is the app's element, so no provider writes it on a server: spread `themeAttributes(options)` on it. Then give the same options, `choices` included, to `ThemeScript` or `themeScript`. Without that script, a stale cookie leaves its attribute on the page, and with a named default the provider takes it for a choice.

### What takes `choices`

| What                                          | What it does with them                                                                                              |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `ThemeProvider` with `themes` (React and Vue) | Renders the chosen name of its switch, and hands the choices to the providers and hooks below it.                   |
| `ThemeScript`, `themeScript`                  | Corrects a stale attribute of `<html>` before the first paint: the stored choice, else the default.                 |
| `themeAttributes(options)`                    | The attributes of `<html>`: the chosen name, else the default. `{}` under a `'system'` default with nothing chosen. |

`themeAttributes` takes the options of `themeScript` and throws a `TypeError` for the same mistakes. `themeAttributes` and the type `ThemeChoices` are exported by `@umber-style/react`, `@umber-style/vue` and `@umber-style/core`. React Native has no server to tell: its provider ignores `choices`.

What the server renders with them, and the browser while it hydrates:

- `useSwitchTheme` gives the chosen name, and `useTheme()` the theme of that name (for `'system'`, the light choice). `themes` of `useSelectTheme` is still empty. With nothing chosen the name is `undefined`, as with no `choices`.
- A hook sees the name only below the provider of that switch.
- `choices` counts at the first render of a provider. It says what the server rendered; after that the store is the truth, so read the current name with `useSwitchTheme`, never from `choices`. A later value changes nothing in the provider, and a provider that the browser mounts later reads the store.
- A nested provider with a `switchKey` reads the choices from the provider above, or takes its own `choices` prop. The server writes its attribute, and the inline script of the provider corrects a stale one.
- A controlled provider (given `theme`) shows `theme`, not the choice. It writes no cookie, and its script gets no choices.

### What the cookie holds

One cookie for each switch:

| Part       | Value                                                                                                                                        |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Name       | `umber.` and the storage key, encoded: `umber.umber-theme` for the page, `umber.umber-theme%3Apanel` for a provider with `switchKey="panel"` |
| Value      | The theme name, or `system`                                                                                                                  |
| Attributes | `Path=/; SameSite=Lax; Max-Age=31536000` (a year), and `Secure` on https. No `Domain`. There are no options                                  |

The plugin writes it at `setTheme` and at each mount of a switch, and only when it differs, so a page that only loads sets no cookie again. Where nothing is stored (also after `setTheme('system')` under a `'system'` default) it expires the cookie. An app that adds the plugin gets cookies for choices that are already stored at the next page load.

`readThemeChoices` takes only cookies with the prefix, a key and a value of the form the plugin writes; of a name that is there twice, the first counts. The header is input of a request: a name that a switch does not have is ignored, and no character that could end a script element gets through.

**Which wins: the browser's stored choice.** The cookie only tells the server what to render. Where they differ, say after `localStorage` was cleared, the script corrects the attribute before the first paint, the provider shows the stored choice (else the default) once it has mounted, and the cookie is written or expired.

### When not to use it

A page built ahead of time (prerendered, static) has no request to read: keep `ThemeScript` alone, with no `choices`. A server that reads the cookie renders the page for each request. An app with no server needs none of this.

## Client-only apps

A client-only app has no server HTML. Before the engine runs, the page holds only `index.html`, so the file must carry what the first paint needs, as static CSS and a script:

- a `<style>` with the background of each scheme: `html { background-color }`, an `html[data-scheme='dark']` rule, and a `prefers-color-scheme: dark` rule for `html:not([data-scheme])`, so that the page has the right background with no script and before the engine's rules exist;
- a small inline script in the head that reads the stored choice and sets `data-scheme` on `<html>`, before the first paint.

`themeScript` is exported by `@umber-style/react` and `@umber-style/vue` (the text of the script, with the options of `ThemeScript`), so a build step of a client-only page gets it from its binding and not from the core; `ThemeScript` renders the same text on a server render.

The `spa` fixture does exactly this (`fixtures/spa/index.html`), and end-to-end tests check that the static background of each scheme is in `index.html`, that the script is before the body, that the page background is right with scripting disabled for both schemes, and that the stored scheme is on `<html>` before the body exists. The engine then puts the theme class on `<html>` from its entry, before the first render. These pages are not styled until script runs, so where a good Lighthouse score matters, prerender the shell (the app frame and its first route) with a classic server render as above: the first paint then has all its CSS in the HTML.

## Limits

- Several themes (`themes`): `@scope` is needed for a nested provider that follows the page (a browser without it shows that provider's default theme; the outermost rule needs nothing but attribute selectors and `@media`). It was observed in Chromium only.
- The outermost provider with `themes` declares the whole set, so every name's variables that the page uses are in the page, though only one name shows. The blocks of names that no one switches to cannot be left out: the page does not know which names a script will choose.
- A set is one rule when the cache has layers, which is the default. Without layers it is one rule for each block, and the server components build cannot keep one of them alone: its pass that removes the root rule of an earlier theme works on a rule with a layer.
- The server components build sends the base theme with a set that does not declare all of it, whether or not the provider is the first of its request, so that the root rule needs no other provider. A set whose every name declares the whole base theme sends none.
- `switchKey` on the outermost provider is an error where the provider is rendered, which the server components build only knows in the tree: there the error is thrown by the browser part, on the server render of the first HTML as in the browser.
- Two mounted providers with the same `switchKey`: the last one to mount holds the key, and development warns once for the key.
- After mount the switch also reads `localStorage` under its storage key (a blocked storage is ignored), so a page that is only rendered on the client restores the stored choice in the layout phase of its first commit, before the first paint (Vue: in the mounted hook, with the re-render in the same microtask checkpoint). The first render itself has the default, so that a hydration matches the server's HTML. The static script of [Client-only apps](#client-only-apps) still gives the first paint, before any script of the app loads, the right colours.
- With no [`choices`](#the-chosen-theme-from-a-server-theme-cookies), `useTheme()` shows the light choice in a server render and in the render of a hydration while the default is `'system'`, even when the system is dark: the CSS is right at the first paint, and `useTheme()` follows once the provider has mounted. Where there is no `matchMedia` it stays light. Under a named default with `'system'` chosen it shows the named default until then.
- A follower reads the attribute. Under a `'system'` default with no choice there is none, so a follower shows its own default, and follows the device only if that is `'system'`. A follower inside a panel that has no attribute follows the page's attribute if the page has one.
- A follower takes `system` from the switch above only when its own themes have both names, and `system={false}` on a follower is the same as leaving it out.
- The conditions `when(name)` and `whenScheme()` of an element marked `system` are written when the page's set has a named default and follows the device. A panel that does, on a page that does not, has its theme by CSS but not those conditions while marked.
- `useSelectTheme` gives an empty list in a server render and in the render of a hydration: the names are those of the provider that has mounted.
- The storage event of another tab is not followed.
- A nested provider that follows the page reads the attribute of the nearest element that has one: an element of the app that sets the same attribute with another meaning changes it. Use `attribute` for another name.
- The outermost provider writes `<html>`'s attribute once it has mounted: the chosen name, else the default. While it follows the system under a `'system'` default it takes the attribute off, also one that a server or another script put there. With a named default an attribute that is there already, and is a name, is taken as the choice when nothing is stored.
- With the default provider given one `theme`, `when(rootTheme)` does not match at the root and `whenScheme()` follows the system preference there: `:root` carries no marker class. Use `isRoot` and a class on `<html>` for conditions at the root, or give the provider `themes`: `when(name)` and `whenScheme()` then read the attribute ([Conditions with several themes](theme-conditions.md#conditions-with-several-themes-whenname)).
- One engine has one `:root` rule in the browser. Two outermost providers of one engine with different themes (two React roots) share it: the last one written wins, for both.
- On a server, `extractPageStyles` holds the root theme of a page only for a page that rendered it, which it knows from the `<style href precedence>` element keyed `umber-root-<hash>` that the React provider sends into the page, or, with `hasServerStyleElements: false` or under a `CacheProvider`, from the marker `<meta name="<key>-root" content="<id>">` that the outermost provider renders (React moves it to the head, the browser renders none, and a hydration skips the one the server sent). In Vue the context of the render tells it: pass the object `renderToString(app, context)` ran with as `extractPageStyles(cache, html, { context })` and the page holds the roots that its render declared, each page its own; without `context` Vue is as below. Where neither is sent (a `StyleRegistry`) nothing in the markup names the root theme: `extractPageStyles` takes the one the cache declared last, so render and extract one page before the next one starts, and a page with no outermost provider of its own, rendered after a page that had one, gets that page's root. The root that the app declares itself (`engine.declareRoot` called outside a provider) is in every page.
- In the server components build, after the root theme changed from the server, the root rule of the earlier theme is deleted from the element that React keeps once the new provider has committed (a layout effect, before the paint); until then both are in the document and the later one wins by its place. The pass reads the elements that React hoisted for the prefix (`data-precedence`) only. Two outermost providers side by side each leave their own rule alone in turn: the one that committed last wins.
- The `:root` rule of a server render is removed from the page, where the browser kept it as it was sent, when the browser cache declares its own root theme, at hydration. A rule the browser could not tell apart (its style element lost a rule) stays, and a later rule with the same selector wins over it only by its place in the document.
- "No flash" was observed in Chromium on the page of the four cases: with the scripts of the bundles refused, the stored choices are on `<html>` and on the panel and the computed colours are those of the choices (`e2e/helpers/themes.ts`, on the Vike and the App Router fixtures), and a reload shifts nothing. No other browser, and no slow device, was used.
- The switch was checked in jsdom and in Chromium (`packages/react/src/theme/themeSwitch.browser.test.tsx`, `themeSystem.browser.test.tsx` and the end-to-end tests above). On React Native it was checked over the stand-in of the platform only, not on a device.
- Theme cookies are shared by every port of one host, and by every app on it that uses the same storage key; `localStorage` is not.
- Nothing follows a cookie that another tab or a server changes: the next mount or `setTheme` writes it again.
- With `localStorage` blocked, a choice is in the memory of the page only: its cookie is written at `setTheme` and expired at the next mount. A document that takes no cookie (a sandboxed frame) keeps the choice in `localStorage` alone.
- `themeAttributes` gives an attribute of the app's own `<html>`. When the app renders it again with other choices, its framework writes that value over what the switch wrote.
- `choices` is not checked against what another provider of the same `switchKey` holds. A `storageKey` with an unpaired surrogate cannot be encoded (`URIError`).
- Theme cookies were run in jsdom (the unit tests and the example above) and have end-to-end specs for Chromium on the Vike, Vue and App Router fixtures (`e2e/helpers/themeCookie.ts`). Not checked: Firefox, WebKit, a content security policy with a nonce on such a page, and the edge runtime.
- The inline script needs a content security policy nonce or hash: `ThemeScript` takes a `nonce`, and the text of `themeScript` is stable, so it can be hashed.
- With `isRoot`, the provider renders no wrapper, no theme class and makes no theme rule, and no `:root` rule. If the class is not on an ancestor, or `themeClass` was not called for it, the variables are not declared and styles that use them have no values.
- Scenario H was run on Chromium only, on the fixtures' own theme switch (a class on `<html>`).
- The server components build handles `isRoot` too: it sends the `<style>` of the theme classes that `themeClass` already made for its theme object, and makes none; see [Server rendering](server-rendering.md).
- The end-to-end checks of the four cases run on the production builds of the Vike and the App Router fixtures, in Chromium. The development servers and the other fixtures do not run them.
