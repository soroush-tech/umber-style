# liveStyle.ts

## What it does

Four things that belong together: `createUseStyleValue(motion)`, which makes the `useStyleValue` of one
styling, `hasLiveValue(style, motion)`, which says whether the `style` prop of one render holds a shared
value of the animation library, `chooseForm(own, memory, received, forwarded, motion)`, which says which
component one render renders (the animated form for a shared value in `style` or for a `layout` of
`useLayoutTransition`, kept for the instance once it was given one), and `resolvePlainValues(style, motion)`, which swaps the plain values of the
fallback (below) for their numbers.

`useStyleValue(initial)` returns `[value, setValue]`. `value` is the library's own shared value, made by
`motion.useValue` (its `useSharedValue`); `setValue` is that value's own `set`, read once with
`useState(() => value.set)` so that it is the same function in every render. `initial` is a finite number or
a percentage text (`'50%'`); anything else is a `TypeError`. A set is the library's: a value, a function of the
previous one, or an animation such as `withTiming(...)`.

Without `motion` (no animated entry) `useStyleValue` is not an error: it gives a **plain value**, so a shared
component that holds geometry in a value does not need the animation library. `usePlainStyleValue(initial)`
asserts the initial as above, takes a `useReducer` tick to render again, and makes the pair once with
`useState`. The value keeps its number in a box: `get()` and a `value` getter read it, `set` is the setter,
and `addListener`, `removeListener` and `modify`, which only the library has, throw the text that says how to
turn the entry on. The setter is stable and takes a value or a function of the previous one; it keeps the
kind (a number stays a finite number, a percentage stays a percentage, anything else is a `TypeError`, as on
the web), writes the box, then renders the component that called the hook; several sets of one batch render
it once. The value is a plain object, so it is no use to a native element: the styled component swaps it in
its `style` prop for the number it holds, in `resolvePlainValues`.

A marked value (`dir()`), at a top-level key or in an item of `transform`, counts when a side of it is a shared
value, whichever side the direction picks: the element is the same one in both directions. Only the `values` of the mark are read; the side is picked later
(`nativePlugins.md`). The list of `transform` may itself be the value a mark holds (`keep([...])` of
`@umber-style/rtl`): its items are looked at as those of a list written in the style.

## Why it exists

On the web a value that changes every frame is a CSS variable, because a class per value is costly. React
Native has no variables, but it has the thing made for this: a shared value, which the library applies to a
view on the UI thread with no render. So the names are the same on both platforms (`useStyleValue`, the
pair), and what is behind them is the library's. The component that receives a shared value in its `style`
must be an animated one, which is what `hasLiveValue` decides, for the render and not for the component.

A `layout` transition needs an animated component too. `useLayoutTransition` of `@umber-style/motion` marks
its builder with `Symbol.for('umber-style.layout-transition')`; only that mark counts, so a `layout` written
by hand is left as it is. Without `motion` the transition cannot run, and a development warning says so once:
a styling with no driver given a transition that another styling's driver made. A mark of `false` (the
hook's `isOptional`) says nothing.

