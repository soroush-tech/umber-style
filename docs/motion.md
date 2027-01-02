# Motion

After this page you can write an easing as a value (a curve, a spring, a bounce), name the durations and easings of a theme, run keyframes with `animation()`, write a transition or a hover with `transition()` and `on()`, tie an animation to scroll with `scroll()`, `view()` and named timelines, start one when an element comes into view, give a list a stagger, honour reduced motion, compute progress in JavaScript, and say what runs on React Native and what does not yet.

`@umber-style/motion` depends on `@umber-style/core` alone and knows no framework, so one source serves plain JavaScript, React, Vue and React Native. Four optional entries, `@umber-style/motion/react`, `@umber-style/motion/vue`, `@umber-style/motion/react-native` and `@umber-style/motion/react-hybrid`, add the hooks and composables that a component needs ([React and Vue](#react-and-vue), [React Native](#react-native), [Web and mobile](#web-and-mobile-umber-stylemotionreact-hybrid)).

```sh
pnpm add @umber-style/motion
```

This page is the guide. The reference of each API (what it takes, what it does, its examples and limits) is beside its code in `packages/motion/src/`, one `.docs.md` for each page, with a `.demo.mdx` next to it; each section below links to it, and [API at a glance](#api-at-a-glance) lists them.

Every example on this page and on the reference pages is copied from a passing test, which `@umber-style/docs-registry` checks. The examples leave out their imports: each name comes from `@umber-style/motion`, apart from `keyframes`, `ms` and the engine, which come from `@umber-style/core`. Most of them run the keyframes of this one:

```ts
const fade = keyframes({ from: { opacity: 0 }, to: { opacity: 1 } }, { label: 'fade' })
```

## The rule: values, never a `style` attribute

The builders return style objects (`animation()`, `transition()`, `on()`, `viewTimeline()`) or strings (an easing, a timeline). Spread them into a style, as you would any other object. What the engine writes from them is rules, CSS variables and `data-*` attributes: no `style` attribute in markup, on any platform (see [No inline styles](no-inline-styles.md)). A number for a duration or a delay is milliseconds; a string is written as given, so a token (`var(--x)`) or `'0.4s'` works.

## Easing values

An easing is a CSS string: a curve, steps, a `linear()` ramp, or a sampled spring, bounce, wiggle or overshoot. See [Easing values](../packages/motion/src/spring.docs.md).

### Reading and writing the description

`toCss` and `fromCss`: see [Easing values](../packages/motion/src/spring.docs.md).

### Presets

The named easings of the design studio are values: see [Easing presets](../packages/motion/src/easeIn.docs.md).

### Turning an easing round

`reverseEasing`, `mirrorEasing` and `anticipate`: see [Turning an easing round](../packages/motion/src/reverseEasing.docs.md).

## Motion tokens

A number under `motion.duration` in a theme is a duration in milliseconds, and its variable is declared with the unit, so `var()` of it is a valid `<time>`. A string is declared as written, so `motion.easing` holds easing strings. `timeKeys` names other paths whose numbers are durations; it is deprecated and removed in 1.0, so write a duration with `ms()` (`ms(150)` is `'150ms'`, and `150` on React Native) and a bare number under `motion.duration` warns in development. `ms` is not an export of `@umber-style/motion`: it comes from a binding (`@umber-style/react`, `@umber-style/vue`, `@umber-style/react-native`, `@umber-style/react-hybrid`) or from `@umber-style/core`. The tokens page has the rules: [Motion tokens](tokens.md#motion-tokens).

```ts
const theme = {
  motion: {
    duration: { fast: ms(150), slow: ms(400) },
    easing: { standard: cubicBezier(0.2, 0, 0, 1) },
  },
}
const engine = createEngine(theme, { prefix: 'app', cache: createCache({ prefix: 'app' }) })
const { motion } = engine.refs

const style = {
  ...animation({
    keyframes: fade,
    duration: motion.duration.fast,
    easing: motion.easing.standard,
  }),
}
// motion.duration.fast is 'var(--app-motion-duration-fast)', declared as 150ms
```

Such a token is for CSS. On the web `useTheme()` gives the theme's real values, so a duration written with `ms()` is text there (`'150ms'`), and what takes a duration in JavaScript (`animate()` and the function `useAnimate()` returns, `followValue()`, `scrollTo()`, `useLayoutTransition()`) takes a number of milliseconds: write the number for it.

## Keyframes

The steps of an animation are `keyframes` of the engine (`@umber-style/core`, the bindings and `@umber-style/css` export it). The object form (`from`, `to`, percentages) and the array of blocks (`{ offset, easing, composition, ...step }`, which keeps two blocks of one offset apart) are in [Animations and global styles](animations-and-global-styles.md#the-array-of-blocks). `keyframes` returns the name, and `animation()` takes it.

## `animation()` and `animations()`

Keyframes run with the `animation-*` longhands of one or several animations. See [`animation()` and `animations()`](../packages/motion/src/animation.docs.md).

### Two animations that move one element

Two animations that both set `transform` need `composition: 'add'`, or properties of their own: see [the reference](../packages/motion/src/animation.docs.md#two-animations-that-move-one-element).

## `transition()` and `transitions()`

The `transition` shorthand of one or several properties. See [`transition()` and `transitions()`](../packages/motion/src/transition.docs.md).

## A size that pushes content

A rail that narrows or a section that opens changes the space the content around it is laid out in. A `transform` can't do that: it moves and scales what is already laid out. Transition the grid tracks of the parent instead. The layout that changes each frame is the one inside the grid, and a track of `fr` is also how to animate to an `auto` size. The lint rule [`no-layout-animation`](linting.md#no-layout-animation) does not report it. The tracks are a pattern of the web: React Native has no grid, and there the size changes at once while [the layout is animated](#one-source-for-the-web-and-react-native).

A push sidebar changes `grid-template-columns`, and the content column takes the rest:

```tsx
const Shell = styled('div')({
  display: 'grid',
  gridTemplateColumns: '240px 1fr',
  ...transition({ property: 'grid-template-columns', duration: 200 }),
  '&[data-collapsed]': { gridTemplateColumns: '64px 1fr' },
})
const Rail = styled('nav')({ overflow: 'hidden', whiteSpace: 'nowrap' })

function PushSidebar({ isCollapsed = false }) {
  return (
    <Shell data-collapsed={isCollapsed || undefined}>
      <Rail>Navigation</Rail>
      <main>Content</main>
    </Shell>
  )
}
```

A collapse goes from `0fr` to `1fr` in `grid-template-rows`, so the height of the content is not written anywhere. Its child clips what the track does not show (`overflow: hidden`, `min-height: 0`), and `inert` keeps a closed section out of the tab order and the accessibility tree:

```tsx
const Track = styled('div')({
  display: 'grid',
  gridTemplateRows: '0fr',
  ...transition({ property: 'grid-template-rows', duration: 200 }),
  '&[data-open]': { gridTemplateRows: '1fr' },
})
const Clip = styled('div')({ minHeight: 0, overflow: 'hidden' })

function Collapse({ isOpen = false }) {
  return (
    <Track data-open={isOpen || undefined}>
      <Clip inert={!isOpen}>Content of any height</Clip>
    </Track>
  )
}
```

Limits of this pattern:

- It still lays out and paints every frame, inside the grid. What can be done with a `transform` is cheaper.
- A `padding` or a `border` on the clipped child stays visible at `0fr`: put them on an element inside it.
- It was run in Chromium, Firefox and WebKit (`packages/react/src/style/gridTracks.browser.test.tsx`). [Browser and platform support](browser-support.md) states no version for a transition of grid tracks.

### One source for the web and React Native

In a source for both, the `web` part of a style transitions the grid tracks and the `native` part writes the size, which changes at once. [`useLayoutTransition()`](#web-and-mobile-umber-stylemotionreact-hybrid) returns the props that make React Native animate that change of layout, with the duration and easing of motion's values; on the web it returns no props. The example leaves out its imports: `useLayoutTransition` comes from `@umber-style/motion/react-hybrid`, `transition` and `transitions` from `@umber-style/motion`, `styled` from `@umber-style/react-hybrid`, and `Box` and `Label` are a `div` and a `span` on the web, a `View` and a `Text` on React Native. React Native needs the [animated entry](react-native.md#turning-it-on).

```tsx
const DURATION = 200

const Shell = styled(Box)(({ isCollapsed }: { isCollapsed: boolean }) => ({
  web: {
    display: 'grid',
    gridTemplateColumns: isCollapsed ? '64px 1fr' : '240px 1fr',
    ...transition({ property: 'grid-template-columns', duration: DURATION }),
  },
  native: { flexDirection: 'row' },
}))
const Rail = styled(Box)(({ isCollapsed }: { isCollapsed: boolean }) => ({
  overflow: 'hidden',
  native: { width: isCollapsed ? 64 : 240 },
}))
const RailContent = styled(Box)({ web: { whiteSpace: 'nowrap' }, native: { width: 240 } })
const Main = styled(Box)({ native: { flex: 1 } })

function Sidebar({ isCollapsed }: { isCollapsed: boolean }) {
  const layout = useLayoutTransition({ duration: DURATION })
  return (
    <Shell isCollapsed={isCollapsed}>
      <Rail isCollapsed={isCollapsed} {...layout}>
        <RailContent>
          <Label>Navigation</Label>
        </RailContent>
      </Rail>
      <Main {...layout}>
        <Label>Content</Label>
      </Main>
    </Shell>
  )
}

const Track = styled(Box)(({ isOpen }: { isOpen: boolean }) => ({
  web: {
    display: 'grid',
    gridTemplateRows: isOpen ? '1fr' : '0fr',
    visibility: isOpen ? 'visible' : 'hidden',
    ...transitions([
      transition({ property: 'grid-template-rows', duration: DURATION }),
      transition({ property: 'visibility', duration: DURATION }),
    ]),
  },
  native: { height: isOpen ? 'auto' : 0, overflow: 'hidden' },
}))
const Clip = styled(Box)({ web: { minHeight: 0, overflow: 'hidden' } })

function Collapse({ isOpen }: { isOpen: boolean }) {
  const layout = useLayoutTransition({ duration: DURATION })
  return (
    <>
      <Track isOpen={isOpen} aria-hidden={!isOpen} {...layout}>
        <Clip>
          <Label>Content of any height</Label>
        </Clip>
      </Track>
      <Box {...layout}>
        <Label>What follows moves with it</Label>
      </Box>
    </>
  )
}
```

- **Put the props on every element whose frame changes**, not only on the one that gets the new size: the content beside a rail, what follows a collapse, and a parent that grows with it. An element without them jumps.
- A collapse writes `height: 0` closed and `height: 'auto'` open, with `overflow: 'hidden'`. Nothing is measured.
- On the web `visibility` keeps a closed section out of the tab order, as `inert`, which a `View` does not have, does above; on React Native `aria-hidden` hides it from a screen reader.
  `useLayoutTransition()`, its options and its limits, and the `prop` for a component with its own `layout` prop, are on [its reference page](../packages/motion/src/useLayoutTransition.docs.md).

#### A component with its own `layout` prop

See [the reference](../packages/motion/src/useLayoutTransition.docs.md#a-component-with-its-own-layout-prop).

## Timelines

An animation can follow scroll instead of the clock. See [Timelines](../packages/motion/src/scroll.docs.md).

### Named timelines and a parallax

See [the reference](../packages/motion/src/scroll.docs.md#named-timelines-and-a-parallax).

## Triggers

`on(trigger, ...)` returns a style that runs a motion when something happens to the element. See [the reference](../packages/motion/src/on.docs.md#triggers-on-and-toggle).

### Hover, focus and active

A transition to the end values. See [the reference](../packages/motion/src/on.docs.md#hover-focus-and-active).

### `keep`: the transitions the element already has

An option of `on()` that joins the transition lists. See [the reference](../packages/motion/src/on.docs.md#keep-the-transitions-the-element-already-has).

#### `keep` on React Native

It joins nothing there. See [the reference](../packages/motion/src/on.docs.md#keep-on-react-native).

### Toggle

The same under `&[data-on]`. See [the reference](../packages/motion/src/on.docs.md#toggle).

### Enter

An animation that starts when the element scrolls into view. See [the reference](../packages/motion/src/on.docs.md#enter).

#### `observeInView()`

Starts the observer behind `on('enter')` by hand: see [`observeInView()`](../packages/motion/src/observeInView.docs.md).

## The frame loop and `styleValue`

Everything JavaScript drives shares [one frame loop](../packages/motion/src/frame.docs.md), and [`styleValue()`](../packages/motion/src/styleValue.docs.md) is a value that a style reads through a CSS variable.

### Values worked out of others

[`transformValue()` and `mapValue()`](../packages/motion/src/transformValue.docs.md) work a value out of others; [`springValue()` and `followValue()`](../packages/motion/src/springValue.docs.md) follow a target.

## `animate()`

A value, an element or a sequence, run with controls. See [`animate()`](../packages/motion/src/animate.docs.md).

## Drivers

`scrub()`, `pointerValue()`, `scrollVelocityValue()`, `scrollTo()` and `smoothScroll()`: see [Drivers](../packages/motion/src/scrub.docs.md).

## Effects and listeners

Writes to a target ([effects](../packages/motion/src/attrEffect.docs.md)), functions run on what happens to an element ([listeners](../packages/motion/src/hover.docs.md)), and [`scope()`, `delay()`, `pipe()` and `snap()`](../packages/motion/src/scope.docs.md).

## React and Vue

`@umber-style/motion/react` has [the hooks](../packages/motion/src/react.docs.md), and `@umber-style/motion/vue` has [the composables](../packages/motion/src/vue.docs.md), with the same six names.

## Reduced motion

`reduce` is on `animation()` and `on()`. The default, `'end'`, writes a `prefers-reduced-motion: reduce` block after the main declarations that shows the element as it is when its motion is over. A transition is switched off, so the end values apply at once. What the block does to an animation depends on whether the animation holds its end:

| The animation                                                      | Under reduced motion                                                                           |
| ------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------- |
| `fill` `'forwards'` or `'both'`, a whole count                     | runs for no time, once, on the document's clock, and holds the keyframe it would have ended on |
| `fill` `'none'` or `'backwards'` (the default is `'none'`)         | is removed (`animation-name: none`): the element has its own style                             |
| endless (`'infinite'` or `Infinity`), or a count that is not whole | is removed, whatever the fill                                                                  |

The keyframe a held animation ends on follows its `direction` and count: the last one for `normal`, the first for `reverse`; `alternate` ends on the last after an odd count and on the first after an even one, and `alternate-reverse` the other way round. A count of 0 ends where it starts: the first keyframe, or the last for `reverse` and `alternate-reverse`. In a list made by `animations()`, each animation is treated alone: a removed one has `none` in its place of the names and the others land.

`'none'` writes no block, for the author who decides it alone. The main declarations never change, so a browser without the query, or a visitor without the setting, sees no difference. `animation()` and `on()` each keep their block under a key of their own (the same query, the transition's with a space at its end, which the engine writes without), so `{ ...animation(...), ...on('hover', ...) }` keeps both, as two rules of one query.

```ts
const landed = animation({ keyframes: fade, duration: 400, fill: 'both' }) // reduce: 'end'
const removed = animation({ keyframes: fade, duration: 400, iterations: 'infinite' })
const alone = animation({ keyframes: fade, duration: 400, reduce: 'none' }) // no block
```

In a styled component, by default, the functions of props are written in a class after the one of the fixed styles. So with `animation()` in a fixed style and `animationDelay` in a function of props, that delay comes after the reduced-motion block and wins over its `0s`: a visitor who asked for less motion still waits. Keep both in the one function, or give `delay` to `animation()`.

## `stagger()`

The delay of each child of a list, in a line or a grid. See [`stagger()`](../packages/motion/src/stagger.docs.md).

## Calculation for JavaScript

`evaluate`, `progressAt`, `mix`, `interpolate`, `clamp`, `progress` and `wrap`: see [Calculation for JavaScript](../packages/motion/src/evaluate.docs.md).

## React Native

On React Native the engine hands the animation library the values, with the animated entry (`@umber-style/react-native/animated`, see [Animations](react-native.md#animations)). What runs from this package:

- the easings, including the `linear()` ones: a spring, bounce, wiggle or overshoot is turned into the library's `linear(...)` in a longhand, a keyframe step and a transition;
- `keyframes`, `animation()`, `animations()`, `transition()` and `transitions()`;
- `on('hover' | 'focus' | 'active')`, through the binding's state keys (hovered, focused, pressed);
- `on('toggle')`, through an attribute key: the binding reads `&[data-on]` as a state that the prop `data-on` tells, and `useToggle()` gives that prop;
- `on('enter')`, from a `native` part of its style that the web drops: the animation is held at its first keyframe, paused, until the prop `data-umber-in-view` is set, which `useInView` does when the element is in view of its scroll view (with `repeat`, there is no animation until then, so each entry starts it again);
- `scroll()` and `view()` timelines and their ranges, as a value: `useTimelineProgress` gives the progress of the animation as a shared value;
- `stagger()`, which is plain numbers;
- reduced motion: the entry follows the system setting, and the `prefers-reduced-motion` block is a media key the binding evaluates.

`@umber-style/motion/react-native` is the entry of the hooks, with the names of [`motion/react`](#react-and-vue): see [React Native hooks](../packages/motion/src/react-native.docs.md).

What is web only, and dropped with a development warning that says so: named timelines (`viewTimeline`, `scrollTimeline`, `timelineScope`) and `animation-timeline` and `animation-range` as style keys. A timeline in a style does not run on React Native; the value does. The rest of what the library runs and what it drops is in [React Native](react-native.md#animations), and the attribute keys that run the triggers in [Triggers: toggle and enter](react-native.md#triggers-toggle-and-enter).

## Web and mobile: `@umber-style/motion/react-hybrid`

One shape of each hook for the web and React Native, for a source that both share: see [Web and mobile hooks](../packages/motion/src/react-hybrid.docs.md).

## What a tool that writes this code can rely on

A design tool that writes this code, and reads it back, can rely on four things:

- The arguments of a builder are literals, tokens of the theme, or a `keyframes` value from the same file.
- `stagger(...)(index, count)` given as `animationDelay` after `...animation(...)` is a supported form: the number replaces the delay of the animation and is written in milliseconds ([the example](../packages/motion/src/stagger.docs.md#examples)).
- A `keyframes` label is kept verbatim and is unique in its file.
- The name is `<label>-<hash>` with a hash that has no `-`, so the label is what comes before the last `-`:

```ts
const name = keyframes({ from: { opacity: 0 }, to: { opacity: 1 } }, { label: 'hero-in' })
const label = name.slice(0, name.lastIndexOf('-')) // 'hero-in'
```

## API at a glance

Each page is beside its code and ends with its own limits.

<!-- readme:motion-api start -->

| Export                                                                                          | What it is                                                                                                                                                                                                         |
| ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `cubicBezier`, `steps`, `linear`, `hold`                                                        | Easing values with a CSS spelling of their own, as CSS strings: [reference](../packages/motion/src/spring.docs.md)                                                                                                 |
| `spring`, `bounce`, `wiggle`, `overshoot`                                                       | Physics easings, sampled into a `linear()` ramp: [reference](../packages/motion/src/spring.docs.md)                                                                                                                |
| `easeIn`, `easeOut`, `quadIn`, ..., `springs`, `bounces`, `wiggles`, `overshoots`               | The design studio's named easings as values: [reference](../packages/motion/src/easeIn.docs.md)                                                                                                                    |
| `reverseEasing`, `mirrorEasing`, `anticipate`                                                   | An easing played backwards, an in-easing made in-out, the curve that pulls back first: [reference](../packages/motion/src/reverseEasing.docs.md)                                                                   |
| `toCss`, `fromCss`, `evaluate`                                                                  | An easing description to CSS and back, and its progress at a time: [reference](../packages/motion/src/spring.docs.md)                                                                                              |
| `animation`, `animations`                                                                       | The `animation-*` longhands of one or several animations, with a reduced-motion block: [reference](../packages/motion/src/animation.docs.md)                                                                       |
| `transition`, `transitions`                                                                     | The `transition` shorthand of one or several properties: [reference](../packages/motion/src/transition.docs.md)                                                                                                    |
| `scroll`, `view`, `viewTimeline`, `scrollTimeline`, `timelineScope`                             | Anonymous and named timelines for scroll-driven animation: [reference](../packages/motion/src/scroll.docs.md)                                                                                                      |
| `on`, `toggle`, `observeInView`                                                                 | Triggers: hover, focus, active, toggle and enter, and the in-view observer: [reference](../packages/motion/src/on.docs.md)                                                                                         |
| `stagger`                                                                                       | The delay of each child of a list, in a line or a grid: [reference](../packages/motion/src/stagger.docs.md)                                                                                                        |
| `progressAt`, `mix`, `interpolate`, `clamp`, `progress`, `wrap`                                 | The timing model and the mixing of values, for JavaScript: [reference](../packages/motion/src/evaluate.docs.md)                                                                                                    |
| `frame`, `cancelFrame`, `frameData`, `time`, `startManualClock`                                 | The shared frame loop, its timestamps and the manual clock for tests: [reference](../packages/motion/src/frame.docs.md)                                                                                            |
| `styleValue`                                                                                    | A number a style reads through a CSS variable, changed in place: [reference](../packages/motion/src/styleValue.docs.md)                                                                                            |
| `transformValue`, `mapValue`                                                                    | A value worked out of other values, once per frame: [reference](../packages/motion/src/transformValue.docs.md)                                                                                                     |
| `springValue`, `followValue`                                                                    | A value that follows a target with a spring or a transition: [reference](../packages/motion/src/springValue.docs.md)                                                                                               |
| `animate`                                                                                       | A value, an element or a sequence, run with controls: [reference](../packages/motion/src/animate.docs.md)                                                                                                          |
| `scrub`                                                                                         | An animation paused and put where a value from 0 to 1 says, by its delay: [reference](../packages/motion/src/scrub.docs.md)                                                                                        |
| `pointerValue`, `scrollVelocityValue`                                                           | A value of where the pointer is in a box, and of how fast the page scrolls: [reference](../packages/motion/src/scrub.docs.md)                                                                                      |
| `scrollTo`, `smoothScroll`                                                                      | A scroll to a target with easing and controls, and an optional smooth wheel scroll: [reference](../packages/motion/src/scrub.docs.md)                                                                              |
| `attrEffect`, `propEffect`, `createEffect`                                                      | Attributes and properties written from values on the frame loop, and your own effect: [reference](../packages/motion/src/attrEffect.docs.md)                                                                       |
| `hover`, `press`, `inView`, `scrollInfo`, `resize`                                              | Listeners for the pointer, a press, the view, the scroll and the size, with cleanups: [reference](../packages/motion/src/hover.docs.md)                                                                            |
| `scope`, `delay`, `pipe`, `snap`                                                                | One stop for everything made in a function, a frame-loop delay, composition, snapping: [reference](../packages/motion/src/scope.docs.md)                                                                           |
| `useMotionValue`, `useSpringValue`, `useTransformValue`, `useInView`, `useToggle`, `useAnimate` | The hooks of `@umber-style/motion/react` and the composables of `@umber-style/motion/vue`: [React](../packages/motion/src/react.docs.md), [Vue](../packages/motion/src/vue.docs.md)                                |
| `useScrollProgress`, `useTimelineProgress`                                                      | With the six above, the hooks of `@umber-style/motion/react-native` (see [React Native](#react-native)): [reference](../packages/motion/src/react-native.docs.md)                                                  |
| `useLayoutTransition`                                                                           | A change of layout animated on React Native, no props on the web: of `/react-native`, `/react-hybrid` and their `/layout`: [reference](../packages/motion/src/useLayoutTransition.docs.md)                         |
| The names of the three rows above                                                               | One shape of each for the web and React Native: `@umber-style/motion/react-hybrid` (see [Web and mobile](#web-and-mobile-umber-stylemotionreact-hybrid)): [reference](../packages/motion/src/react-hybrid.docs.md) |

<!-- readme:motion-api end -->

## Limits

Each reference page ends with the limits of its API. These are of no one page:

<!-- readme:motion-limits start -->

- A duration token written with `ms()` is text in `useTheme()` on the web, so what takes a duration in JavaScript cannot take it ([Motion tokens](#motion-tokens)).
- React Native keeps one step for an offset, so two keyframe blocks at one offset reach it as one: the later easing applies to both. The web keeps each block's easing for its own properties.
- A custom `timeKeys` is an option of the style, not of the theme, so it does not cross from a server component to the browser (see [What crosses to the browser](server-rendering.md#what-crosses-to-the-browser)).
- A duration token registered with `registered: true` infers `<number>` from its number, so the `@property` rule does not type it as a time. See [Animating tokens](tokens.md#animating-tokens). This was not checked in a browser.
- `useLayoutTransition()` was checked with the animation library's mock only, not on a device or a simulator; see [its limits](../packages/motion/src/useLayoutTransition.docs.md#limits).

<!-- readme:motion-limits end -->
