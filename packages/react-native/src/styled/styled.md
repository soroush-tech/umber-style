# styled.ts

## What it does

`createStyled(useTheme, useCondition, remBase, motion?, plugins?, hasInputMemo?)` returns `styled` for React Native. `styled(Component,
options)` takes a component (never a string tag) and the styles, and returns a function component that renders
the component with a `style` array, or, for a `Pressable` whose styles name `pressed`, with a `style` function.
With `motion` (the `animated` option, `../types.ts`), a component whose styles have an animation or transition key
renders the animated form of its component (`motion.wrap`) with a `style` array that keeps those keys,
translated by `toNativeStyle`.

A `dir()` value in the `style` prop, at a top-level key or in an item of `transform` (in what a function `style` returns with a plugin only) is replaced by the side of the nearest `Direction` after the prop is resolved (`resolveDirected`), and a plain value on that side by its number. Before that the plugins mirror the keys of the prop that name a side (`turnProp`), what a function `style` returns included.

A render whose `style` prop holds a shared value (`useStyleValue`, `useDerivedValue`, on either side of a `dir()`) renders the animated form too, for that render (`liveStyle.ts`): the walk is per render, not per component, a `Pressable` of such a render gets a list style and not a function of its press (as one that animates does), and the component of a render without a shared value is the one of today. Without `motion` the check is one `undefined` test.

Without `motion`, a `useStyleValue` value is a plain value (the fallback of `liveStyle.ts`). The render, after the check for a handle of a sheet that needs its theme, swaps each plain value in the `style` prop for its number now (`resolvePlainValues`), in the same places the walk above looks at, so the component under it gets a number. The calling component renders again on each set, which gives the styled component a new `style`; until a plain value is first made the swap is one flag test.

The styles themselves are registered, resolved for a render and, where the order matters, put in the order
of the web by `createOwnStyles` (`ownStyles.md`).

The `style` prop is resolved as the styles are (`styleProp.md`): its state, `&[data-on]`, media and condition
keys, and those of the sheet entries and handles it holds, apply, after the component's own styles, and with
`motion` its animation and transition keys are translated. It changes no hook of a component, and its element
only for motion: an instance whose `style` holds some renders the animated form from then on. The states it names count as named for the render:
`pressed`, `hovered` and `focused` props are read and not forwarded, a `Pressable` gets a function `style`
for `pressed`, and hover and focus (the press of an animated component too) are kept from events. Once it
named `pressed` on a `Pressable` that does not move, that component keeps getting a function, also after the
style dropped it (`held.memory`): the press `Pressable` keeps is updated only while its `style` is one.
Function children are wrapped to follow the press only for the states of the component's own styles, so that
the `style` prop does not change the tree.

With `plugins` (those that have `native`), each component is wrapped in one that reads `DirectionContext` first
(`nativePlugins.ts`) and then renders as it would have; every style it resolves and, under `rtl`, each step of its
animations (`Motion.turnSteps`; with a driver that has none the steps stay as written) goes through their `native`, and the `style` prop through their `nativeSides`. A press is resolved after the render, so each
instance puts back its own direction first: another one may have rendered since. With none, the component is the one it was, unless an object style of it holds a
value that its handler resolves (`dir()`, `keep()`): then it is wrapped the same way and reads the direction, and a function
style that returns one makes that render read it (`use`).

With the text scope (`textScope.md`), a component is a provider when it is made if its base is a reader (`readsText`: the platform's `Text`, or a component with the static property
`readsTextScope === true`, checked on the base after flattening), one of its styles is a function, or an object style names a text key
(`providesText`, `hasTextKey`); a reader is a provider too. A provider reads
`TextScopeContext` in `render` (`use`, in every render of that component, so its hooks stay the same), puts the
scope first in the list when it is a reader (`[scope, ...own, style]`: its own styles win), and returns the element it renders
inside the provider whose value is the scope with its own resolved text keys over it (the `style` prop included); the `children` it
hands on are never changed. A `Pressable` that follows its press (`createStateStyle`) wraps its function children instead (`followPress`), so
their result gets the scope of the press they report. A component that is not a provider renders as it did, with no context read and the children as given.