**Another name than `layout`** (#316). `useLayoutTransition({ prop })` returns the value under a name of the
caller's, for a component that has a `layout` prop of its own, and adds the name to the core's shared state
(`motion.layout-transition-props@1`). `chooseForm` looks under those names only, so a render costs one read
for each name the program asked for and none when there is none. It reads `received`, the props before the
filter, so no `shouldForwardProp` has to know the name. What it does with a marked value depends on `own`:

- A built-in component of the platform (`isPlatformElement`) or an animated one (`motion.isAnimated`): the
  element is given it as `layout`, and the name is taken off. The `layout` prop the caller gave is still what
  the styles read; it does not reach that element.
- Any other component: it is given the value under the same name, filtered or not, so that its `layout` prop
  arrives as it was, and a styled built-in component inside it, which gets the rest of its props, takes it.
  Decided for every render, by the component, so a tree never changes form because a `layout` came or went.
  A third-party native component (and `SafeAreaView`) is one of these, so it needs the default name.

**A transition that comes and goes** (#346). A component may be given its `layout` for some props only.
Going back to the plain component would mount the view each time, so from the first transition the instance
keeps the animated form (`memory.isKeptAnimated`, `../state/interaction.ts`): one mount more than the first,
at most. It is the instance's own, so no other instance of the component is touched, and it is not noted for
an animated component of the library, whose element never changes. Motion in the `style` prop keeps an
instance the same way (`styleProp.md`): `styled.ts` notes it before this is called.

`registerLayoutDriver(driver)` notes the driver of `createStyle` in the record beside `configure`'s options
(`readConfigurationUse().layoutDriver`), where `useLayoutTransition` finds it: the hook imports nothing of the
animation library, so the driver is where its transition comes from. `configure`'s driver is not noted: the
hook reads it from the options, ahead of this one, so it is there before the default style is made and it
follows a second call as every option does. A `createStyle` given no driver leaves the one that is there.
`resetForTests` clears the record (#314).

## The logic

```mermaid
flowchart TD
  make["createUseStyleValue(motion)"] --> entry{"motion given? (the animated entry)"}
  entry -->|"no"| plainHook["usePlainStyleValue(initial): assert, tick, pair made once"]
  plainHook --> plainSet["set: value or function, same kind or TypeError, write the box, render the caller"]
  entry -->|"yes"| hook["useStyleValue(initial)"]
  hook --> valid{"a finite number or a percentage?"}
  valid -->|"no"| typeError["TypeError"]
  valid -->|"yes"| shared["value = motion.useValue(initial)"]
  shared --> setter["set = useState(() => value.set): read once"]
  setter --> pair["[value, set]"]
  walk["hasLiveValue(style, motion)"] --> hasMotion{"motion given?"}
  hasMotion -->|"no"| no["false: nothing else is done"]
  hasMotion -->|"yes"| shape{"the style is..."}
  shape -->|"a list"| each["each item, nested"]
  shape -->|"a shared value itself, or not an object"| no
  shape -->|"an object"| keys["each top-level value: motion.isValue?"]
  keys --> tr{"the key transform, a list or a mark that holds one?"}
  tr -->|"yes"| items["each value of each item: motion.isValue, or on a side of a marked value?"]
  form["chooseForm(own, memory, received, forwarded, motion)"] --> place{"a marked value under a noted name?"}
  place -->|"yes, own is built in or animated"| moved["forwarded.layout = value, the name taken off"]
  place -->|"yes, a component of the app"| kept["forwarded[name] = value"]
  place --> layout["hasLayoutTransition(forwarded.layout, motion)"]
  moved --> layout
  form --> walk
  layout --> marked{"an object with the mark?"}
  marked -->|"no"| no
  marked -->|"yes"| entryQ{"motion given?"}
  entryQ -->|"no"| warned["false, and a development warning once"]
  entryQ -->|"yes"| yes["true"]
  yes --> ownQ{"own is an animated component of the library?"}
  ownQ -->|"no"| note["memory.isKeptAnimated, for good"]
  resolve["resolvePlainValues(style, motion)"] --> made{"a plain value was ever made?"}
  made -->|"no"| same["the style as it is"]
  made -->|"yes"| walk2["the same places: lists, top-level keys, items of transform"]
  walk2 --> found{"a plain value found?"}
  found -->|"yes"| copy["a copy with its number, only along the path to it"]
  found -->|"no"| same
```

## What it guarantees

- A shared value is found by `motion.isValue`, which reads a flag; the walk never reads `.value`, which the
  library warns about during a render.
- Nothing is walked deeper than a list, the top-level keys and the items of `transform` (also of the list a
  marked value holds there). A style with no such list makes nothing for this.
- Which hook a styling has is decided once, when it is made, so the order of hooks of a component never
  changes.
- Without `motion`, `hasLiveValue` is one `undefined` check.
- Until the first plain value is made (a module flag), `resolvePlainValues` returns its style at once: an app
  that never uses the fallback pays nothing. Afterwards it copies only what holds one, and never walks a
  shared value given as the whole style.
- A set of a plain value costs one render of the calling component (a driver animates with none).

## Decisions

- The value is the library's, not a wrapper: nothing to convert, and the library's own hooks
  (`useDerivedValue`, `useAnimatedStyle`) take it as they take any. Arithmetic on it is `useDerivedValue`;
  the helpers of `../native/calc.ts` refuse it, as they refuse any object.
- No unit argument: a number is a number and a percentage is text, which a native style takes as it is.
- Colours are not a case (a shared value of a colour string is not checked here).
- Not walked: the result of `useAnimatedStyle` (put such a style in `styled(Animated.View)` or use
  `useDerivedValue`), a function style, a sheet entry. A `Pressable` that names `pressed` and is given a
  value does not track the press (its style is a list).
- Rejected for the fallback: a bare number as the value (it breaks the shared `get()`), and a subscription in
  every styled reader (it changes the hooks of every component).
- A component that is given a value in one render and none in the next is another element in the next: the
  animated form is another component, and React mounts it again.

## Limits

- Only the library's official mock ran it (`liveStyle.test.tsx`); a device did not.
