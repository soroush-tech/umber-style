# Triggers: on() and toggle()

A style that runs a motion when something happens to the element: hover, focus, press, a toggle, or coming into view. In every form the element's own style is the start and the values you give are the end.

## API

| Name     | What it is                                                   |
| -------- | ------------------------------------------------------------ |
| `on`     | The style of a trigger                                       |
| `toggle` | Sets, removes or flips the `data-on` attribute of an element |

```text
on(trigger: 'hover' | 'focus' | 'active' | 'toggle', values, { duration, easing?, delay?, reduce?, keep? }): style
on(trigger: 'enter', effect, { repeat? }?): style
toggle(element: Element, isOn?: boolean): boolean
```

- `trigger`: what runs the motion.
- `values`: the end values, properties with a single value.
- `effect`: what `animation()` or `animations()` returned.
- `duration`: milliseconds, or a time as text. Required.
- `easing`: CSS text. Default `ease`.
- `delay`: milliseconds, or a time as text. Default 0.
- `reduce`: `'end'` (the default) takes the transition away under reduced motion; `'none'` keeps it.
- `keep`: `true` or a list ([`keep`](#keep-the-transitions-the-element-already-has)). Default: none.
- `repeat`: of `enter`. Default `false`.
- `element`, `isOn`: the element of `data-on`, and the state to set. With no `isOn` it flips.

`on()` returns a style. It throws a `TypeError` in every build for a name that is not a trigger (the pressed state is `'active'`), for `keep` on `on('enter')` and for a `keep` that is not `true` or a list of the items below. `toggle()` returns the new state and throws nothing.

### Hover, focus and active

`on('hover' | 'focus' | 'active', values, { duration, easing, delay, reduce })` is a transition to the end values, under the engine's state keys: on the web they compile to `&:hover`, `&:focus-visible` and `&:active`, and React Native follows the same keys through its states, so it runs there too. The `transition` list has one entry for each property of `values`.

`values` takes properties with a single value; a block nested inside it is not a transition and is not supported.

Without [`keep`](#keep-the-transitions-the-element-already-has), two states on one element need one `transition` list. Each `on()` writes its own `transition`, so of two spread into one object (or given to `css()` or `styled` as a list) only the last is kept, and the first state changes at once. Join them with [`transitions()`](transition.docs.md#transition-and-transitions), after both.

- When both states change one property, the list has it twice and the last one wins, so a state cannot have a duration, easing or delay of its own for that property.
- The reduced-motion block is `transition: none` for the whole element: one result with `reduce: 'end'` turns the transitions of the other off under reduced motion too, even where that one has `reduce: 'none'`.

### `keep`: the transitions the element already has

`transition` is one property in CSS: a later rule replaces it, and no syntax adds to it. So a hover added to a component that has a transition of its own, in its `style` for example, takes that transition away. With `keep`, the engine joins the lists where the two styles meet. It is an option of `on('hover' | 'focus' | 'active' | 'toggle')`; the lists are joined on the web ([React Native](#keep-on-react-native) does not join). This is its first version, in 0.25.0: an earlier version ignores the option and replaces the transition, with no error.

`keep: true` keeps every transition. A list keeps what it names and drops the rest:

| An item of the list                             | What is written for it                                                              |
| ----------------------------------------------- | ----------------------------------------------------------------------------------- |
| A property (`'color'`, `'backgroundColor'`)     | The element's own transition of that property; one from `all` where it has no other |
| A full transition (`'left 0.2s ease 0s'`)       | The text, as given (`allow-discrete` too)                                           |
| What `transition()` or `transitions()` returned | Its transitions, with their timing                                                  |
| What `on()` for another state returned          | Its transitions, with their timing and their `reduce`                               |

Anything else, an `on('enter')` result too, is a `TypeError`. `on('enter')` takes no `keep`: it runs an animation.

A property that `on()` names is listed once, with the timing of `on()`. Several results with `keep` on one element need no `transitions()`: each adds its own, and what any of them keeps is kept. Where two states change one property, the element at rest has the timing of the weaker state (`toggle`, then `hover`, `focus`, `active`), and the stronger state has its own.

**What a component does to take part:**

- It writes its transition as the `transition` shorthand, in its own style (or in a `style` or `styled(Component)` over it). Longhands (`transitionProperty`, `transitionDuration`) are not read, and development warns.
- It writes its reduced-motion rule in the same style. A list it has in a state (`&:hover`), at a screen size or in its reduced-motion rule is joined there too.
- It gives the `style` or `className` it receives to the element that has the transition.

**Reduced motion.** Each entry keeps its own rule. Where the element has a list, the list under reduced motion is the one of the element's reduced-motion rule (its list itself where it has no such rule), then `<property> 0s` for each new entry, or the entry with its timing for `reduce: 'none'`. A property name or a full transition in `keep` does not override the element's reduced-motion rule. Where the engine holds no list, as for a component with plain CSS of its own, the new entries are written under `prefers-reduced-motion: no-preference` only, so a reduced-motion rule from outside stays; `reduce: 'none'` entries are written for everyone.

**Names that are not there.** A property in `keep` that the element has no transition for writes nothing, and development warns. A style compiled by itself, before it reaches an element, says nothing.

**Top level only.** A result with `keep` has no `transition` key of its own for the web: it holds a value that the engine composes, and only at the top level of a style object. Spread it (`{ ...hover }`) or give it as the style. Nested (`{ '&:hover': on(..., { keep: true }) }`) it writes no transition, and development reports it. Its type is `KeptOnStyle` (`KeptToggleOnStyle`), which `transitions()` does not take.

**Cost.** A component that composes pays about 2.1 to 2.4 times a plain `style` object per render, 1.3 times with the style memo; a component that does not pays nothing (measured in the core, [A value that composes](../../../docs/plain-javascript.md#a-value-that-composes)).

#### `keep` on React Native

In 0.25 a state with `keep` animates on React Native as it does without `keep`, and joins nothing: the component's transitions are not kept, and what `keep` names is not read. Joining is planned. The result carries the transition and the reduced-motion block of `on()` without `keep` in a `native` part, which the web drops. The binding also leaves out the composing value, and says in development that `--umber-keep:...` is dropped; the warning can be ignored. A state given in the `style` prop is not applied there, with or without `keep`.

An object has one `native` key, so of the `native` parts spread into one object only the last is kept: two results with `keep` (only the later transition runs, as without `keep`), a result with `keep` and `on('enter')` (one of the two is lost), or a result with `keep` and a `native` part of your own. Give them as separate arguments, `styled(View)(first, second)`. A `transition` written in the same object does not replace the one in the `native` part.

### Toggle

`on('toggle', values, options)` is the same under `&[data-on]`, and `toggle(element, isOn?)` sets, removes or flips the attribute and returns the new state. On React Native the binding reads the key as a state that the prop `data-on` tells (`useToggle()` from [`@umber-style/motion/react-native`](../../../docs/motion.md#react-native) gives it), and the transition runs through its driver.

### Enter

`on('enter', effect, { repeat })` starts an `animation()` effect when the element scrolls into view. It writes the native form, `timeline-trigger: --<name>-enter view() entry 0% exit 100%` and `animation-trigger: --<name>-enter play-once` (`play-forwards play-backwards` with `repeat`). The `<name>` is the effect's `animation-name`, so a list of animations is one trigger. The range is active the whole time any part of the element is in view, so a jump that lands anywhere inside it (an anchor link, `scrollIntoView`, a fast fling) starts the animation; with `repeat`, leaving the view entirely ends the range and the animation plays backwards.

A browser without `timeline-trigger` gets a fallback, written only under `@supports not (timeline-trigger: --x view())` and never beside the native rule: with both, a full-page capture, which has no scrolling, would play everything at once. The fallback holds the animation at its start (`animation-play-state: paused`, and a fill mode that applies before the start: `none` becomes `backwards`, `forwards` becomes `both`) and runs it under `[data-umber-in-view]`. Where script is off, nothing would set the attribute, so the same block also holds `@media (scripting: none)` with `animation-play-state: running`: the animation plays once on load (with `repeat` too), and the content appears. Under reduced motion with `reduce: 'end'`, it still does not move.

An observer sets that attribute while any part of the element is in view. There is one for the page, and it starts itself, so no code in the root of the app is needed. In a browser with no `timeline-trigger` it starts when `on('enter')` is called there, so also when the rule itself was written by a build or by a server; it also starts when the engine writes the rule in such a browser. A styled component of a server component calls nothing in the browser: under the `react-server` condition the server build of [`@umber-style/react`](../../../docs/server-rendering.md) renders, after each element whose styles hold `on('enter')`, a client component of this package that starts the observer. It finds the elements from the page's own stylesheets: it looks for the rules that end in `[data-umber-in-view]` inside the `@supports not` block, so a page whose CSS came from the server works the same. It reads the adopted style sheets too, and looks again when a `<style>` or a `<link rel=stylesheet>` is added or a linked file loads. On a server, and in a DOM with no `IntersectionObserver`, nothing starts by itself; the rule is written and that is all. With the native trigger, the CSS plays the animation, and no rule there reads the attribute, should an observer set it.

Types: `EnterOnStyle`, `EnterOptions`, `KeepItem`, `KeepOptions`, `KeptOnStyle`, `KeptToggleOnStyle`, `OnOptions`, `OnValues`, `StateKey`, `StateOnStyle`, `StateTrigger`, `ToggleOnStyle`.

## Examples

### Hover, focus and active

A button that fades in on hover:

```ts
const button = {
  opacity: 0.8,
  ...on('hover', { opacity: 1, backgroundColor: 'red' }, { duration: 200 }),
}
```

Two states on one element, with one `transition` list after both:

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

### `keep`: the transitions the element already has

A hover added to a component that has a transition of its own:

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

A list of what to keep, for two states:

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

### Toggle

A panel that `toggle()` opens and closes:

```ts
const panel = on('toggle', { opacity: 1 }, { duration: 200 })
// the end values are under &[data-on]; toggle() sets and removes the attribute
toggle(button) // flips it: data-on is set
toggle(button, false) // data-on is removed
```

### Enter

A card that fades in once when it comes into view:

```ts
const card = on('enter', animation({ keyframes: fade, duration: 400, fill: 'both' }), {
  repeat: false,
})
```

## Limits

- The fallback of `on('enter')` restarts the animation each time the element enters again (with `repeat`), where the native trigger plays it backwards when the element leaves. A transition on the same element is left alone. Nested under a selector (`&:hover`), the fallback's rule names that selector too, so the observer finds the element only while it matches: use `enter` on the element's own rule.
- The fallback lets an `enter` animation run without the observer only where `@media (scripting: none)` matches: script turned off. A bundle that is blocked or fails to load, or an error before the observer starts, leaves scripting on, and the element stays at its start, which may be invisible, in a browser without `timeline-trigger`. So does a browser without the `scripting` media feature.
- `on()` takes properties with a single value; a nested block in `values` is not a transition.
- `keep` of `on()` reads the `transition` shorthand of the styles the engine holds for the element. It does not see longhands, `Global`, a parent's selector, CSS from outside the engine, or the transition of another element than the one that gets the style. A property that a list names is matched by its own name or by `all`, not through a CSS shorthand (`background-color` is not found in `background 1s`). Under reduced motion, a list the element has at a screen size gives way to the list of its reduced-motion rule, in whatever order the element wrote the two. With the cache option that turns layers off, a name that is not there is not reported for an element with no transition at all. A timing given to `keep` as text does not follow when the element's changes. It was checked in Chromium only (`packages/motion/src/keep.browser.test.ts`), not under reduced motion or a screen size. On React Native it joins nothing in 0.25: a state animates as it does without `keep` ([`keep` on React Native](#keep-on-react-native)), checked by the shape of the result and not on a device or a simulator.
- The in-view fallback and the native triggers were checked in Chromium only (`packages/motion/src/trigger.browser.test.ts` and `timeline.browser.test.ts`); other browsers were not run.