A length in `em` (#283, `../native/em.md`) is read as the last step of a render, by `sized` (`elementEms.md`): when an entry of
the list is marked (`isEmStyle`), every `em` of the list becomes points against the element's own final
`fontSize`, else the text scope's, else `remBase` with a warning (`resolveEms`). It runs before `dropCovered`
and before the scope is extended, so children inherit numbers. A provider passes the scope it already read;
any other component calls `use(TextScopeContext)` here, and only then, so a component with no `em` reads no
context it did not read and allocates nothing for it. For a `Pressable` with a `style` function, that call
happens in the `Pressable`'s render, under the same providers. The `style` prop and what a plugin or a marked
value's handler made are marked here (`markEms`), since `toNativeStyle` did not see them. A fixed or window
style that holds an `em`, or an animation or transition key, is not given to the platform `StyleSheet.create`
(`registerStyles.md`).

```mermaid
flowchart TD
  list["resolved styles and the style prop, flat"] --> q{"an entry is marked?"}
  q -->|"no"| same["the list as it is"]
  q -->|"yes"| above{"provider?"}
  above -->|"yes"| scope["the fontSize of the scope it read"]
  above -->|"no"| ctx["use(TextScopeContext).fontSize"]
  scope --> res["resolveEms: points"]
  ctx --> res
  res --> same
  same --> out["dropCovered, reduced motion; the scope for the children"]
```

When the `style` of the element is a list, its `pointerEvents: 'box-none'` or `'box-only'` is given to the
element as the prop too (`givePointerEvents`, `styledParts.md`), for the web build, which does not translate
an unregistered style. A `style` that is a function of the press is not read.

With `mapProps` (the option), the component this file chooses is wrapped in one function that calls it on the
props first: `(props) => Component(mapProps(props))`, in the way `PluginStyled` calls `Inner`. Everything the
component does reads what `mapProps` returned. Without it the component is returned as it is.

With the input memo (`hasInputMemo`, or the component's `inputMemo`, which wins; off by default), a component with function styles
asks `memo.recall(props, theme)` before it builds the argument: the props the functions read, by value, and the theme
object (`useTheme()`), keep what `runFunctionStyles` gave (`{ results, found, isMoving }`, `styleMemo.md`), and a hit
returns it without making the argument or calling a function. What the memo keeps is the functions' results, not the
native style: `toNativeStyle` still runs on each render, because it depends on the condition, the window, the
interaction and the direction, which are not in the key. With the development checks (`owner` is set) the memo never answers
and warns once when a function gave something else for an input it had kept.

## Why it exists

On the web a styled component writes one class. Here it must build a native style array, and the work it does
on each render depends on what its styles need. This file picks the cheapest component for the styles it was
given, so a component with fixed styles reads no context and subscribes to nothing, and a component whose
styles name no state key renders exactly as it did before the state keys. `../style/createStyle.ts` is the only
importer.

## The logic

```mermaid
flowchart TD
  def["styled(Component)(...styles)"] --> tag{"tag is a string?"}
  tag -->|"yes"| throw["TypeError: needs a component"]
  tag -->|"no"| flat["flattenStyled: a styled tag gives its base, its styles first, its filter and mapProps (outer first) merged"]
  flat --> handles{"a handle of a theme sheet among the styles?"}
  handles -->|"yes"| styledErr["TypeError: styled()"]
  handles -->|"no"| kinds["classify each style"]
  kinds --> k{"kind of style"}
  k -->|"function"| fn["computed on each render"]
  k -->|"object with when, whenScheme or state key"| cond["resolved once for each theme, scheme, window key and states, then reused"]
  k -->|"object with media keys"| win["registered once for each set of matching queries"]
  k -->|"plain object"| fixed["registered once, now"]
  fn --> pick{"which component?"}
  cond --> pick
  win --> pick
  fixed --> pick
  pick -->|"any function style"| dyn["DynamicStyled: theme, condition, media key; one argument for all its function styles, frozen with the theme guarded in development"]
  pick -->|"else any conditional style"| cnd["ConditionalStyled"]
  pick -->|"else any media key"| wnd["WindowStyled"]
  pick -->|"else"| stat["StaticStyled: no hooks"]
  dyn --> render["render: useHeldStates, and the media key of the style prop (useStyleProp)"]
  cnd --> render
  wnd --> render
  stat --> render
  render --> handleQ{"style holds a handle?"}
  handleQ -->|"yes"| themed["replaceHandles (../theme/themedStyle.ts): the entries for the theme"]
  pick --> mapQ{"mapProps given?"}
  mapQ -->|"yes"| mapped["the component returned is (props) => Component(mapProps(props))"]
  mapQ -->|"no"| asis["the component is returned as it is"]
  themed --> asQ
  handleQ -->|"no"| asQ{"props.as given, and the base is built in or its filter rejects as?"}
  asQ -->|"no"| baseEl["element: the base; as is forwarded like any prop"]
  asQ -->|"yes, a string"| asErr["TypeError: as needs a component, naming the component and the tag"]
  asQ -->|"yes, a component"| asEl["element: as, which is not forwarded"]
  baseEl --> used
  asEl --> used
  used{"states named: object styles, this render's function results, the style prop"}
  used -->|"none"| arr["style: resolved styles, then the style prop, flat"]
  used -->|"some"| pressable{"component is the platform Pressable and names pressed, or its style prop is a function?"}
  pressable -->|"yes"| fnStyle["style: a function of the platform's pressed"]
  pressable -->|"no"| stateArr["style: the list for the props' and held states"]
  fnStyle --> consume["pressed, hovered, focused props read, not forwarded"]
  stateArr --> consume
  consume --> handlersNode["held states: hover and focus handlers composed with the author's"]
```

With `motion`, more decisions, the first when the component is made and the others on each render:

```mermaid
flowchart TD
  made["styled(Component)(...styles), with motion"] --> objMotion{"an object style has an animation or transition key, at any depth but web?"}
  objMotion -->|"yes"| animatedYes["isAnimated, every instance from its mount; WindowStyled at least, so the media key watches reduced motion; pressed is kept as state when named"]
  objMotion -->|"no"| animatedNo["the component of today: same shape, same hooks"]
  animatedNo --> fnMotion{"on a render: a function style returns such a key?"}
  fnMotion -->|"yes"| flip["this instance for good, and isWrapped for the instances that mount later; development warning if the instance was mounted without it"]
  fnMotion -->|"no"| keep["the instance keeps the form it mounted with (isWrapped then)"]
  animatedYes --> renderNode["render"]
  flip --> renderNode
  keep --> renderNode
  renderNode --> styleMotion{"the style prop holds motion?"}
  styleMotion -->|"yes"| keptNode["memory.isKeptAnimated, for good"]
  keptNode --> wrapQ
  styleMotion -->|"no"| wrapQ
  wrapQ{"an animated instance, a shared value in the style prop, or a marked layout prop now or before?"}
  wrapQ -->|"yes, and not an animated component of the library given only a layout or motion in style"| wrapped["element: motion.wrap(as or Component), made once for each component"]
  wrapQ -->|"no"| plain["element: as or Component"]
  wrapped --> reducedQ{"the system asks for reduced motion?"}
  reducedQ -->|"yes"| reduced["each entry of the list through motion.reduce"]
  reducedQ -->|"no"| asIs["the list as it is"]
```

## The data

`Kind` is `'function' | 'fixed' | 'window' | 'conditional'`. Registered object styles get the names `s0`,
`s1`, ... (the index of the style). `StyleKeys` of each style give the queries, the condition flags and the
states; the queries of object styles come first in the key, so the key of a render starts with theirs, and
the states of object styles come before the states that function styles return. `heldNames` are the
states among the object styles' that are kept from events (`hovered`, `focused`), and `pressed` too when the
object styles animate and name it. `isAnimated` says whether an object style has an animation or transition
key (only with `motion`); `isWrapped`, a variable of the closure of one component type, starts as
`isAnimated` and turns true, for good, the first time a function style returns such a key in any instance.
`held.memory.isAnimated` is the same for one instance: `isWrapped` as it was at its first render, then true
for good from its own first render whose function styles return such a key. The interaction of a
render is `InteractionState` (`../state/interaction.ts`). The conditional object styles as resolved are kept in a
`WeakMap` from the theme of the condition (held weakly; a `Map` without a theme) to a `Map` keyed by the index
of the style, the media key of the render, the color scheme of the provider and the four states as bits: an
entry leaves with its theme object, and a component has at most 16 for each theme, scheme and window key.

## What it guarantees

- `contentContainerStyle` is made as the `style` prop is, for its sides and its `dir()` and `keep()` values only: no state,
  media key or handle is read in it. Nothing else beside `style` is touched.
- The fixed styles are resolved once, when the component is made, and registered then unless
  `registerStyles.md` keeps one out.
- A handle of a sheet made from a function of the theme among the styles of `styled` throws a `TypeError`
  (`styled()`) when the component is made. Given in `style`, alone or in lists, it is replaced by the entry
  of its sheet (`../theme/themedStyle.md`), which follows the window, the providers and the state of the
  component as any entry given there does.
- A function style runs on each render with the props and `theme`, and may return nothing or `false`. Its
  media keys and its states are known only after it ran, so they are appended to the key and to the states.
- A component whose styles and `style` prop name no state (this render) gets `style` as one flat list: the resolved styles,
  then the `style` prop last, falsy values removed. Under right to left a side that a later style writes again is taken
  out of the earlier one (`writtenSides.md`). The `style` prop wins by order, and so does any later
  entry for a shorthand: `finishList` runs `dropCovered` (`../native/shorthands.md`) over the list, so an
  earlier entry that holds a key a later one covers (`marginLeft` before `margin`) is copied without it, as
  on the web; with no conflict the list is not copied. This covers the state path too. The props are forwarded
  as before, `pressed`, `hovered` and `focused` included, and no handler is added.
- A `Pressable` (the platform's object itself, or given as `as`) whose styles name `pressed`, or that gets a
  function `style` prop while its styles name a state, gets `style` as a function of `{ pressed }`: the
  platform calls it on each of its renders, and `Pressable` renders again on a press only because the
  style is a function (`Pressable.js` 248-249 of React Native 0.88.1). A pressable whose styles name no
  state, or `disabled` only, keeps an array, and a press does not render it again (`../states.test.tsx`
  counts the renders).
- No other component gets a function: the component is compared by identity with `platformPressable`, so
  a component that cannot read a function `style` is never handed one.
- A function `style` prop is called with the same `{ pressed }` (or the pressed state the props say, when
  no function goes to the platform) and its result comes last.
- A key `&[data-name]` in a style is a state like these: the part applies while the prop `data-name` is set
  (anything but `false`, `null` and `undefined`, as `data-name=""` is on the web), and the prop is not
  forwarded unless `shouldForwardProp` returns true for it. This is how `on('toggle')` (`data-on`) and
  `on('enter')` (`data-umber-in-view`) of `@umber-style/motion` run here; the names are in `attributes` of
  the keys, beside `states`, and in the key of the resolved style.
- Where the styles name a state, `pressed`, `hovered` and `focused` are read from the props and not
  forwarded, unless `shouldForwardProp` returns true for the name; `disabled`, `aria-disabled`,
  `accessibilityState` and `editable` are read and still forwarded.
- `as` follows the web's rule (`flatStyled.ts`, `flatStyled.md`): it replaces the base when the base is a
  built-in component of the platform, or when the filter rejects `as`; else it is a prop like any other and is
  forwarded. Where it replaces, it is not forwarded, and a string in it throws a `TypeError` that names the
  component and the tag, in every build. `theme` and `style` are never forwarded; every other prop is,
  unless `shouldForwardProp` refuses it.
- A styled component over a styled one is one component: `flattenStyled` gives the base at the end of the
  chain, the inner styles first, the outer filter (else the inner one), the `mapProps` composed (outer first)
  and the `name`. The component is registered with its parts, so the next wrapper flattens over it; the
  stand-in of the default style is registered the same way, so a wrapper made before `configure` flattens too.
  Which component is a `Pressable` is decided on the base, so a wrapper's `pressed` parts follow the press.
- The number and the order of hooks of a component never change between renders: the shape is chosen when
  the component is made, every shape keeps the held states and calls the media key of the `style` prop, and a
  state named only by a function style needs no more (`pressed` comes from the platform, `disabled` and the
  others from the props). What the `style` prop holds reads contexts with `use` only.
- A component mounts its element again for nothing that its `style` holds, a handle included, but for the
  first motion that appears in it: one mount more, and none after that.
- A component renders again when its set of matching queries changes (or the system scheme, for a
  `whenScheme()` key that no provider decides), not when the width changes inside the same set.
- The development warnings name the component: the `name` option, else `displayName`, else the function name.
- Without `motion` nothing here differs from the binding before the animated entry: `isMovingStyle` answers
  false without reading the style, `isAnimated`, `isWrapped` and `memory.isAnimated` stay false, and the
  media key is the same.
- An instance never goes from the animated form back to the plain one because of its styles, and one that
  never returns motion is not mounted again because another instance did.
- A change of form mounts the element again, not the styled component: its held hover, focus and press
  stay (`../state/interaction.md`); what the element and its children kept is lost.
- With `motion`, a component whose styles never animate is not wrapped and has the shape and the hooks it
  has without `motion` (`../animated.test.tsx` compares the component made with and without the option).
- A component that animates renders `motion.wrap` of its component, the same object for every instance and
  render (`motion` keeps one for each component), and its `useMediaKey` watches reduced motion, so that it
  renders again when the setting changes; while the setting is on, each entry of its list goes through
  `motion.reduce`.
- A render given the `layout` of `useLayoutTransition` (the forwarded props, so a filter that drops it
  wraps nothing) renders the animated form too and is treated as one that moves: a `Pressable` gets a list
  and not a function of its press. An animated component of the library (`motion.isAnimated`,
  `Animated.View` and the others) takes `layout` itself and is not wrapped for it alone.
- An instance keeps the animated form once given a `layout` (`memory.isKeptAnimated`, `liveStyle.md`), so a
  transition given for some props only mounts the element once more, not each time it comes and goes. A
  `Pressable` kept that way and given no `layout` in a render keeps its press with `onPressIn` and
  `onPressOut` where its styles name `pressed` or its `style` is a function, since no function `style` can
  reach the animated component.
- A component whose object styles animate and name `pressed` keeps the press with `onPressIn` and
  `onPressOut` (`../state/interaction.ts`) and is never given a function `style`: the animated component of the
  library reads the style of its props as a list, and a function there would hide the transition from it.

## Decisions

- `mapProps` wraps the finished component and is not part of `render`: a render that finds a handle in `style`
  renders `Component` again with the resolved entry, and those props are already mapped, so the wrapped one is
  never called twice. Rejected: mapping inside `render` (it would run again for that second render, and the
  hooks of a component read the props before `render` does). A component without the option is the same
  function as before: no extra call. A styled component over a styled component is one component, and its
  `mapProps` is composed with the inner one's (outer first, `composeMapProps` of the core), as the web's is
  (`_mapProps`). Rejected: two elements with `as` passed down (two filters run in sequence, the inner styles
  are lost under `as`, and the wrapper's pressed parts do not follow the inner `Pressable`), and mapping tag
  strings to components (a hidden table).
- No string tags: a native app has no `div`. The error names the tag (`assertNativeTag`, which the default style calls at definition, before it records anything).
- Four component shapes rather than one with all the hooks, so unused features cost little. The held states
  and the media key of the `style` prop are in all of them: the `style` prop is known only in a render, so
  its hooks cannot follow it. Rejected: a wrapper chosen by what `style` holds, which mounts the element
  again when a key comes or goes.
- Function styles are given the theme `useTheme` reads: the native theme (lengths are numbers). The functions of an
  element share one argument in a render, `{ ...props, theme }`, made in the render and never kept. In development
  (`../window/devGuard.ts`) it is frozen and its theme guarded, and each call goes through `callCheckedStyle` of the core, so a
  function that writes into the argument or the theme throws, naming the component; in production a change to the
  argument is seen by the later functions of the element.
- How the binding knows a pressable: by identity with the platform's `Pressable`. Rejected: an option of
  `styled` (shared code passes the web's `StyledOptions`, and a wrong option would hand a function to a
  component that cannot read it) and a prop (the same, per element). A wrapper that passes `style` through
  to a `Pressable`, or a styled component of a styled `Pressable`, is not known: style the `Pressable`
  itself, or pass `pressed`.
- Hover and focus in a function style: their events are listened for only when an OBJECT style or the
  `style` prop names them (an empty part is enough). A function style that names them otherwise follows the
  props of those names alone, with a development warning (`warnAboutUnheldState`).
- A state style is not registered: it changes with the press. It is resolved once for each combination of
  what resolving it reads (`readResolved` of `ownStyles.ts`): the theme of the condition, the color scheme of the provider,
  the media key of the render (which holds the matching queries, and the system scheme where a scheme key
  reads it) and the states; the style itself is fixed when the component is made, as the fixed styles are.
  The values are those `toNativeStyle` gives (`gives each render the values that resolving it gives`), and
  the same combination gives the same object. In `packages/react-native/bench/states-pressables.bench.ts` 48 pressables with
  state keys went from 113 to 60 us (48 without a state key: 46 us), a press from 1.65 us to 441 ns.

- The animation of a component is decided as its states are: from its object styles when it is made, the
  hooks fixed then. A function style that animates is learned only when it ran, so it is kept for each
  instance: the one that returns motion turns animated (mounted again once, because its element changes,
  unless that is its first render), and the instances that mount later start animated. Rejected: one flag
  for all instances (each one mounted earlier was mounted again), wrapping every component with a function style (it would change the element of every existing
  one, and the library adds `collapsable: false` to what it wraps), and turning back to the plain component
  when a later render does not animate (every such switch would mount the subtree again). A wrapped
  component whose styles stop animating keeps the wrapper, and the library detaches the animation, as the
  web removes an animation whose name goes away.

- The component is chosen with `let Component` and a series of `if`s (static, window, conditional,
  dynamic), since the direction of the plugins wraps whichever it is.

## Limits

- A `Pressable` that animates only through a function style, or that is given a function `style` prop
  while it animates, does not report its press to the binding: the press is kept as state only for a
  component whose object styles animate and name `pressed`, and for an instance that a prop keeps animated
  (motion in `style`, a transition it was given before), and an animated component is never given a function
  `style`. Its `pressed` follows the prop of that name.
- A component an app made animated itself (`createAnimatedComponent`) is not known as one, and is wrapped a
  second time when it is given a `layout`.
- What a function `style` prop returns is not read: motion in it is not translated and does not make the
  instance animated.
- A shared value, or a plain value of `useStyleValue`, inside a state, media or condition part of the `style`
  prop is not seen: the walk of `liveStyle.ts` reads the top level.
- The `style` prop does not make a component a provider of the text scope, and the function children of a
  `Pressable` do not follow a press that only the `style` prop names.

- A provider with children costs one context element and one `JSON.stringify` of its text keys in each render (`../../bench/styles-elements.bench.ts`, "48 texts": written, not run here, it needs Docker); one with
  no text key and no function style costs nothing.
- Whether a component is a reader is its base being `Text`, or a component marked `readsTextScope: true`, when it is made: `as` and a `Text` wrapped in an unmarked component do not read the scope.
- A style that is a function is always run on each render; the result is not cached.
- A function `style` prop on a component whose styles name no state is put in the list as it is, as before
  the state keys; the platform does not call it there. What a function `style` returns is not resolved.
- `hovered` and `focused` kept from events start false at mount, and a state named first by a function
  style on a later render was not followed before it.
