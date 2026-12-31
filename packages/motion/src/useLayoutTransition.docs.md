# useLayoutTransition()

Returns the props that make React Native animate a change of layout; on the web it returns no props. The pattern around it, for a size that pushes content, is in [Motion](../../../docs/motion.md#one-source-for-the-web-and-react-native).

## API

| Name                  | What it is                                          |
| --------------------- | --------------------------------------------------- |
| `useLayoutTransition` | Props to spread on each element whose frame changes |

```text
useLayoutTransition({ duration, easing?, delay?, isOptional?, prop? }): { [prop]?: transition }
```

- `duration`: milliseconds. Required.
- `easing`: any easing value or CSS text. Default `ease`.
- `delay`: milliseconds. Default 0.
- `isOptional`: `true` warns about nothing when no driver can run it. Default `false`.
- `prop`: the name the value comes under. Default `'layout'`.

It returns the props to spread, or none. With a driver configured, text that is not an easing throws a `TypeError`.

The hook takes its layout transition from the animation driver the app configured, `configure({ animated })` or `createStyle(theme, { animated })` with `animated` of `@umber-style/react-native/animated`, and returns no props when there is none. Configure it before the first component that calls the hook renders.

A library, or an app that may not have `react-native-reanimated`, imports the hook from its own subpath: `@umber-style/motion/react-hybrid/layout` (shared source) or `@umber-style/motion/react-native/layout`. Neither loads the animation library. The `react-hybrid` and `react-native` entries export the same hook, but their other hooks import `react-native-reanimated` and `react-native-worklets` at load, so those entries need both installed.

- `easing` is any easing value or CSS text (default `ease`, as `transition()` writes), and a spring, bounce, wiggle or overshoot runs the web's curve over `duration`. A changed `duration`, `easing` or `delay` gives a new transition, which the library takes at that update; the same values give the same object, an `easing` object written again in a render included. The web reads none of the options, its timing is the `transition` of the style.
- On the web build of a React Native app, where the props are given too, a cubic-bezier easing runs with its curve: `cubic-bezier()`, a bezier description, `ease` (the default), `ease-in`, `ease-out`, `ease-in-out` and `linear`.
- A component for which the animation is optional, such as one a library ships, passes `isOptional: true`: with no driver to run it, nothing is warned about, and the size changes at once. `useLayoutTransition({ duration: 200, isOptional: true })`.
- A component with a `layout` prop of its own takes the value under another name, `prop: 'layoutTransition'`, and the element is still given it as `layout`. See below.
- **Reduced motion** is left to the animation library: its layout transitions follow the system setting by default, and the hook changes nothing about it. In the source of react-native-reanimated 4.8.1 the setting is read once, when the library loads, and its `<ReducedMotionConfig>` can overwrite it while the app runs. A driver written by hand decides for itself. This was read in the source, not seen on a device or a simulator.

### A component with its own `layout` prop

The hook returns `{ layout }`, which would replace a `layout` prop that means something else to a component, such as the frame of a page. With the option `prop` the value comes under that name instead.

- On React Native the styled component whose element is a built-in component (`View`, `Text`, `Pressable` and the rest) or an animated one of the library gives that element the value as `layout`. The `layout` prop is still what the styles read, and no `shouldForwardProp` has to let the new name through.
- A styled component over a component of your own passes the value on under its name, so that component's `layout` prop arrives as it was. It animates when that component spreads the props it does not read onto a styled built-in component.
- A third-party native component, and `SafeAreaView`, count as components of your own: under another name they are not animated. Give them the default name.
- On the web the hook returns no props, under any name.

Types: `NativeLayoutTransition`, `NativeLayoutTransitionOptions`, `NativeLayoutTransitionProps`, `HybridLayoutTransition`, `HybridLayoutTransitionOptions`, `HybridLayoutTransitionProps`.

## Examples

The examples of the pattern, on the web and in one source for both, are in [Motion](../../../docs/motion.md#a-size-that-pushes-content).

### A component with its own `layout` prop

The transition under another name, so the component's own `layout` stays; `Box` is a `div` on the web and a `View` on React Native:

```tsx
const Flex = styled(Box)(({ layout }: { layout?: 'page' }) => ({
  native: { flex: layout === 'page' ? 1 : 0 },
}))

function Panel() {
  const transition = useLayoutTransition({ duration: 200, prop: 'layoutTransition' })
  return <Flex layout="page" {...transition} />
}
```

## Limits

- It was checked with the animation library's mock only, which runs no layout animation: it has not been seen on a device or a simulator.
- It animates the position and size of the elements that get the props, and nothing else: not their children, which take their final layout at once (text wraps again immediately), and not colours or other properties. It animates any change of that frame (a rotation, the keyboard, new content), not only the one you toggle.
- Entering and exiting animations are not part of it: an element that mounts or unmounts appears or goes at once.
- On the web build of a React Native app every other easing (`steps()`, `linear()`, spring, bounce, wiggle, overshoot) runs linear, and react-native-reanimated warns that it does not support it there. The library moves the element with `translate` and `scale` there, so its children stretch during the move. The curve reaches it through two properties it reads and does not document, checked in 4.9.0 only. This was read in the source, not run in a browser.
- It needs a styled component of a styling with the animated entry, or an animated component of the library. With no driver configured the hook returns no props, the size changes at once, and a development warning says so once (unless `isOptional`); a component that first renders before the driver is configured gets none until its options change or it mounts again. A plain `View` or a sheet entry does nothing with the props, and a `shouldForwardProp` that drops `layout` drops the transition (`@umber-style/is-prop-valid/react-native` keeps it).
- `styled(Animated.View)` and the library's other animated components are given `layout` as they are; a component you made animated yourself is wrapped a second time.
- A change of the system's reduced motion setting while the app runs reaches this hook after a restart (read from the library's source, not seen on a device), where `animation` and `transition` follow it at once.
- The type of `layout` depends on where the hook comes from. `@umber-style/motion/react-native` gives the library's type, so its own animated components take it. `@umber-style/motion/react-native/layout` (`NativeLayoutTransition`) and both `react-hybrid` entries (`HybridLayoutTransition`) give an opaque type: it is spread on an element of the styling, and TypeScript does not take it as the `layout` of the library's own animated components, or of `styled` over one. The `/layout` subpaths type-check without the animation library.
