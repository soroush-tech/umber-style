# Motion

After this page you can write an easing as a value (a curve, a spring, a bounce), name the durations and easings of a theme, run keyframes with `animation()`, write a transition or a hover with `transition()` and `on()`, tie an animation to scroll with `scroll()`, `view()` and named timelines, start one when an element comes into view, give a list a stagger, honour reduced motion, compute progress in JavaScript, and say what runs on React Native and what does not yet.

`@umber-style/motion` depends on `@umber-style/core` alone and knows no framework, so one source serves plain JavaScript, React, Vue and React Native. Four optional entries, `@umber-style/motion/react`, `@umber-style/motion/vue`, `@umber-style/motion/react-native` and `@umber-style/motion/react-hybrid`, add the hooks and composables that a component needs ([React and Vue](#react-and-vue), [React Native](#react-native), [Web and mobile](#web-and-mobile-umber-stylemotionreact-hybrid)).

```sh
pnpm add @umber-style/motion
```

Every example on this page is copied from a region of `packages/motion/src/motion.docs.test.ts` (the ones of `animate()` from `packages/motion/src/animate.test.ts`, the ones of the drivers from `packages/motion/src/drivers.docs.test.ts`, the ones of the effects and listeners from `packages/motion/src/effects.docs.test.ts`), which runs it and checks the text it makes; the React example of the stagger is from `packages/umber-style/readme-examples/motion.react.test.tsx`, the shared one of [A size that pushes content](#a-size-that-pushes-content) from `packages/react-hybrid/src/motionHybrid.test.tsx`, and the other ones of that section and of [React and Vue](#react-and-vue) from `packages/motion/src/react.docs.test.tsx` and `packages/motion/src/vue.docs.test.ts`. The examples leave out their imports: each name comes from `@umber-style/motion`, apart from `keyframes`, `ms` and the engine, which come from `@umber-style/core`. Most of them run the keyframes of this one:

```ts
const fade = keyframes({ from: { opacity: 0 }, to: { opacity: 1 } }, { label: 'fade' })
```

## The rule: values, never a `style` attribute

The builders return style objects (`animation()`, `transition()`, `on()`, `viewTimeline()`) or strings (an easing, a timeline). Spread them into a style, as you would any other object. What the engine writes from them is rules, CSS variables and `data-*` attributes: no `style` attribute in markup, on any platform (see [No inline styles](no-inline-styles.md)). A number for a duration or a delay is milliseconds; a string is written as given, so a token (`var(--x)`) or `'0.4s'` works.

## Easing values

An easing is a CSS string: the value of `animation-timing-function` or `transition-timing-function`. It is not an object and not a function, so it goes into a style as it is, the class cache writes it into a rule unchanged, and a test compares it as text.

```ts
const standard = cubicBezier(0.2, 0, 0, 1) // 'cubic-bezier(0.2, 0, 0, 1)'
const quarters = steps(4) // 'steps(4, jump-end)'
const flat = hold // 'steps(1, end)': the value of a keyframe until the next one
const ramp = linear([0, { value: 0.8, at: 0.5 }, 1]) // a linear() ramp
const settle = spring({ stiffness: 170, damping: 26, mass: 1 }) // sampled into a linear() ramp
const drop = bounce({ bounces: 3, damping: 35, mass: 1 })
const shake = wiggle({ wiggles: 3, damping: 20, mass: 1 })
const past = overshoot({ damping: 20, mass: 1 })
```

There are eight kinds. Four have a CSS spelling of their own: `cubicBezier`, `steps`, `linear` and `hold`. Four are physics (`spring`, `bounce`, `wiggle`, `overshoot`): the curve is sampled into a `linear()` ramp, so a browser needs no script to play it. An easing has no duration of its own: the length of the animation is the duration, and the physics numbers shape the curve inside it. The same call returns the same string, so the sampling is done once.

```ts
const style = {
  animationName: fade,
  animationDuration: 600,
  animationTimingFunction: spring({ stiffness: 170, damping: 26, mass: 1 }),
}
```

### Reading and writing the description

`toCss` writes the description of an easing (the shape the design studio stores: a `kind` tag and camelCase fields) as CSS, and `fromCss` reads CSS back. Text that is not an easing gives `undefined`: a refusal is a value, not an exception.

```ts
toCss({ kind: 'bezier', x1: 0.2, y1: 0, x2: 0, y2: 1 }) // 'cubic-bezier(0.2, 0, 0, 1)'
fromCss('ease-in') // { kind: 'bezier', x1: 0.42, y1: 0, x2: 1, y2: 1 }
fromCss('steps(1, jump-end)') // { kind: 'hold' }
fromCss('wobble') // undefined: a refusal is a value, not an exception
```

### Presets

The easings the design studio offers by name are values here, and each is the same text the studio writes: `easeIn`, `easeOut`, `easeInOut`, the three `back` ones (`easeInBack`, `easeOutBack`, `easeInOutBack`), and seven families (`sine`, `quad`, `cubic`, `quart`, `quint`, `expo`, `circ`) each with `In`, `Out`, `InOut` and `OutIn` (`sineIn`, ..., `circOutIn`). The physics presets are frozen groups: `springs` (`slow`, `gentle`, `quick`, `bouncy`, `heavy`, `drop`, `glide`, `snap`, `lazy`, `elastic`), `bounces`, `wiggles` and `overshoots`. A ramp is sampled the first time it is read, so importing the package costs nothing for the ones an app never uses.

```ts
const presets = [
  easeOut, // 'cubic-bezier(0, 0, 0.58, 1)'
  quadIn, // one of the seven families: sine, quad, cubic, quart, quint, expo, circ
  springs.gentle, // a frozen group by kind: springs, bounces, wiggles, overshoots
  bounces.firm,
]
```

### Turning an easing round

`reverseEasing` plays an easing backwards, `mirrorEasing` makes an in-easing in-out, and `anticipate` is the curve that pulls back before it goes. A bezier reversed stays a bezier; any other easing is sampled into a `linear()` ramp. Text that is not an easing throws a `RangeError`.

```ts
const backwards = reverseEasing(cubicBezier(0.2, 0, 0, 1)) // 'cubic-bezier(1, 0, 0.8, 1)': a bezier stays a bezier
const inOut = mirrorEasing(quadIn) // an in-easing made in-out, sampled into a linear() ramp
const pullBack = anticipate // pulls back first, then overshoots in
```

## Motion tokens

A number under `motion.duration` in a theme is a duration in milliseconds, and its variable is declared with the unit, so `var()` of it is a valid `<time>`. A string is declared as written, so `motion.easing` holds easing strings. `timeKeys` names other paths whose numbers are durations; it is deprecated and removed in 1.0, so write a duration with `ms()` (`ms(150)` is `'150ms'`, and `150` on React Native) and a bare number under `motion.duration` warns in development. `ms` is not an export of `@umber-style/motion`: it comes from a binding (`@umber-style/react`, `@umber-style/vue`, `@umber-style/react-native`, `umber-style/react-hybrid`) or from `@umber-style/core`. The tokens page has the rules: [Motion tokens](tokens.md#motion-tokens).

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

`animation()` returns the `animation-*` longhands of one animation as a style object, in the order the design studio writes them. The defaults are the studio's: easing `linear`, delay 0, one iteration, direction `normal`, fill `none`, the document's timeline, range `normal` to `normal`. `animationComposition` is written only when it is not `replace`.

```ts
const appear = animation({
  keyframes: fade, // the name keyframes() returned
  duration: 400, // milliseconds; a token or '0.4s' is written as it is
  easing: easeOut, // the default easing of each keyframe
  fill: 'both',
})
```

The text it writes:

```text
@keyframes fade-1acbpvw{0%{opacity:0;}100%{opacity:1;}}
&{animation-name:fade-1acbpvw;animation-duration:400ms;animation-timing-function:cubic-bezier(0, 0, 0.58, 1);animation-delay:0ms;animation-iteration-count:1;animation-direction:normal;animation-fill-mode:both;animation-timeline:auto;animation-range-start:normal;animation-range-end:normal;}
@media (prefers-reduced-motion: reduce){&{animation-duration:0s;animation-delay:0s;animation-iteration-count:1;animation-direction:normal;animation-fill-mode:both;animation-timeline:auto;}}
```

(`&` stands for the class the engine makes.) The options are `keyframes`, `duration`, `easing`, `delay`, `iterations` (a number or `'infinite'`), `direction`, `fill`, `composition`, `timeline`, `range` and `reduce`.

- **`easing` is the default easing of each keyframe**, not a curve over the whole effect: CSS has no effect-wide easing, and the `easing` of a keyframe block wins over it.
- **The duration is required on the document's timeline**, and a call without it is a type error (and a `TypeError` in plain JavaScript). On `scroll()`, `view()` or a named timeline, the timeline sets the pace, so the duration defaults to `auto`.
- A timeline name or a range that CSS would not take throws a `TypeError`.
- `iterations: Infinity` is written as `infinite`. A count that is negative or `NaN` throws a `RangeError`; zero and a count that is not whole are written as given.

`animations()` joins several into the comma lists CSS takes for more than one animation. When one has a composition and another does not, the other counts as `replace`, so the lists stay the same length.

It takes what `animation()` or `animations()` returned. An [`on('enter')`](#enter) result is refused, by the types and with a `TypeError`, since its trigger would be lost: to start several animations when the element comes into view, give the list to the trigger, `on('enter', animations([a, b]), options)`, and one trigger covers them all. One animation on load and another on enter on the same element cannot be written.

```ts
const both = animations([appear, animation({ keyframes: fade, duration: 'var(--d)', delay: 100 })])
// each longhand becomes a comma list: animationName 'fade-1acbpvw, fade-1acbpvw'
```

A longhand written over the result replaces its whole list, and CSS repeats a list shorter than the list of names, so one `animationDelay` after `animations()` applies to every animation, and the delays of the parts are gone:

```ts
const late = { ...both, animationDelay: 200 } // both animations start after 200ms
```

### Two animations that move one element

Two rules, or two animations, that both set `transform` do not add up: the later one replaces the earlier. There are two ways to have both.

**Add the later one to the one under it.** `composition: 'add'` appends the `transform` of an animation to what is under it, so a skew and a move, each with its own duration and easing, both show:

```ts
const lean = keyframes(
  { from: { transform: 'skewX(0deg)' }, to: { transform: 'skewX(15deg)' } },
  { label: 'lean' }
)
const drop = keyframes(
  { from: { transform: 'translateY(0px)' }, to: { transform: 'translateY(50px)' } },
  { label: 'drop' }
)
const leanAndDrop = animations([
  animation({ keyframes: lean, duration: 400, easing: easeOut }),
  // Appended to the transform under it, the skew, and not written over it.
  animation({ keyframes: drop, duration: 900, easing: easeInOut, composition: 'add' }),
])
```

The text it writes:

```text
@keyframes lean-dr2pkg{0%{transform:skewX(0deg);}100%{transform:skewX(15deg);}}
@keyframes drop-13htow8{0%{transform:translateY(0px);}100%{transform:translateY(50px);}}
&{animation-name:lean-dr2pkg, drop-13htow8;animation-duration:400ms, 900ms;animation-timing-function:cubic-bezier(0, 0, 0.58, 1), cubic-bezier(0.42, 0, 0.58, 1);animation-delay:0ms, 0ms;animation-iteration-count:1, 1;animation-direction:normal, normal;animation-fill-mode:none, none;animation-timeline:auto, auto;animation-range-start:normal, normal;animation-range-end:normal, normal;animation-composition:replace, add;}
@media (prefers-reduced-motion: reduce){&{animation-name:none, none;}}
```

Only the later animation has a composition, so `animations()` writes `replace` for the other and the list has one item for each animation: `animation-composition:replace, add`. The first one, being `replace`, still replaces a `transform` of the element's own style.

The transforms apply in the order of the list, here `skewX()` and then `translateY()`, and for most pairs the order changes the result: `skewX()` then `translateY()` moves the element sideways as well as down, and `translateY()` then `skewX()` moves it down only. (`skewX()` and `translateX()` are a pair that gives the same result either way.)

**Use properties of their own.** `translate`, `rotate` and `scale` are properties apart from `transform`, so two animations that set different ones do not meet, and neither needs a composition:

```ts
const shift = keyframes(
  { from: { translate: '0px 0px' }, to: { translate: '0px 50px' } },
  { label: 'shift' }
)
const turning = keyframes(
  { from: { rotate: '0deg' }, to: { rotate: '90deg' } },
  { label: 'turning' }
)
const shiftAndTurn = animations([
  animation({ keyframes: shift, duration: 900, easing: easeInOut }),
  animation({ keyframes: turning, duration: 400, easing: easeOut }),
])
```

The text it writes:

```text
@keyframes shift-1y8ovca{0%{translate:0px 0px;}100%{translate:0px 50px;}}
@keyframes turning-15i9957{0%{rotate:0deg;}100%{rotate:90deg;}}
&{animation-name:shift-1y8ovca, turning-15i9957;animation-duration:900ms, 400ms;animation-timing-function:cubic-bezier(0.42, 0, 0.58, 1), cubic-bezier(0, 0, 0.58, 1);animation-delay:0ms, 0ms;animation-iteration-count:1, 1;animation-direction:normal, normal;animation-fill-mode:none, none;animation-timeline:auto, auto;animation-range-start:normal, normal;animation-range-end:normal, normal;}
@media (prefers-reduced-motion: reduce){&{animation-name:none, none;}}
```

The order of the list does not set the order of these: CSS applies `translate`, then `rotate`, then `scale`, then `transform`. There is no such property for a skew, so a skew goes through `transform`, and two animations that both need it use `composition: 'add'`.

Limits of both:

- The CSS that is written is checked, in a unit test. That a browser composes it, and the order it applies it in, is not: the browser tier of this package has no test of composition.
- React Native has no composition: [React Native](react-native.md#what-runs-on-both-platforms) lists `animation-composition` as web-only, and the `composition` of a keyframe block is ignored with a development warning. `translate`, `rotate` and `scale` are not properties the animation library animates there, so a step drops them with a development warning; write them inside `transform`.

## `transition()` and `transitions()`

`transition()` returns the `transition` shorthand as a style object, and `transitions()` joins several into one list. The order is fixed, `<property> <duration> <easing> [<delay>] [allow-discrete]`, so the two times cannot be mistaken for each other. The property defaults to `all` and the easing to `ease`; the duration is required, since a transition with no duration does not run. The delay is left out when it is 0.

```ts
const one = transition({ property: 'opacity', duration: 300 })
// { transition: 'opacity 300ms ease' }
const list = transitions([
  transition({ property: 'opacity', duration: 300 }),
  transition({ property: 'transform', duration: 200, easing: easeOut, delay: 50 }),
])
// { transition: 'opacity 300ms ease, transform 200ms cubic-bezier(0, 0, 0.58, 1) 50ms' }
```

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
- It was run in Chromium only (`packages/react/src/style/gridTracks.browser.test.tsx`). [Browser and platform support](browser-support.md) states no version for a transition of grid tracks.

### One source for the web and React Native

In a source for both, the `web` part of a style transitions the grid tracks and the `native` part writes the size, which changes at once. [`useLayoutTransition()`](#web-and-mobile-umber-stylemotionreact-hybrid) returns the props that make React Native animate that change of layout, with the duration and easing of motion's values; on the web it returns no props. The example leaves out its imports: `useLayoutTransition` comes from `@umber-style/motion/react-hybrid`, `transition` and `transitions` from `@umber-style/motion`, `styled` from `umber-style/react-hybrid`, and `Box` and `Label` are a `div` and a `span` on the web, a `View` and a `Text` on React Native. React Native needs the [animated entry](react-native.md#turning-it-on).

The hook takes its layout transition from the animation driver the app configured, `configure({ animated })` or `createStyle(theme, { animated })` with `animated` of `@umber-style/react-native/animated`, and returns no props when there is none. Configure it before the first component that calls the hook renders.

A library, or an app that may not have `react-native-reanimated`, imports the hook from its own subpath: `@umber-style/motion/react-hybrid/layout` (shared source) or `@umber-style/motion/react-native/layout`. Neither loads the animation library. The `react-hybrid` and `react-native` entries export the same hook, but their other hooks import `react-native-reanimated` and `react-native-worklets` at load, so those entries need both installed.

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
- `easing` is any easing value or CSS text (default `ease`, as `transition()` writes), and a spring, bounce, wiggle or overshoot runs the web's curve over `duration`. A changed `duration`, `easing` or `delay` gives a new transition, which the library takes at that update; the same values give the same object, an `easing` object written again in a render included. The web reads none of the options, its timing is the `transition` of the style.
- On the web build of a React Native app, where the props are given too, a cubic-bezier easing runs with its curve: `cubic-bezier()`, a bezier description, `ease` (the default), `ease-in`, `ease-out`, `ease-in-out` and `linear`.
- A component for which the animation is optional, such as one a library ships, passes `isOptional: true`: with no driver to run it, nothing is warned about, and the size changes at once. `useLayoutTransition({ duration: 200, isOptional: true })`.
- A component with a `layout` prop of its own takes the value under another name, `prop: 'layoutTransition'`, and the element is still given it as `layout`. See below.
- **Reduced motion** is left to the animation library: its layout transitions follow the system setting by default, and the hook changes nothing about it. In the source of react-native-reanimated 4.8.1 the setting is read once, when the library loads, and its `<ReducedMotionConfig>` can overwrite it while the app runs. A driver written by hand decides for itself. This was read in the source, not seen on a device or a simulator.

#### A component with its own `layout` prop

The hook returns `{ layout }`, which would replace a `layout` prop that means something else to a component, such as the frame of a page. With the option `prop` the value comes under that name instead. Here `Box` is a `div` on the web and a `View` on React Native:

```tsx
const Flex = styled(Box)(({ layout }: { layout?: 'page' }) => ({
  native: { flex: layout === 'page' ? 1 : 0 },
}))

function Panel() {
  const transition = useLayoutTransition({ duration: 200, prop: 'layoutTransition' })
  return <Flex layout="page" {...transition} />
}
```

- On React Native the styled component whose element is a built-in component (`View`, `Text`, `Pressable` and the rest) or an animated one of the library gives that element the value as `layout`. The `layout` prop is still what the styles read, and no `shouldForwardProp` has to let the new name through.
- A styled component over a component of your own passes the value on under its name, so that component's `layout` prop arrives as it was. It animates when that component spreads the props it does not read onto a styled built-in component.
- A third-party native component, and `SafeAreaView`, count as components of your own: under another name they are not animated. Give them the default name.
- On the web the hook returns no props, under any name.

Limits of `useLayoutTransition()`:

- It was checked with the animation library's mock only, which runs no layout animation: it has not been seen on a device or a simulator.
- It animates the position and size of the elements that get the props, and nothing else: not their children, which take their final layout at once (text wraps again immediately), and not colours or other properties. It animates any change of that frame (a rotation, the keyboard, new content), not only the one you toggle.
- Entering and exiting animations are not part of it: an element that mounts or unmounts appears or goes at once.
- On the web build of a React Native app every other easing (`steps()`, `linear()`, spring, bounce, wiggle, overshoot) runs linear, and react-native-reanimated warns that it does not support it there. The library moves the element with `translate` and `scale` there, so its children stretch during the move. The curve reaches it through two properties it reads and does not document, checked in 4.9.0 only. This was read in the source, not run in a browser.
- It needs a styled component of a styling with the animated entry, or an animated component of the library. With no driver configured the hook returns no props, the size changes at once, and a development warning says so once (unless `isOptional`); a component that first renders before the driver is configured gets none until its options change or it mounts again. A plain `View` or a sheet entry does nothing with the props, and a `shouldForwardProp` that drops `layout` drops the transition (`@umber-style/is-prop-valid/react-native` keeps it).
- `styled(Animated.View)` and the library's other animated components are given `layout` as they are; a component you made animated yourself is wrapped a second time.
- A change of the system's reduced motion setting while the app runs reaches this hook after a restart (read from the library's source, not seen on a device), where `animation` and `transition` follow it at once.
- The type of `layout` depends on where the hook comes from. `@umber-style/motion/react-native` gives the library's type, so its own animated components take it. `@umber-style/motion/react-native/layout` (`NativeLayoutTransition`) and both `react-hybrid` entries (`HybridLayoutTransition`) give an opaque type: it is spread on an element of the styling, and TypeScript does not take it as the `layout` of the library's own animated components, or of `styled` over one. The `/layout` subpaths type-check without the animation library.

## Timelines

An animation can follow scroll instead of the clock. `scroll()` and `view()` make the anonymous timelines `animation({ timeline })` takes. The defaults are left out of the text: `scroll()` is `scroll(nearest block)`, `view()` is `view(block auto)`.

`scroll({ source, axis })` follows the scroll position of a scroller (`'nearest'`, `'root'` or `'self'`):

```ts
const progressBar = animation({
  keyframes: fade,
  timeline: scroll({ source: 'root' }), // 'scroll(root)'; the timeline sets the pace
  fill: 'both',
})
```

`view({ axis, inset })` follows how much of the element is visible in its scroller, and `range` picks the part of that timeline the animation plays over. A range end is `'normal'`, a percentage, or one of the six names (`cover`, `contain`, `entry`, `exit`, `entry-crossing`, `exit-crossing`) with a percentage. The range is written as the two longhands, `animation-range-start` and `animation-range-end`.

```ts
const reveal = animation({
  keyframes: fade,
  timeline: view(), // 'view()': the element's own visibility in its scroller
  range: { start: 'entry 0%', end: 'cover 40%' },
  fill: 'both',
})
```

### Named timelines and a parallax

An element can run over a timeline that belongs to another element. `viewTimeline(name)` names the view timeline of its subject, `scrollTimeline(name)` names the scroll timeline of a scroller, and `timelineScope(...names)` goes on a common ancestor so that its descendants and their siblings can use the names. A name is a dashed identifier (`--section`), checked at run time: text such as `--a; color: red` throws a `TypeError`.

```ts
const section = {
  ...viewTimeline('--section'), // on the subject: { viewTimelineName: '--section' }
}
const page = { ...timelineScope('--section') } // on a common ancestor
// The heading is not inside the section, but its parallax follows the section's scroll.
const heading = animation({
  keyframes: fade,
  timeline: '--section',
  range: { start: 'cover 0%', end: 'cover 100%' },
  fill: 'both',
})
```

Spread `section` into the style of the section, `page` into the style of their common ancestor, and `heading` into the style of the heading: its parallax follows the section's scroll.

## Triggers

`on(trigger, ...)` returns a style that runs a motion when something happens to the element. In every form, the element's own style is the start and the values you give are the end.

### Hover, focus and active

`on('hover' | 'focus' | 'active', values, { duration, easing, delay, reduce })` is a transition to the end values, under the engine's state keys: on the web they compile to `&:hover`, `&:focus-visible` and `&:active`, and React Native follows the same keys through its states, so it runs there too. The `transition` list has one entry for each property of `values`.

```ts
const button = {
  opacity: 0.8,
  ...on('hover', { opacity: 1, backgroundColor: 'red' }, { duration: 200 }),
}
```

`values` takes properties with a single value; a block nested inside it is not a transition and is not supported.

A name that is not a trigger throws a `TypeError` in every build. The pressed state is `'active'`.

Without [`keep`](#keep-the-transitions-the-element-already-has), two states on one element need one `transition` list. Each `on()` writes its own `transition`, so of two spread into one object (or given to `css()` or `styled` as a list) only the last is kept, and the first state changes at once. Join them with [`transitions()`](#transition-and-transitions), after both:

```ts
const hover = on('hover', { opacity: 1 }, { duration: 200 })
const active = on('active', { transform: 'scale(0.96)' }, { duration: 100 })
// Each on() writes its own `transition`, so the list of both goes last.
const button = { opacity: 0.8, ...hover, ...active, ...transitions([hover, active]) }
```

The text it writes:

```text
&{opacity:0.8;transition:opacity 200ms ease, transform 100ms ease;}
&:hover{opacity:1;}
@media (prefers-reduced-motion: reduce){&{transition:none;}}
&:active{transform:scale(0.96);}
```

- When both states change one property, the list has it twice and the last one wins, so a state cannot have a duration, easing or delay of its own for that property.
- The reduced-motion block is `transition: none` for the whole element: one result with `reduce: 'end'` turns the transitions of the other off under reduced motion too, even where that one has `reduce: 'none'`.

### `keep`: the transitions the element already has

`transition` is one property in CSS: a later rule replaces it, and no syntax adds to it. So a hover added to a component that has a transition of its own, in its `style` for example, takes that transition away. With `keep`, the engine joins the lists where the two styles meet. It is an option of `on('hover' | 'focus' | 'active' | 'toggle')`; the lists are joined on the web ([React Native](#keep-on-react-native) does not join). This is its first version, in 0.25.0: an earlier version ignores the option and replaces the transition, with no error.

```ts
// The style of a component, with a transition of its own.
const button = {
  opacity: 0.8,
  transition: 'color 90ms linear',
  '&:hover': { color: 'red' },
}
// Added to one button: <Button style={hover} />
const hover = on('hover', { opacity: 1 }, { duration: 400, keep: true })
```

The text of the two together:

```text
&{opacity:0.8;transition:color 90ms linear, opacity 400ms ease;}
@media (prefers-reduced-motion: reduce){&{transition:color 90ms linear, opacity 0s;}}
&:hover{color:red;}
&:hover{opacity:1;}
```

`keep: true` keeps every transition. A list keeps what it names and drops the rest:

| An item of the list                             | What is written for it                                                              |
| ----------------------------------------------- | ----------------------------------------------------------------------------------- |
| A property (`'color'`, `'backgroundColor'`)     | The element's own transition of that property; one from `all` where it has no other |
| A full transition (`'left 0.2s ease 0s'`)       | The text, as given (`allow-discrete` too)                                           |
| What `transition()` or `transitions()` returned | Its transitions, with their timing                                                  |
| What `on()` for another state returned          | Its transitions, with their timing and their `reduce`                               |

Anything else, an `on('enter')` result too, is a `TypeError`. `on('enter')` takes no `keep`: it runs an animation.

A property that `on()` names is listed once, with the timing of `on()`. Several results with `keep` on one element need no `transitions()`: each adds its own, and what any of them keeps is kept. Where two states change one property, the element at rest has the timing of the weaker state (`toggle`, then `hover`, `focus`, `active`), and the stronger state has its own:

```ts
const fade = transition({ property: 'background-color', duration: 250 })
const soft = on('hover', { opacity: 0.8 }, { duration: 200, keep: ['color', fade] })
const press = on('active', { opacity: 0.4 }, { duration: 80, keep: ['color'] })
```

Over an element with `transition: 'color 90ms, width 1s'`, the text is:

```text
&{transition:background-color 250ms ease, color 90ms, opacity 200ms ease;}
@media (prefers-reduced-motion: reduce){&{transition:background-color 250ms ease, color 90ms, opacity 0s;}}
&:hover{opacity:0.8;}
&:active{opacity:0.4;transition:background-color 250ms ease, color 90ms, opacity 80ms ease;}
@media (prefers-reduced-motion: reduce){&:active{transition:background-color 250ms ease, color 90ms, opacity 0s;}}
```

**What a component does to take part:**

- It writes its transition as the `transition` shorthand, in its own style (or in a `style` or `styled(Component)` over it). Longhands (`transitionProperty`, `transitionDuration`) are not read, and development warns.
- It writes its reduced-motion rule in the same style. A list it has in a state (`&:hover`), at a screen size or in its reduced-motion rule is joined there too.
- It gives the `style` or `className` it receives to the element that has the transition.

**Reduced motion.** Each entry keeps its own rule. Where the element has a list, the list under reduced motion is the one of the element's reduced-motion rule (its list itself where it has no such rule), then `<property> 0s` for each new entry, or the entry with its timing for `reduce: 'none'`. A property name or a full transition in `keep` does not override the element's reduced-motion rule. Where the engine holds no list, as for a component with plain CSS of its own, the new entries are written under `prefers-reduced-motion: no-preference` only, so a reduced-motion rule from outside stays; `reduce: 'none'` entries are written for everyone.

**Names that are not there.** A property in `keep` that the element has no transition for writes nothing, and development warns. A style compiled by itself, before it reaches an element, says nothing.

**Top level only.** A result with `keep` has no `transition` key of its own for the web: it holds a value that the engine composes, and only at the top level of a style object. Spread it (`{ ...hover }`) or give it as the style. Nested (`{ '&:hover': on(..., { keep: true }) }`) it writes no transition, and development reports it. Its type is `KeptOnStyle` (`KeptToggleOnStyle`), which `transitions()` does not take.

**Cost.** A component that composes pays about 2.1 to 2.4 times a plain `style` object per render, 1.3 times with the style memo; a component that does not pays nothing (measured in the core, [A value that composes](plain-javascript.md#a-value-that-composes)).

#### `keep` on React Native

In 0.25 a state with `keep` animates on React Native as it does without `keep`, and joins nothing: the component's transitions are not kept, and what `keep` names is not read. Joining is planned. The result carries the transition and the reduced-motion block of `on()` without `keep` in a `native` part, which the web drops. The binding also leaves out the composing value, and says in development that `--umber-keep:...` is dropped; the warning can be ignored. A state given in the `style` prop is not applied there, with or without `keep`.

An object has one `native` key, so of the `native` parts spread into one object only the last is kept: two results with `keep` (only the later transition runs, as without `keep`), a result with `keep` and `on('enter')` (one of the two is lost), or a result with `keep` and a `native` part of your own. Give them as separate arguments, `styled(View)(first, second)`. A `transition` written in the same object does not replace the one in the `native` part.

### Toggle

`on('toggle', values, options)` is the same under `&[data-on]`, and `toggle(element, isOn?)` sets, removes or flips the attribute and returns the new state. On React Native the binding reads the key as a state that the prop `data-on` tells (`useToggle()` from [`@umber-style/motion/react-native`](#react-native) gives it), and the transition runs through its driver.

```ts
const panel = on('toggle', { opacity: 1 }, { duration: 200 })
// the end values are under &[data-on]; toggle() sets and removes the attribute
toggle(button) // flips it: data-on is set
toggle(button, false) // data-on is removed
```

### Enter

`on('enter', effect, { repeat })` starts an `animation()` effect when the element scrolls into view. It writes the native form, `timeline-trigger: --<name>-enter view() entry 0% exit 100%` and `animation-trigger: --<name>-enter play-once` (`play-forwards play-backwards` with `repeat`). The `<name>` is the effect's `animation-name`, so a list of animations is one trigger. The range is active the whole time any part of the element is in view, so a jump that lands anywhere inside it (an anchor link, `scrollIntoView`, a fast fling) starts the animation; with `repeat`, leaving the view entirely ends the range and the animation plays backwards.

```ts
const card = on('enter', animation({ keyframes: fade, duration: 400, fill: 'both' }), {
  repeat: false,
})
```

A browser without `timeline-trigger` gets a fallback, written only under `@supports not (timeline-trigger: --x view())` and never beside the native rule: with both, a full-page capture, which has no scrolling, would play everything at once. The fallback holds the animation at its start (`animation-play-state: paused`, and a fill mode that applies before the start: `none` becomes `backwards`, `forwards` becomes `both`) and runs it under `[data-umber-in-view]`. Where script is off, nothing would set the attribute, so the same block also holds `@media (scripting: none)` with `animation-play-state: running`: the animation plays once on load (with `repeat` too), and the content appears. Under reduced motion with `reduce: 'end'`, it still does not move.

An observer sets that attribute while any part of the element is in view. There is one for the page, and it starts itself, so no code in the root of the app is needed. In a browser with no `timeline-trigger` it starts when `on('enter')` is called there, so also when the rule itself was written by a build or by a server; it also starts when the engine writes the rule in such a browser. A styled component of a server component calls nothing in the browser: under the `react-server` condition the server build of [`@umber-style/react`](server-rendering.md) renders, after each element whose styles hold `on('enter')`, a client component of this package that starts the observer. It finds the elements from the page's own stylesheets: it looks for the rules that end in `[data-umber-in-view]` inside the `@supports not` block, so a page whose CSS came from the server works the same. It reads the adopted style sheets too, and looks again when a `<style>` or a `<link rel=stylesheet>` is added or a linked file loads. On a server, and in a DOM with no `IntersectionObserver`, nothing starts by itself; the rule is written and that is all. With the native trigger, the CSS plays the animation, and no rule there reads the attribute, should an observer set it.

#### `observeInView()`

`observeInView(root?)` starts that observer by hand and returns the function that stops it; `root` is a document, the page's by default. You need it where nothing calls `on('enter')` in the browser and no styled component of a server component holds it: a server component that puts the class of `css()`, `apply()` or a sheet entry on a plain element, a `useStyle` there, or a global style ([Limits](#limits)). A compiled CSS file is not such a case: the module of the component, or the function base that the build leaves to the browser, calls `on('enter')` there. Call it in the browser only, in an effect for example: on a server it throws a `ReferenceError`.

```ts
observeInView() // the observer of the page, where nothing has started it
// The function it returns stops it for the whole page. A call while it runs returns the same one.
observeInView()()
// One root is watched at a time: with the page's observer stopped, a document of your own.
const stopFrame = observeInView(iframe.contentDocument as Document)
```

- The stop function is not for one component: it stops the observer for every element of the page. In a browser without `timeline-trigger`, an element that has not been in view yet stays at its start until the observer is started again, by `observeInView()`, a later `on('enter')` call or a rule that the engine writes.
- While an observer runs, `observeInView(root)` does nothing, whatever its root. For a root of your own, stop the running one first, as above. The observer reads the style sheets of that root, and the elements of the page are not watched while it runs.

## The frame loop and `styleValue`

Everything JavaScript drives shares one loop, so reads happen before writes and one `requestAnimationFrame` serves them all. `frame.read`, `frame.update` and `frame.render` each take a function, run it in that order in the next frame, and return it; a second argument `true` keeps it running every frame, and `cancelFrame(fn)` takes it out. A function scheduled while a frame runs waits for the next frame, unless a third argument `true` asks for this one and its step has not finished. The loop starts when something is scheduled and stops when nothing is kept alive. `frameData` is the `timestamp` and `delta` of the frame (the delta is never more than 40 ms), and `time.now()` is one time for code that runs in one go.

```ts
let width = 0
frame.read(() => {
  width = 200 // measure here, before anything is written
})
const tick = frame.update(({ delta }) => {
  seen.push(delta)
}, true) // true: every frame, until it is cancelled
frame.render(() => {
  seen.push(width) // write here, after every read
})
cancelFrame(tick)
```

`styleValue(initial, { unit, cache })` is the same value as `useStyleValue`, for plain JavaScript: a number that a style reads through a CSS variable and that you change in place. It goes into a style as it is (`{ left: x }`, or inside a template string), the class never changes, and `x.set(120)` writes the variable on the elements that read it: on each styled element of a binding whose class reads the value, through the CSSOM (`element.style.setProperty`, about 0.005 ms a write), and in its rule on `:root` only when something the engine cannot see reads it (a `css()` class on a plain element, `apply()`, a global style). It never renders a `style` attribute in markup; see [No inline styles](no-inline-styles.md). The cache is `options.cache`, else the one of the engine's prefix (`css`) in the document; a browser with neither gets a `TypeError` that says to pass one, and a server declares nothing, so the reference shows the first number.

```ts
const x = styleValue(0, { unit: 'px', cache })
const style = { transform: `translateX(${x})` } // the style never changes
x.set(120) // changes the declaration of its variable, in place
const stop = x.on('change', (value) => value)
x.getVelocity() // units per second
stop()
x.destroy() // removes the rule
```

`jump(v)` sets the value and stops an animation of it. `on` takes `'change'`, `'animationStart'` and `'animationComplete'` and returns what removes the listener. `getVelocity()` is the speed between the last two frames that changed the value, and 0 once it has been still for 30 ms. A test drives the loop with `startManualClock()`: `advance(ms)` moves its clock and runs the frame that was asked for, and `stop()` gives the page back.

### Values worked out of others

`transformValue(compute, { unit, cache })` is a value that holds what `compute` returns. It finds the values `compute` reads with `get()`, and works it out again, once per frame in the `update` step, after any of them has changed (several changes in one frame are one run, and a chain of derived values settles in one frame). Which values it reads is found on each run, so a branch that reads a value only sometimes is followed. `mapValue(source, inRange, outRange, { clamp, ease, unit, cache })` is `interpolate` over a value. Both write their own variable, like `styleValue`, and `destroy()` also stops listening to their inputs.

```ts
const scroll = styleValue(0, { cache })
const width = styleValue(200, { cache })
const half = transformValue(() => (scroll.get() + width.get()) / 2, { unit: 'px', cache })
const opacity = mapValue(scroll, [0, 300], [1, 0], { cache }) // clamped to 0..1 by default
scroll.set(150) // half and opacity are worked out once, in the next frame
half.destroy() // also stops listening to scroll and width
```

A value can also hold CSS text: a colour, a length with its unit, a list. `styleValue('2rem')` (any text that is not a percentage) is a value of text: `get()` gives the text, `set(text)` writes it, `getVelocity()` is 0 and the events work. `mapValue(source, inRange, outRange)` takes text outputs and mixes them as `interpolate` does (colours in Oklab, lengths and lists number by number), and `transformValue` makes a value of text when `compute` returns text. The kind of the first result is the kind of the value: a later result of the other kind is a `TypeError`. The text goes into a class rule and into the rule of the variable, so it must be one declaration value: a `TypeError` for `;`, `{`, `}`, `!`, `<`, a backslash, a line break, `/*`, an empty text, and quotes, parentheses or brackets that are not closed.

```ts
const tint = mapValue(scroll, [0, 300], ['#000', '#fff'], { cache }) // a colour, mixed in Oklab
const gap = transformValue(() => `${across.get()}px ${scroll.get()}px`, { cache })
const line = styleValue('2rem', { cache }) // text is a value too: set('3rem')
```

`springValue(source, { stiffness, damping, mass, restDelta, restSpeed, unit, cache })` follows a target with a spring, frame by frame. `source` is a value (the spring follows it) or a number (the first target; `set(target)` on the result moves it). The motion is the damped oscillator in closed form, so it is the same whatever the length of a frame. A target that changes in flight keeps the position and the speed the value has, so the motion bends and does not restart. It comes to rest exactly on the target when it is within `restDelta` of it and slower than `restSpeed` (both 0.01 by default), and tells `animationStart` and `animationComplete`; `isAnimating()` and `jump()` work as for any value.

```ts
const target = styleValue(0, { cache })
const x = springValue(target, { stiffness: 170, damping: 26, mass: 1, cache })
target.set(100) // x moves towards 100 on the frames that follow
target.set(40) // a target that changes in flight keeps the position and the speed
const pointer = springValue(0, { stiffness: 300, damping: 30, mass: 1, cache })
pointer.set(80) // made from a number, set(target) retargets it
```

`followValue(source, { duration, easing, unit, cache })` follows a value with a transition: each change of `source` makes it travel from where it is to the new number in `duration` milliseconds along `easing` (any easing of this package, as a description or CSS text; a spring overshoots). A change in flight starts a new transition from the number it shows.

```ts
const target = styleValue(0, { cache })
const eased = followValue(target, { duration: 300, easing: 'ease-out', cache })
target.set(100) // eased travels to 100 in 300 ms
```

## `animate()`

`animate()` is for what a class cannot say: a value that JavaScript steers, an animation you can pause or seek, a sequence across several targets. Where CSS can say it, use `animation()` or `transition()`. It returns the same controls for a value, an element and a sequence.

**A value.** `animate(value, to, { duration, delay, easing, iterations, direction, endDelay, fill, offsets })` animates a `styleValue` (or a derived value) on the frame loop, with the easing of this package and the timing model of `progressAt`. `to` is one target, which starts from where the value is, or keyframes, the first of which is the start; `offsets` places them (0 to 1, not decreasing, one for each), and they are evenly spaced otherwise. Numbers, percentages and text all work: text is mixed as `mix` does, and text that cannot be mixed is a `TypeError` at the call. The animation goes through the control of the value, so `isAnimating()`, `animationStart` and `animationComplete` work, and a new `animate` or a `jump` on the same value stops the old one with no completion. Times are milliseconds. A value always keeps its end; `fill: 'backwards'` or `'both'` also sets the first keyframe during the delay.

```ts
const x = styleValue(0, { unit: 'px', cache })
animate(x, 100, { duration: 300, easing: 'ease-out' }) // from where it is, to 100
animate(x, [0, 100, 40], { duration: 600, offsets: [0, 0.3, 1] }) // the first keyframe is the start

const tint = styleValue('#000000', { cache })
animate(tint, '#ffffff', { duration: 400, delay: 100 }) // text is mixed: colours in Oklab
```

**An element.** `animate(element, keyframes, options)` runs the browser's `element.animate(keyframes, timing)`: the options are milliseconds, and an easing value (a CSS string) or a description goes into `easing`. It never calls `commitStyles()` and writes no `style` attribute, so when it ends the element goes back to what its class says; `fill` is passed only when you give it, so the browser's own default holds. Where there is no `element.animate` (a server, an old test DOM) it does nothing and returns controls that are already finished.

```ts
const fade = animate(element, [{ opacity: 0 }, { opacity: 1 }], {
  duration: 300,
  easing: easeOut,
})
// element.animate(keyframes, { duration: 300, easing: 'cubic-bezier(0, 0, 0.58, 1)' }):
// no commitStyles() and no style attribute: the class of the element decides what stays
```

**Controls.** `play()`, `pause()`, `stop()` (cancels, with no completion: a value stays where it is, an element goes back to its class), `complete()` (jumps to the end), `time` (milliseconds on its own clock, delay included; get and set), `speed` (get and set; negative runs backwards) and `finished`. `finished` resolves the first time the animation completes or is stopped, and it never rejects, so `await controls.finished` needs no `catch`; `animationComplete` of a value tells a completion from a stop. There is no `then`: the controls are not awaited by accident. `complete()` of an animation that never ends (`iterations: Infinity`) is a `RangeError`.

```ts
const run = animate(x, 100, { duration: 1000 })
run.pause()
run.time = 500 // milliseconds on its own clock, delay included
run.speed = 2
run.play()
run.complete() // jumps to the end, as a completion
await run.finished // resolves on completion and on stop(), and never rejects
```

**A sequence.** `animate([...], { delay })` takes segments `[target, keyframes, { at, duration, ... }]` and labels (strings). `at` places a segment: a number is milliseconds from the start; `'+200'` and `'-100'` are from the end of the segment before; `'<'` is with its start; any other string is a label. With no `at` a segment starts when the one before ends. A string in the array defines a label at the end of the segment before. Each segment compiles to a plain delay (its start plus its own delay), so what runs equals what was declared, and one set of controls acts on all of them: `finished` resolves when every segment has. Everything is checked before the first segment starts: an unknown label is a `TypeError`, and so is a segment that is not `[target, keyframes, options]`; a start that is negative is a `RangeError`.

```ts
const intro = animate([
  [title, [{ opacity: 0 }, { opacity: 1 }], { duration: 300 }],
  [x, 100, { duration: 400, at: '-100' }], // 100 ms before the title ends
  'settled', // a label at the end of the segment before
  [subtitle, [{ opacity: 0 }, { opacity: 1 }], { duration: 200, at: 'settled' }],
  [y, 50, { duration: 300, at: '<' }], // with the start of the segment before
])
```

## Drivers

A driver is JavaScript that writes one value, and CSS that does the rest. The page keeps its keyframes, its easing and its reduced-motion block in a class; a driver only moves the one CSS variable that the class reads, on the [frame loop](#the-frame-loop-and-stylevalue), and never writes a `style` attribute or `element.style`. Where there is no window (a server) a driver is at its first value and listens to nothing.

**`scrub(value, effect)`** takes a `styleValue` from 0 to 1 and an `animation()` effect (or its options) and returns the style of that animation paused, with `animation-delay: calc(<value> * -<duration>)`: 0 is the first keyframe, 1 the last, and the easing of the effect applies along the way. It goes into `styled`, `css` or a sheet entry as `animation()` does. The delay is what carries the position, so the effect must run once on the document timeline, with a duration in milliseconds (a number, or `ms` or `s` text, not a token) and no delay of its own: other values are a `RangeError` (a delay, iterations other than 1, a duration of 0) or a `TypeError` (a token as the duration, a scroll or view timeline, a value that holds a percentage or text). The fill is `both`, so a value past 0..1 is held at an end. Unless the effect has `reduce: 'none'`, the style has the [reduced-motion](#reduced-motion) block of an animation that holds its end, whatever `fill` the effect has: a visitor who asked for less motion sees the end state.

**`pointerValue({ element?, axis? })`** is a value from 0 to 1 for where the pointer is within the box of `element` (the window by default) on `axis` (`x` by default): 0 at the start edge, 1 at the end edge, held there outside the box. It listens to `pointermove` on the window, measures in the `read` step and writes once in the `render` step, so a hundred moves in a frame are one write. It starts at 0.5, which is also its value on a server.

```ts
const progress = pointerValue({ cache }) // 0 at the left of the window, 1 at the right
const style = scrub(progress, { keyframes: fade, duration: 600, easing: 'ease-in-out' })
// style.animationPlayState: 'paused'
// style.animationDelay: `calc(var(--...-value-m1, 0.5) * -600ms)`
```

**`scrollVelocityValue({ container?, axis? })`** is a value of how fast the page (or `container`) scrolls, in pixels per second, negative going up. Sampling starts with a `scroll` event and stops when the velocity has fallen under 1 px/s (it halves every 50 ms once the scroll has stopped), so a page at rest costs no frame. Feed it to `mapValue` to skew or stretch what moves with the scroll.

```ts
const velocity = scrollVelocityValue({ cache }) // pixels a second, 0 at rest
const skew = mapValue(velocity, [-2000, 2000], [-10, 10], { cache })
// a style reads `skew` as a number of degrees: { transform: `skewY(${skew}deg)` }
```

**`scrollTo(target, { duration, easing?, offset?, axis?, container? })`** scrolls the page, or `container`, to a position (a number), an element or a selector, and returns the controls of `animate()`. It writes with `scrollTo({ behavior: 'instant' })` of the scroller, so a `scroll-behavior: smooth` of the page does not slow it, and it holds the target between 0 and the furthest the scroller can scroll, `offset` included. The visitor wins: a `wheel`, `touchstart`, `pointerdown` or `keydown` on the scroller stops the scroll where it is, as `stop()` does, and `finished` resolves. Under `prefers-reduced-motion: reduce` it jumps to the target at once and the controls are done. A selector that matches nothing is a `TypeError`.

```ts
const scrolling = scrollTo('#contact', { duration: 800, easing: 'ease-in-out', offset: -80 })
// the visitor's wheel, touch, press or key takes the scroll back: scrolling.finished resolves
```

**`smoothScroll({ container?, axis?, smoothing? })`** is a smooth-scroll runtime, off until you call it, and returns the function that stops it and gives native scrolling back. A wheel moves a target position and the scroll glides to it on the frame loop, covering 63% of what is left every `smoothing` milliseconds (120 by default); wheels in one glide add up, lines and pages are turned into pixels, and the target is held to the scroll's ends. It leaves to the browser what it cannot do better: touch, the keyboard, the scrollbar, anchors, `ctrl` + wheel, a wheel over a nested element that scrolls on that axis (a text area, a list), and a wheel at the end of the scroll, which passes to what holds the page. When something else moves the scroller mid-glide the glide ends, and the next wheel starts from where it is. With `prefers-reduced-motion: reduce` at the call it does nothing.

```ts
const stopSmooth = smoothScroll({ smoothing: 100 }) // off until called
// ...later: stopSmooth() gives native scrolling back
```

## Effects and listeners

An effect writes values to a target on the [frame loop](#the-frame-loop-and-stylevalue), and a listener runs your function when the page does something to an element. Each returns a cleanup, and none writes a `style` attribute or `element.style`. Where there is no window or no frames (a server) a listener listens to nothing, an effect writes nothing, and their cleanups do nothing.

**`attrEffect(element, inputs)`** writes attributes from values. A key is the attribute in camel case (`ariaValuenow` writes `aria-valuenow`, `dataValue` writes `data-value`); a value is a `StyleValue` or a derived value (written again after each change) or a number or text (written once). It writes in the `render` step of the frame, at most once per frame for each effect, however many inputs changed in it. It refuses `style` and any `on` attribute with a `TypeError`, before it writes anything: a style is a class, not an attribute, and a handler is not data. **`propEffect(target, inputs)`** is the same for properties of an object (a text node's `textContent`, a canvas object) and refuses `style` and `__proto__`. **`createEffect(writer)`** makes an effect of your own from `writer(target, key, value)`; `attrEffect` and `propEffect` are made with it.

```ts
const percent = styleValue(0, { cache })
const stopAttrs = attrEffect(bar, { role: 'progressbar', ariaValuenow: percent })
const stopText = propEffect(label, { textContent: percent })
percent.set(40) // one write of each in the next frame, however many times it changes
```

```ts
const logEffect = createEffect<string[]>((log, key, value) => {
  log.push(`${key}=${value}`)
})
const stopLog = logEffect(written, { size: styleValue(3, { cache }), kind: 'dot' })
// attrEffect(bar, { style: 'color: red' }) and { onclick: '...' } are a TypeError
```

The element that the functions of `hover`, `press`, `inView` and `resize` receive has the type of the element you give: with a `HTMLDivElement`, `element.dataset` is typed.

**`hover(element, start)`** calls `start(element, event)` when a mouse or a pen enters the element, and the function it returns, if any, when it leaves. A touch pointer is ignored: a tap is not a hover.

**`press(element, start, { hold?, count? })`** calls `start(element, event)` when the element is pressed, and the function it returns, if any, as `end(element, event, { isCancelled })` when the press ends. A press is the primary pointer going down on the element, or Enter or Space going down while the element has focus (a held key that repeats is one press). A pointer press ends when that pointer goes up or is cancelled, anywhere on the page, and `isCancelled` is true when it was released outside the element's box or cancelled by the browser; a key press ends on the key going up, and is cancelled if the element loses focus first. `hold` is milliseconds on the frame loop: `start` waits that long, and a press released sooner calls nothing, not even `end`. `count` is how many presses make one: with `count: 2` only the second press calls `start`, and each press must begin within 300 ms of the one before, or the count starts over. There is one press at a time.

```ts
const stopHover = hover(card, () => {
  seen.push('hover')
  return () => seen.push('unhover')
})
const stopPress = press(
  card,
  () => {
    seen.push('press')
    return (_element, _event, { isCancelled }) => seen.push(isCancelled ? 'cancel' : 'release')
  },
  { hold: 200 } // starts after 200 ms of holding; { count: 2 } is a double press
)
```

**`inView(element, enter, { root?, margin?, amount? })`** calls `enter(element, entry)` each time the element comes into view, and the function it returns, if any, each time it goes out. `amount` is how much must show: `'some'` (any part, the default), `'all'`, or a share from 0 to 1; `margin` is CSS text (`'-20% 0px'`) that shrinks or grows the box of `root` (the viewport by default). Elements with the same `root`, `margin` and `amount` share one `IntersectionObserver`. It is not the observer behind `on('enter')`, which has no function to call.

**`scrollInfo(fn, { container? })`** calls `fn({ x, y, time })` once per frame while the page (or `container`) scrolls, and once more in the frame where it is seen at rest. Each of `x` and `y` is `{ current, progress, scrollLength, velocity }`: the position and the furthest it can scroll in pixels, the share from 0 to 1 (0 where there is nothing to scroll) and the velocity in pixels per second. It reads in the `read` step, and a page at rest costs no frame.

**`resize(fn)`** calls `fn({ width, height })` with the window's inner size, once per frame after it resizes. **`resize(element, fn)`** uses a `ResizeObserver` and calls `fn({ width, height }, element)` with the content size, once when it starts and on each change.

```ts
const stopView = inView(
  section,
  () => {
    seen.push('in')
    return () => seen.push('out')
  },
  { amount: 0.5, margin: '-10% 0px' }
)
const stopScroll = scrollInfo(({ y }) => seen.push(`${Math.round(y.progress * 100)}%`))
const stopSize = resize(section, ({ width }) => seen.push(`${width}px`))
```

**`scope(setup)`** runs `setup` and collects every cleanup of the effects, listeners and delays created while it runs, and the `destroy` of every value made in it (`styleValue`, the derived values, `pointerValue`...). The function it returns ends them all, the last made first. A scope inside a scope is one of the cleanups of the outer one. Only what is created while `setup` runs is collected, not what a callback makes later.

```ts
const stop = scope(() => {
  const open = styleValue(0, { cache }) // destroyed with the scope
  attrEffect(box, { ariaExpanded: open })
  hover(box, () => {
    open.set(1)
    return () => open.set(0)
  })
  delay(() => open.set(1), 1000) // cancelled with the scope
})
// ...later: stop() ends the value, the effect, the listener and the delay
```

**`delay(fn, milliseconds)`** runs `fn` once, in the `update` step of the first frame at least that long after the call, and returns its cancel; a manual clock drives it. **`pipe(...fns)`** composes functions from left to right. **`snap(step)`** rounds to a multiple of the step, and **`snap(points)`** to the nearest of the points (the lower one in a tie).

```ts
const toStep = pipe(snap(10), (value: number) => `${value}px`)
toStep(47) // '50px'
snap([0, 25, 100])(60) // 25
delay(() => (timer += 1), 100) // after 100 ms of frames; returns its cancel
```

## React and Vue

`@umber-style/motion/react` and `@umber-style/motion/vue` are two more entries of the package, with the same six names: hooks in React, composables in Vue (call them in `setup`). Each is thin over the API above, makes what it needs once for the component, ends it when the component unmounts, and writes no `style` attribute. They need `react` and `@umber-style/react`, or `vue` and `@umber-style/vue`, which are optional peers: install the pair you use. The values go in the cache that the binding gives (`useCache()`: the nearest `CacheProvider`'s, else the default style's, see [Cache and server](cache-and-server.md#usecache-the-cache-of-a-component)), or in `options.cache`.

| Name                                   | What it gives                                                                                                                               |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `useMotionValue(initial, options?)`    | A `styleValue`, made once. A number, a percentage as text or CSS text; `options` are `unit` and `cache`                                     |
| `useSpringValue(source, options)`      | A `springValue` that follows `source` (a value, or a number as the first target)                                                            |
| `useTransformValue(compute, options?)` | A `transformValue`; `compute` reads values with `get()`                                                                                     |
| `useInView(ref, options?)`             | Whether the element is in view: state in React, a ref in Vue (`ref` is a template ref or a getter there). The options are those of `inView` |
| `useToggle(isOn?)`                     | `[isOn, toggle, props]`: `props` is `data-on` while on and nothing while off, so the block of `on('toggle')` applies                        |
| `useAnimate()`                         | The `animate` of the component: the same function, and each animation it starts stops when the component unmounts                           |

**What a value does in a component.** It is made once, at the first render, so its first argument, its source and its `compute` are those of that render. Its variable is named from the framework's own id (`useId`, which React and Vue both have), so a server render and the browser name it alike and hydration keeps the markup. The rule is not declared during render: it is declared when the component mounts, with the number the value holds then, and removed when it unmounts, and the value is destroyed after that (so React's strict mode, which unmounts and mounts at once, keeps it). On a server nothing mounts, so no rule is declared and each reference falls back to the first number, as it does for `useStyleValue`. A value is not state: setting it changes one declaration in place and renders nothing. `useInView` and `useToggle` are state, because what a component renders depends on them.

React, from `packages/motion/src/react.docs.test.tsx`:

```tsx
const Card = styled('section', { name: 'Card' })({
  ...on('toggle', { opacity: 0.6 }, { duration: 200 }),
})
const Bar = styled('div', { name: 'Bar' })({ height: 4, transformOrigin: 'left' })

function Meter() {
  const ref = useRef<HTMLElement>(null)
  const isInView = useInView(ref, { amount: 0.5 })
  const [, toggle, props] = useToggle()
  const target = useMotionValue(0)
  const eased = useSpringValue(target, { stiffness: 220, damping: 26, mass: 1 })
  return (
    <Card ref={ref} {...props}>
      <Bar style={{ transform: `scaleX(${eased})` }} />
      <button onClick={() => target.set(target.get() === 0 ? 1 : 0)}>move</button>
      <button onClick={toggle}>{isInView ? 'in view' : 'out of view'}</button>
    </Card>
  )
}
```

Vue, from `packages/motion/src/vue.docs.test.ts`:

```ts
const Card = styled('section', { name: 'Card' })({
  ...on('toggle', { opacity: 0.6 }, { duration: 200 }),
})
const Bar = styled('div', { name: 'Bar' })({ height: 4, transformOrigin: 'left' })

const Meter = defineComponent({
  setup() {
    const root = ref<Element | null>(null)
    const isInView = useInView(root, { amount: 0.5 })
    const [, toggle, props] = useToggle()
    const target = useMotionValue(0)
    const eased = useSpringValue(target, { stiffness: 220, damping: 26, mass: 1 })
    return () =>
      h('div', { ref: root }, [
        h(Card, { ...props.value }, () => [
          h(Bar, { style: { transform: `scaleX(${eased})` } }),
          h('button', { onClick: () => target.set(target.get() === 0 ? 1 : 0) }, 'move'),
          h('button', { onClick: toggle }, isInView.value ? 'in view' : 'out of view'),
        ]),
      ])
  },
})
```

The React file starts with `'use client'`: a hook cannot run in a server component, and a client component that uses one renders on the server too. There is no `react-server` condition for the entry, since the directive is what keeps it out of a server component's own code.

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

`stagger({ step, from, startDelay, ease, grid })` builds the function that gives each child of a list its delay in milliseconds: `(index, count) => ms`. It is pure, so it fits a style function over a list; a number in `animationDelay` is written as ms.

- `step`: milliseconds between one order and the next, 0 or more.
- `from`: where the wave starts: `'first'` (the default), `'last'`, `'center'`, or the index of a child.
- `startDelay`: milliseconds every child waits first.
- `ease`: an easing (CSS text or a description) that the delays are spread along. The first and the last keep their delay; the easing moves the ones between.
- `grid`: `[columns, rows]`, for children laid out in a grid and filled row by row. The order is then the straight-line distance in cells from the start cell, so the wave ripples.

The orders of a line are the design studio's, so a stagger drawn there has the same numbers here. An `index` outside `0..count-1` throws a `RangeError`.

```ts
const delay = stagger({ step: 80 })
;[0, 1, 2, 3].map((index) => delay(index, 4)) // [0, 80, 160, 240]

const fromCentre = stagger({ step: 80, from: 'center' })
;[0, 1, 2, 3, 4].map((index) => fromCentre(index, 5)) // [160, 80, 0, 80, 160]

// In a style function over a list: the number is written in milliseconds.
const item = ({ index, count }: { index: number; count: number }) => ({
  ...animation({ keyframes: fade, duration: 400, fill: 'both' }),
  animationDelay: stagger({ step: 80, startDelay: 100 })(index, count),
})
```

```ts
const ripple = stagger({ step: 100, grid: [3, 2], from: 'center' })
;[0, 1, 2, 3, 4, 5].map((index) => ripple(index, 6)) // the distance from the middle of the grid

const eased = stagger({ step: 100, ease: easeInOut })
;[0, 1, 2, 3].map((index) => eased(index, 4)) // the first and the last keep their delay
```

In React, with a list:

```tsx
import { animation, easeOut, on, stagger } from '@umber-style/motion'
import { keyframes, styled } from '@umber-style/react'
import { renderToString } from 'react-dom/server'

const rise = keyframes(
  { from: { opacity: 0, transform: 'translateY(8px)' }, to: { opacity: 1, transform: 'none' } },
  { label: 'rise' }
)
const delay = stagger({ step: 80 })

// Each item rises 80 ms after the one before it, and the hovered one grows.
const Item = styled('li', { name: 'Item' })<{ index: number; count: number }>(
  ({ index, count }) => ({
    ...animation({ keyframes: rise, duration: 400, easing: easeOut, fill: 'both' }),
    animationDelay: delay(index, count),
    ...on('hover', { scale: 1.05 }, { duration: 150 }),
  })
)

const items = ['One', 'Two', 'Three']
const html = renderToString(
  <ul>
    {items.map((label, index) => (
      <Item key={label} index={index} count={items.length}>
        {label}
      </Item>
    ))}
  </ul>
)
```

## Calculation for JavaScript

The browser runs the CSS. For a value you need in script (a test, a canvas, a platform with no CSS), the package has the calculation the other way.

`evaluate(easing, t)` is the progress of an easing at `t` (an easing description or CSS text; `t` is held to 0..1, the answer is not: a spring leaves 0..1 on purpose). `progressAt(timing, localTime)` is the Web Animations timing model: it says which iteration an effect is in and how far through, or `undefined` where it does not apply.

```ts
evaluate(easeInOut, 0.5) // 0.5
evaluate(spring({ stiffness: 170, damping: 26, mass: 1 }), 0.3) // the progress of the spring at 30%

// Iteration 1 of a 1 s animation that alternates, 1.5 s in, is halfway back.
progressAt({ duration: 1000, iterations: 2, direction: 'alternate', fill: 'forwards' }, 1500)
// { iteration: 1, progress: 0.5, isBefore: false }
progressAt({ duration: 1000, delay: 500 }, 200) // undefined: it does not apply yet
```

`mix(from, to, amount)` mixes numbers, strings with the same text around their numbers (lengths, percentages, lists), and two colours (hex, `rgb()`, `hsl()`), which mix in Oklab. `interpolate(inRange, outRange, { clamp, ease })` maps piecewise between stops. `clamp`, `progress` and `wrap` are the three helpers they are made of.

```ts
mix(0, 10, 0.25) // 2.5
mix('0px 10px', '4px 20px', 0.5) // '2px 15px': the text around the numbers must match
mix('#000000', '#ffffff', 0.5) // 'rgb(99, 99, 99)': colours mix in Oklab

const opacity = interpolate([0, 100], [0, 1])
opacity(50) // 0.5
opacity(200) // 1: clamped to the ends unless { clamp: false }

clamp(0, 1, 2) // 1
progress(10, 20, 15) // 0.5
wrap(0, 360, 370) // 10
```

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

`@umber-style/motion/react-native` is the entry of the hooks, with the names of [`motion/react`](#react-and-vue) over the shared values of the animation library (`react-native-reanimated` and `react-native-worklets`, optional peers, as the animated entry's are). There is no `useCache` and no hosted CSS variable: React Native has no CSS cache, so a value is a shared value made once for the component, and a style takes it as it is.

| Name                                                                     | What it gives                                                                                                                                                                                                                                                                         |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `useMotionValue(initial)`                                                | A shared value, made once. A number, or a percentage as text                                                                                                                                                                                                                          |
| `useSpringValue(source, { stiffness, damping, mass })`                   | A shared value that follows `source` with the library's spring, which solves the same oscillator and keeps its speed when the target moves. There are no `restDelta` and `restSpeed`                                                                                                  |
| `useTransformValue(compute)`                                             | A derived value. `compute` runs on the UI thread, so it is a worklet (`'worklet'` as its first statement)                                                                                                                                                                             |
| `useAnimate()`                                                           | `animate(value, to, { duration, delay, easing })`, with the web's curve: `easing` is sampled once with `evaluate` and read on the UI thread. It returns `{ stop(), finished }` and stops what it started when the component unmounts                                                  |
| `useToggle(isOn?)`                                                       | `[isOn, toggle, props]`: `props` is `data-on` while on, so the block of `on('toggle')` applies                                                                                                                                                                                        |
| `useScrollProgress({ axis? })`                                           | `ref` and `onScroll` for an animated scroll view, and its `offset` (pixels) and `progress` (0 to 1) as shared values; they are 0 until it scrolls                                                                                                                                     |
| `useInView({ scroll?, amount?, margin?, repeat? })`                      | `{ isInView, props }`: whether the element is in view, and the props to put on it (`ref`, `onLayout`, and `data-umber-in-view` once it is, or, with `repeat`, while it is). `amount` is `'some'`, `'all'` or a share; `margin` is a number of pixels                                  |
| `useTimelineProgress(timeline, scroll, range?)`                          | `{ progress, props }`: the progress of an animation over `scroll()` or `view()`, with the ranges of the web, as a shared value                                                                                                                                                        |
| `useLayoutTransition({ duration, easing?, delay?, isOptional?, prop? })` | `{ layout }` (or `prop`'s name), the library's `LinearTransition` with that timing (opaque from `/layout`), from the configured driver (no props without one): spread it on each element whose frame changes ([A size that pushes content](#one-source-for-the-web-and-react-native)) |

**The model.** The element is measured against its scroll view (or the window) each time it lays out, on the UI thread, and its place in the scrolled content is kept. After that a scroll frame reads the offset and subtracts it: nothing is measured on a scroll. The geometry is the web's: `cover`, `entry`, `exit`, `contain` and percentages (`entry-crossing` and `exit-crossing` are read as `entry` and `exit`), and a scroll timeline is the share of the scrollable length.

From `packages/react-native/src/motionTriggers.docs.test.tsx`, a toggle (the transition runs through the binding's driver):

```tsx
const Card = styled(View, { name: 'Card' })({
  opacity: 1,
  ...on('toggle', { opacity: 0.6 }, { duration: 200 }),
})

function Panel() {
  const [, toggle, props] = useToggle()
  return <Card {...props} onPress={toggle} />
}
```

A scroll view, an element that knows whether it is in view, and a value that follows its way through the scroll view (`Animated` is the default export of `react-native-reanimated`):

```tsx
const Fade = styled(View, { name: 'Fade' })({ height: 120 })

function Screen() {
  const scroll = useScrollProgress()
  const { isInView, props: inViewProps } = useInView({ scroll, amount: 0.5 })
  const { progress, props } = useTimelineProgress(view(), scroll, {
    start: 'entry 0%',
    end: 'cover 50%',
  })
  return (
    <Animated.ScrollView ref={scroll.ref} onScroll={scroll.onScroll} scrollEventThrottle={16}>
      <Fade {...props} style={{ opacity: progress }} />
      <Fade {...inViewProps} testID={isInView ? 'in' : 'out'} />
    </Animated.ScrollView>
  )
}
```

What is web only, and dropped with a development warning that says so: named timelines (`viewTimeline`, `scrollTimeline`, `timelineScope`) and `animation-timeline` and `animation-range` as style keys. A timeline in a style does not run on React Native; the value does. The rest of what the library runs and what it drops is in [React Native](react-native.md#animations), and the attribute keys that run the triggers in [Triggers: toggle and enter](react-native.md#triggers-toggle-and-enter).

## Web and mobile: `@umber-style/motion/react-hybrid`

`@umber-style/motion/react` and `@umber-style/motion/react-native` have the same names and different shapes: `useInView(ref)` gives a boolean on the web and `useInView(options)` gives props on React Native, `useMotionValue` gives a style value on one and a shared value on the other. A source that is shared between a web app and a React Native app, as `umber-style/react-hybrid` is, cannot call either. `@umber-style/motion/react-hybrid` is the third entry: one shape for each hook, resolved by the `react-native` export condition (Metro and the bundlers of React Native set it), so the same import is the web's adapter in a browser and the React Native adapter in an app. It needs the peers of the platform it runs on, as the two entries do.

**What a hybrid app installs.** `@umber-style/motion`, plus `@umber-style/react` for the web and `@umber-style/react-native` (with `react-native-reanimated` and `react-native-worklets`) for the phone. They are optional peers of motion, so the app installs each itself; `umber-style` is not needed for this entry. Without `@umber-style/react` the web import fails naming it, also under a strict install (pnpm with no hoisting).

The rule of the whole entry: **it accepts only what works on both platforms**. Where one platform has more, the entry does not; use the entry of the platform for that.

| Name                                            | Shape                                                                                                                                                                                                              |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `useMotionValue(initial)`                       | A value with `get()` and `set()`: `initial` is a number or a percentage as text (`'10%'`), and no `unit` or `cache` is given (the web takes its cache from the nearest `CacheProvider`)                            |
| `useSpringValue(source, options)`               | A value to read that follows `source`: `options` is `{ stiffness, damping, mass }`, all three required                                                                                                             |
| `useTransformValue(compute)`                    | A value to read, worked out by `compute`: a function that starts with `'worklet'` and reads values with `get()` (below)                                                                                            |
| `useAnimate()`                                  | `animate(value, to, { duration, delay?, easing? })` for a value, which gives `{ stop(), finished }`; each run stops when the component unmounts. The web's `animate` of an element and its sequences stay web only |
| `useToggle(isOn?)`                              | The same on both: `[isOn, toggle, props]`                                                                                                                                                                          |
| `useInView(options?)`                           | `{ isInView, props }`: spread `props` on the element. The options are `scroll`, `amount`, `margin` (a number of pixels) and `repeat`                                                                               |
| `useScrollProgress(options?)`                   | The scroll position of a container: give its `ref` and `onScroll` to the container; `offset` and `progress` are values to read                                                                                     |
| `useTimelineProgress(timeline, scroll, range?)` | `{ progress, props }` for a `scroll()` or `view()` timeline: a value to read, and the props to spread on the element of a `view()`                                                                                 |
| `useLayoutTransition(options)`                  | Props to spread on each element whose frame changes: `options` is `{ duration, easing?, delay?, isOptional? }`. No props on the web ([A size that pushes content](#one-source-for-the-web-and-react-native))       |

A value of this entry has `get()` and `set()` and nothing else: no `.value`, no `jump`, no `on`. Put it in the `style` of a styled component of `umber-style/react-hybrid`, where it is a property value, or read it with `get()`. That is how the types enforce the rule: a `.value` is a type error on both platforms.

**`useTransformValue` in shared code.** React Native runs `compute` on the UI thread as a worklet, and the web runs it as plain JavaScript. So in shared code `compute` starts with the `'worklet'` directive, reads values with `get()` only and uses plain maths (`Math.*` and functions of the same file that start with `'worklet'`). Three checks hold you to it: the types have no `.value`; the rule [`hybrid-transform`](linting.md#hybrid-transform) of `@umber-style/eslint-plugin` (in `recommended`) reports a function with no directive, with a fix that adds it, and a call that cannot run on the UI thread; and in development the web entry warns once when the directive is missing, because the web does not need it and a source that works there would fail on a device.

**Scroll, on both.** On React Native `useScrollProgress`, `useInView` and `useTimelineProgress` run on the UI thread. On the web the entry runs them in JavaScript: a callback ref and `onScroll` on the container, one write for each frame, and for a `view()` the element's box read with `getBoundingClientRect` in that frame; `useInView` uses an `IntersectionObserver`, with `scroll` as its root and `margin` as `'<n>px'`. That is main-thread work where a CSS timeline in a style is not, so for a page that is for the web only write `scroll()` or `view()` in a style ([Timelines](#timelines)) and leave these hooks to the source that is shared. A named timeline is a `TypeError`: it is a style of the web.

One source for both, from `packages/react-hybrid/src/motionHybrid.test.tsx`, which renders it on the web binding and on the React Native binding (the example leaves out its imports: the hooks come from `@umber-style/motion/react-hybrid`, and `Pane` and `Bar` are styled components of `umber-style/react-hybrid`):

```tsx
const {
  useAnimate,
  useInView,
  useMotionValue,
  useScrollProgress,
  useSpringValue,
  useTransformValue,
} = hooks

function Meter() {
  const scroll = useScrollProgress()
  const { isInView, props } = useInView({ scroll, amount: 0.5, margin: 20 })
  const target = useMotionValue(0)
  const eased = useSpringValue(target, { stiffness: 220, damping: 26, mass: 1 })
  const opacity = useTransformValue(() => {
    'worklet'
    return Math.min(eased.get() + 0.25, 1)
  })
  const animate = useAnimate()
  return (
    <Pane ref={scroll.ref} onScroll={scroll.onScroll}>
      <Bar {...props} style={{ opacity }} />
      <Bar testID={isInView ? 'in' : 'out'} onPress={() => animate(target, 1, { duration: 300 })} />
    </Pane>
  )
}
```

## What a tool that writes this code can rely on

A design tool that writes this code, and reads it back, can rely on four things:

- The arguments of a builder are literals, tokens of the theme, or a `keyframes` value from the same file.
- `stagger(...)(index, count)` given as `animationDelay` after `...animation(...)` is a supported form: the number replaces the delay of the animation and is written in milliseconds ([the example](#stagger)).
- A `keyframes` label is kept verbatim and is unique in its file.
- The name is `<label>-<hash>` with a hash that has no `-`, so the label is what comes before the last `-`:

```ts
const name = keyframes({ from: { opacity: 0 }, to: { opacity: 1 } }, { label: 'hero-in' })
const label = name.slice(0, name.lastIndexOf('-')) // 'hero-in'
```

## API at a glance

<!-- readme:motion-api start -->

| Export                                                                                          | What it is                                                                                                                                               |
| ----------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `cubicBezier`, `steps`, `linear`, `hold`                                                        | Easing values with a CSS spelling of their own, as CSS strings                                                                                           |
| `spring`, `bounce`, `wiggle`, `overshoot`                                                       | Physics easings, sampled into a `linear()` ramp                                                                                                          |
| `easeIn`, `easeOut`, `quadIn`, ..., `springs`, `bounces`, `wiggles`, `overshoots`               | The design studio's named easings as values                                                                                                              |
| `reverseEasing`, `mirrorEasing`, `anticipate`                                                   | An easing played backwards, an in-easing made in-out, the curve that pulls back first                                                                    |
| `toCss`, `fromCss`, `evaluate`                                                                  | An easing description to CSS and back, and its progress at a time                                                                                        |
| `animation`, `animations`                                                                       | The `animation-*` longhands of one or several animations, with a reduced-motion block                                                                    |
| `transition`, `transitions`                                                                     | The `transition` shorthand of one or several properties                                                                                                  |
| `scroll`, `view`, `viewTimeline`, `scrollTimeline`, `timelineScope`                             | Anonymous and named timelines for scroll-driven animation                                                                                                |
| `on`, `toggle`, `observeInView`                                                                 | Triggers: hover, focus, active, toggle and enter, and the in-view observer                                                                               |
| `stagger`                                                                                       | The delay of each child of a list, in a line or a grid                                                                                                   |
| `progressAt`, `mix`, `interpolate`, `clamp`, `progress`, `wrap`                                 | The timing model and the mixing of values, for JavaScript                                                                                                |
| `frame`, `cancelFrame`, `frameData`, `time`, `startManualClock`                                 | The shared frame loop, its timestamps and the manual clock for tests                                                                                     |
| `styleValue`                                                                                    | A number a style reads through a CSS variable, changed in place                                                                                          |
| `transformValue`, `mapValue`                                                                    | A value worked out of other values, once per frame                                                                                                       |
| `springValue`, `followValue`                                                                    | A value that follows a target with a spring or a transition                                                                                              |
| `animate`                                                                                       | A value, an element or a sequence, run with controls                                                                                                     |
| `scrub`                                                                                         | An animation paused and put where a value from 0 to 1 says, by its delay                                                                                 |
| `pointerValue`, `scrollVelocityValue`                                                           | A value of where the pointer is in a box, and of how fast the page scrolls                                                                               |
| `scrollTo`, `smoothScroll`                                                                      | A scroll to a target with easing and controls, and an optional smooth wheel scroll                                                                       |
| `attrEffect`, `propEffect`, `createEffect`                                                      | Attributes and properties written from values on the frame loop, and your own effect                                                                     |
| `hover`, `press`, `inView`, `scrollInfo`, `resize`                                              | Listeners for the pointer, a press, the view, the scroll and the size, with cleanups                                                                     |
| `scope`, `delay`, `pipe`, `snap`                                                                | One stop for everything made in a function, a frame-loop delay, composition, snapping                                                                    |
| `useMotionValue`, `useSpringValue`, `useTransformValue`, `useInView`, `useToggle`, `useAnimate` | The hooks of `@umber-style/motion/react` and the composables of `@umber-style/motion/vue`                                                                |
| `useScrollProgress`, `useTimelineProgress`                                                      | With the six above, the hooks of `@umber-style/motion/react-native` (see [React Native](#react-native))                                                  |
| `useLayoutTransition`                                                                           | A change of layout animated on React Native, no props on the web: of `/react-native`, `/react-hybrid` and their `/layout`                                |
| The names of the three rows above                                                               | One shape of each for the web and React Native: `@umber-style/motion/react-hybrid` (see [Web and mobile](#web-and-mobile-umber-stylemotionreact-hybrid)) |

<!-- readme:motion-api end -->

## Limits

<!-- readme:motion-limits start -->

- The web half of `@umber-style/motion/react-hybrid` is checked from the packed tarballs under a strict install (pnpm, no hoisting); its React Native half only with hoisting, over stand-ins of `react-native` and Reanimated.
- A value that a plain element, `apply()`, a global style or keyframes read keeps its rule on `:root` in step on each `set`, which is the slower write (6.6 ms on a page of 12,000 elements, against 0.005 ms when only styled components read it): see [Writing styles](writing-styles.md#on-the-web).
- The fallback of `on('enter')` restarts the animation each time the element enters again (with `repeat`), where the native trigger plays it backwards when the element leaves. A transition on the same element is left alone. Nested under a selector (`&:hover`), the fallback's rule names that selector too, so the observer finds the element only while it matches: use `enter` on the element's own rule.
- The fallback lets an `enter` animation run without the observer only where `@media (scripting: none)` matches: script turned off. A bundle that is blocked or fails to load, or an error before the observer starts, leaves scripting on, and the element stays at its start, which may be invisible, in a browser without `timeline-trigger`. So does a browser without the `scripting` media feature.
- In server components, only `styled` starts the observer: a component of the server build whose own styles, or whose class from a style function, `mapProps`, the `style` prop or `className`, hold `on('enter')`. A plain element of a server file given the class of `css()`, `apply()` or an entry of a sheet, a `useStyle` there, and a global style do not, and nor does anything that renders no element of its own. Where a page has only those, call `observeInView()` once from a client component.
- The component that starts the observer is loaded by each page whose server components import `@umber-style/motion`, also one that renders no `on('enter')`: a framework takes the client components of a page from what its modules import. It adds the observer to the page's scripts, about 2.3 kB before compression (0.9 kB gzipped) in a production build of the App Router with Turbopack, and it is loaded in a browser with the native trigger too, where it starts nothing. It costs one more entry in the server component payload for each such element.
- In a development build and a browser without `timeline-trigger`, React can warn that `data-umber-in-view` is on an element of the server HTML before React has hydrated it, since the observer starts while the page hydrates. It is seen with an element in view on load, most often on a page or a part of it that hydrates late. It is harmless: a production build does not compare the attributes, and there the animation played once, as it should (a Next.js page in Chromium with the native trigger turned off). To silence it, give that element `suppressHydrationWarning`; React then reports no other mismatch of its attributes or its text either.
- There is one in-view observer for the page: the function `observeInView()` returns stops it for every element, and while it watches a root of your own, the elements of the page are not watched ([`observeInView()`](#observeinview)).
- A duration token written with `ms()` is text in `useTheme()` on the web, so what takes a duration in JavaScript cannot take it ([Motion tokens](#motion-tokens)).
- The fallback finds its elements in the page's stylesheets, and a stylesheet of another origin cannot be read: an `enter` rule served from another origin's stylesheet is not found, and its element stays at its start in a browser without `timeline-trigger`.
- `useLayoutTransition()` was checked with the animation library's mock only, not on a device or a simulator; its limits are under [A size that pushes content](#one-source-for-the-web-and-react-native).
- On React Native, `on('enter')` plays again at each entry with `repeat` but does not play backwards when the element leaves; it needs `useInView` on the element, and it is told wrong where an element moves with no layout (a transform, a scroll view inside another). Timelines in a style, ranges in a style and named timelines are web only: `useTimelineProgress` gives a `scroll()` or `view()` timeline as a value, without the axis or inset of its text, the source of `scroll()`, or the difference between the crossing ranges and `entry` and `exit`. `useSpringValue` has no `restDelta` or `restSpeed`, and follows the library's spring, not `stepSpring`. None of this has run on a device.
- React Native keeps one step for an offset, so two keyframe blocks at one offset reach it as one: the later easing applies to both. The web keeps each block's easing for its own properties.
- A custom `timeKeys` is an option of the style, not of the theme, so it does not cross from a server component to the browser (see [What crosses to the browser](server-rendering.md#what-crosses-to-the-browser)).
- A duration token registered with `registered: true` infers `<number>` from its number, so the `@property` rule does not type it as a time. See [Animating tokens](tokens.md#animating-tokens). This was not checked in a browser.
- `evaluate` solves a physics curve on each call. For a value every frame, use the CSS string and let the browser run it.
- Reversing `steps` or `hold` with `reverseEasing`, and mirroring them, gives a steep ramp, not a jump, because `linear()` cannot jump. Use `steps(n, 'jump-start')` instead.
- A bare range name (`cover`) is refused: write the percentage (`cover 0%`). The studio always writes it.
- Not here, because CSS cannot hold them: the end delay, the start of an iteration, the playback rate and tangents of an effect. `progressAt` takes them, but `animation()` does not write them.
- `progressAt` does not drive a scroll or view timeline: it needs the geometry of a scroller, which this package does not have. The caller converts a clock to a local time.
- `on()` takes properties with a single value; a nested block in `values` is not a transition.
- `keep` of `on()` reads the `transition` shorthand of the styles the engine holds for the element. It does not see longhands, `Global`, a parent's selector, CSS from outside the engine, or the transition of another element than the one that gets the style. A property that a list names is matched by its own name or by `all`, not through a CSS shorthand (`background-color` is not found in `background 1s`). Under reduced motion, a list the element has at a screen size gives way to the list of its reduced-motion rule, in whatever order the element wrote the two. With the cache option that turns layers off, a name that is not there is not reported for an element with no transition at all. A timing given to `keep` as text does not follow when the element's changes. It was checked in Chromium only (`packages/motion/src/keep.browser.test.ts`), not under reduced motion or a screen size. On React Native it joins nothing in 0.25: a state animates as it does without `keep` ([`keep` on React Native](#keep-on-react-native)), checked by the shape of the result and not on a device or a simulator.
- `mix` has no rule for text whose surrounding text differs (`'1px'` with `'2em'`): it throws a `TypeError`. Named colours (`red`) are not colours to `mix`: give hex, `rgb()` or `hsl()`.
- `styleValue` was checked in a DOM that parses style sheets (jsdom) and in Chromium (`packages/motion/src/styleValue.browser.test.ts`); other browsers were not run. A server and a browser name a value alike only when they make values in the same order; where there is no document the value declares nothing and the reference shows its first number. `getVelocity()` reads the timestamps of the frames, so a value changed outside the loop has one velocity for all changes made in one go.
- A value of text takes no `unit` (the text carries its own), and `springValue` and `followValue` stay numeric: they take a number or a percentage as a source, never a text value. A text value is not a source for `mapValue`. Text is checked only as one declaration value, not as a valid value of the property it is used for: a colour the browser does not parse is dropped by the browser, as any invalid value is.
- `transformValue`, `springValue` and `followValue` run on the frame loop: where there are no frames (a server) they keep their first number. A `compute` that has a side effect or reads a value only through another function that hides `get()` is not tracked. `springValue` was checked against a reference in jsdom and in Chromium with a manual clock, not with the page's own frames; its rest is a distance and a speed, so a spring with no damping never rests.
- `animate()` on a value runs on the frame loop, so where there are no frames (a server) it does nothing and returns controls that are done; on an element it needs `element.animate`. It was checked with a manual clock in jsdom and, for an element and a value, in Chromium (`packages/motion/src/animate.browser.test.ts`); other browsers were not run. A segment of a sequence starts at its own delay, so an element in a sequence is a separate browser animation from a value's, and they share no clock; their alignment was not measured. `finished` is settled once: playing again after a stop or a completion does not settle it again. Seeking (`time`) an animation of a value that already ended stores the time and writes nothing, so it does not fight whatever drives the value now.
- The drivers were checked with a manual clock in jsdom and in Chromium (`packages/motion/src/scrub.browser.test.ts` and `scrollTo.browser.test.ts`); other browsers were not run, and `prefers-reduced-motion: reduce` was checked in jsdom with a stand-in for `matchMedia`, not in a browser. `scrub` needs a browser that animates a negative delay of a paused animation from a variable, which Chromium does; it takes one animation, and its position is the delay, so a delay of your own or iterations other than 1 are refused. `pointerValue` and `scrollVelocityValue` read the window's coordinates and the scroll position of the page or of one container; a pointer inside an iframe or a scroll of an element you did not name is not seen. `scrollTo` takes the scroll back for the visitor on any `keydown`, not only on the keys that scroll, and measures an element against the edge of its container without the container's border. The page's `scroll-behavior` is bypassed, not changed.
- The reduced-motion block of `animation()` is worked out from its options: a `fill`, count or direction written over the result (`{ ...animation(...), animationFillMode: 'both' }`) does not change it, and a delay that a function of props writes in a later class wins over its `0s` ([Reduced motion](#reduced-motion)). One `animationDelay` written over `animations()` applies to every animation, in place of the delays of the parts. Which keyframe each case lands on is checked in the CSS that is written, not in a browser. Two animations joined with `composition` were not run in a browser ([Two animations that move one element](#two-animations-that-move-one-element)).
- `smoothScroll` is small on purpose: it glides wheel scrolling of the page or one container and nothing else. Touch, the keyboard, the scrollbar and anchor links stay native, and a scroll they make during a glide ends the glide; a wheel with a vertical delta on the horizontal axis (or the reverse) is left native; a trackpad that already smooths its wheel is smoothed twice; the reduced-motion query is read once, at the call. It does not keep `scrollTo` and a glide from running together: start one after the other has ended.
- The effects and listeners were checked with a manual clock in jsdom, with stand-ins for `IntersectionObserver` and `ResizeObserver`, and in Chromium for `inView` with a margin and an amount, `press` with a hold and `attrEffect` (`packages/motion/src/inViewElement.browser.test.ts`, `press.browser.test.ts` and `attrEffect.browser.test.ts`); other browsers were not run. `attrEffect` refuses `style` and `on` attributes, but writes any other attribute as given: a URL attribute such as `href` or an `innerHTML` property is the caller's to keep safe. A cleanup stops listening and does not call the end or leave function of a hover, press or view in progress. `press` tells a release outside from one inside by the pointer's position against the element's box, so a rotated or rounded element counts by its bounding box; a key press needs an element that can take focus, and it does not stop the page scrolling on Space. `inView` with `amount: 'all'` never fires for an element larger than its root; an `IntersectionObserver` in an iframe measures against the top page's viewport, so use a scroller as `root` there. `scrollInfo` reads the page or one container, on both axes at once, and its velocity is the change between frames, not smoothed. `scope` collects only what is created while its setup runs, and `delay` counts frames, so it never runs where there are none.
- The hooks of `@umber-style/motion/react` and `/vue` were checked in jsdom (React 19 with strict mode and hydration, Vue 3.5 with hydration), and on a server with no document; they were not run in a framework's own dev server or in Chromium. A value is made at the first render: its first argument, its source and its `compute` are read once (a `compute` that reads props or state sees them as they were at first). A value of a subtree that React brings back after it was hidden (an offscreen subtree) is destroyed with the unmount and does not come back. A render that never commits leaves its value listening to its inputs until they are collected. `useAnimate` stops only what its own function started: an animation started with the root `animate` in the same component is not stopped.
- `@umber-style/motion/react-hybrid` was checked in jsdom on the web (React 19, with a stand-in for `IntersectionObserver`), in Chromium for the scroll of the web (`packages/motion/src/hybridScroll.browser.test.tsx`), and on the React Native side with the animation library's mock and stand-ins for its hooks; it was not run on a device. Its types compile under both export conditions. It takes only what both platforms do: the web's options of `useMotionValue` (`unit`, `cache`), `useSpringValue` (`restDelta`, `restSpeed`) and `useInView` (a CSS `margin`, a `root` element) and the element form of `animate` are not in it, and a `margin` is pixels. The web's scroll hooks run in JavaScript, on the main thread, one write for each frame; the directive `'worklet'` is checked by a lint rule and a development warning, not by the types, and the warning reads the text of the function, so a build that rewrites it away (a minifier that drops directives) loses it. `useInView` waits for the container of `scroll` to render before it listens.
- The frame loop drives nothing by itself: `styleValue`, the derived values, `springValue` and `followValue` are what use it.
- The in-view fallback and the native triggers were checked in Chromium only (`packages/motion/src/trigger.browser.test.ts` and `timeline.browser.test.ts`); other browsers were not run.

<!-- readme:motion-limits end -->
