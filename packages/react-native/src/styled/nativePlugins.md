# nativePlugins.ts

## What it does

Runs the plugins that have `native` (`NativePlugin`, `../pluginTypes.ts`) over resolved native styles.
`readNativePlugins` keeps those plugins out of the `plugins` of `configure`. `useDirection` is the hook that reads `DirectionContext` (`DirectionContext.ts`); the callers use it when there
are plugins, and without them only for a style that holds a marked value with a handler of its own (`readHandler`: a
handler that has `native`, as `dir()` and `keep()` of `@umber-style/rtl` carry), at a top-level key or in an
item of a `transform` list and its `translate` (the handler resolves both places), found in the object styles of a component
(`holdsHandledValue`), in the result of a function style, in the styles an object sheet was made from
(`rememberHandled`, so that reading the sheet registers nothing) or in the entries of a sheet made from a function
(`useHandledDirection`, which reads the context with `use`). `applyPlugins` passes
one style through `native(style, { dir, isAlignMirrored })` of each plugin and then of the handler of each marked value left in it; `applyPluginsToEntries` does it for each entry of a sheet
that `useStyle` returns.

`turnProp` is for the `style` prop: it gives each object of it, in a list at any depth, to `nativeSides` of each plugin (`turnSides`), which
mirrors the keys that name a side. `styled.ts` gives each step of an animation to `applyPlugins`, under `rtl`: a step is flipped as the styles are, wherever its
animation is named, and the driver sees that it is done once (`../motion/animatedDriver.md`).

`resolveDirected` comes after it: it resolves only the marked values that have a handler, in a list at
any depth, at the top level of each object and in the items of its `transform`, and reads the direction (with `use`) only when there is one. `native` never runs over the prop. A live value on the side picked goes through as it is.

## Why it exists

The binding's job is to turn styles into native styles. What a plugin does to one (flip a transform for a
direction, pick a side of a value) is the plugin's own knowledge, so the binding only gives it the style and
the context (the direction, a style input like the theme) and takes what it returns. `native` is a plain
function, so a plugin of the web can carry it and one object serves every platform.

The context also says whether the platform mirrors `textAlign` (`isAlignMirrored`). It swaps `left` and `right` for
a `Text` under a right-to-left layout and uses them as written for a `TextInput`, and only the binding knows the
element. It is true for every other component: a `View` names `textAlign` only for the `Text` in it
(`textScope.md`). `styled.ts` decides it in each render, since `as` may give another element; the entries of a sheet
have no element, so they are made for a `Text`.

## The logic

```mermaid
flowchart TD
  render["a render of a styled component or useStyle"] --> any{"a plugin with native?"}
  any -->|no| plain["no hook, the styles as they are"]
  any -->|yes| read["useContext(DirectionContext)"]
  each --> parts{"an entry with parts (useStyle)?"}
  parts -->|yes| keep["its parts are resolved through the plugins too (entryParts.ts)"]
  read --> each["each resolved style"]
  each --> memo{"made before for this plugin list, style and context?"}
  memo -->|yes| same["the same result object"]
  memo -->|no| invoke["native(style, context) of each plugin in order, remembered"]
```

## What it guarantees

- With no plugin that has `native`, and no style that holds a marked value with a handler, there is no hook call
  and no work: the styles are the ones the binding made, so the output is byte-identical. A component whose
  object styles hold such a value reads the context in every render; one whose function styles return one
  reads it in the renders where they do.
- The list is fixed when the style is made, so a component calls the hook in every render or in none: the
  rules of hooks hold.
- A result is kept for a (plugin list, style, context), the style held weakly: a registered style is not
  made again in each render.

## Limits

- A style given in the `style` prop of a component goes through `nativeSides` only, so its transforms and shadows are not flipped: a style resolved
  before and passed on would be flipped back. `native` runs over the styles of
  the component and the entries `useStyle` returns (their state, media and condition parts too). `css()` and `apply()` run no render, so no plugin
  runs there.
- The result of a plugin is not checked: `native` must return a native style.
- A plugin must be pure: it is called once for a style and a context, and its result is reused.
