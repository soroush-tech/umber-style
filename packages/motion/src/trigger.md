# trigger.ts

## What it does

`on(trigger, ...)` returns a style object that runs a motion when something happens to the element:
a hover, a focus, a press, a toggle, or scrolling into view. `toggle(element, isOn?)` is the one
imperative half of `on('toggle')`: it sets or removes `data-on`.

## The model

The triggers are `hover`, `focus`, `active`, `toggle` and `enter`. Any other name is a `TypeError` in
every build, since it would write the key `@state undefined` with nothing said; the message says that
the pressed state is `active`.

Each result writes its own `transition`, so two states on one element are joined by the caller:
`{ ...hover, ...active, ...transitions([hover, active]) }`. A call that takes several states at once
is not part of the API.

With `keep` in the options of a state trigger, the result has no `transition` and no reduced-motion block for
the web: it holds a composing value that writes both where the style meets the element's, keeping the
transitions the element has (`keep.md`). React Native composes nothing, so the same result holds both as
written without `keep` in a `native` part, which the web drops. Without `keep` the output is what is
described here, unchanged. `on('enter')` with `keep` is a `TypeError`: it runs an animation.

There are two families, and they share one rule: **the element's own style is the start, the values
you pass are the end.**

- **`hover`, `focus`, `active`, `toggle`: a transition and a block of end values.** The `transition` list
  has one entry per property of `values` (kebab-case, the same duration, easing and delay, built with
  `transition()` and `transitions()`); the block is `at(state('hovered' | 'focused' | 'pressed'), values)`
  or `'&[data-on]'`. The state keys are the engine's, not selectors written here: on the web they compile
  to `&:hover`, `&:focus-visible` and `&:active`, and React Native follows them through the binding's
  states. `toggle` uses the selector key `&[data-on]`, which React Native reads as well: the binding treats
  an attribute key `&[data-name]` as a state that the prop `data-name` tells, so the block and its
  transition run through the binding's driver (`useToggle` of `@umber-style/motion/react-native` gives
  the prop).
- **`enter`: the animation of an effect, started by the element coming into view.** The native form is the
  design studio's: `timeline-trigger: --<name>-enter view() entry 0% exit 100%` and
  `animation-trigger: --<name>-enter play-once` (`play-forwards play-backwards` with `repeat`). `<name>` is
  the effect's `animation-name` with every character outside `[\w-]` replaced by `-`, so a list of
  animations is one trigger. The range is `entry 0% exit 100%`, not the studio's `entry 0% entry 100%`:
  it is active the whole time any part of the element is in view, so a jump that lands anywhere inside
  (an anchor, `scrollIntoView`, a fast fling) starts it, where the entry range alone, about one line of
  text tall, is passed over. With `repeat`, leaving the view entirely ends the range and plays backwards.
  - The **fallback exists only under `@supports not (timeline-trigger: --x view())`**, never beside the
    native rule: with both, a full-page capture, which has no scrolling, would play everything at once. It
    holds the animation at its start (`animation-play-state: paused`, and the fill mode made one that
    applies before the start: `none` becomes `backwards`, `forwards` becomes `both`), and runs it under
    `&[data-umber-in-view]` (`running`; with `repeat` it also holds `--umber-enter: repeat`, which the observer reads). The attribute is set by the observer of `inView.ts`, which finds the elements from this rule in the page's stylesheets.
  - **With script off, the fallback lets the animation run.** Nothing would set the attribute, so the
    element would stay at its first keyframe for ever. Inside the same `@supports not` block, after the
    paused declarations, `@media (scripting: none)` sets `animation-play-state: running`, and the
    animation plays once on load, with `repeat` too. It is plain CSS, so a compiled CSS file carries it
    and nothing runs it. Playing was chosen over writing the end state: it is one declaration for every
    fill and for a list, and it is what the reader with script sees. The reduced-motion block comes after
    and sets other properties, so it still decides what moves. A script that fails while scripting is on
    does not match the query, and the element stays held.
  - **The observer starts itself.** `animation-trigger` is a marked value with a handler (`enterTrigger`,
    as `dir()` does): when the engine writes the rule, the handler starts the runtime in a browser with no native trigger; the runtime finds the
    elements from the fallback rule in the stylesheets, not from the handler's selector (which is `&` on a
    page whose CSS came from the server). So no code in the app's root is needed. The handler writes the
    same declaration the native form needs. In a server component nothing of this runs in the browser:
    there the handler gives the component that does (`browserEffect`, `InViewStarter.ts`).
  - **React Native runs it from a `native` part** of the same style (dropped on the web, so the CSS above
    is unchanged). The binding reads `&[data-umber-in-view]` as a state that the prop `data-umber-in-view`
    tells, which `useInView` of `@umber-style/motion/react-native` sets. Once: `animation-play-state:
    paused` and the held fill until then, `running` under the state. With `repeat`: `animation-name: none`
    until then, and the name under the state, so each entry starts the animation again (it does not play
    backwards when the element leaves, as the native trigger does). The two trigger keys of the web form
    are dropped by the binding without a warning, for this part runs it.
- **Reduced motion** (`reduce`, `'end'` by default): a block under `prefers-reduced-motion: reduce`
  after the main declarations. For a transition it is `transition: none`, under the key of a transition
  (`REDUCED_TRANSITION`, not the animation's, so `animation()` and `on()` spread together keep both); for `enter` it is the block
  `animation()` already made (landed, or removed: see `animation.md`), moved to the end so that it comes after the fallback. The main
  declarations never change.

```mermaid
flowchart TD
  api["on(trigger, values or effect, options)"] --> known{"a trigger?"}
  known -->|no| err["TypeError"]
  known -->|yes| t{"trigger"}
  t -->|hover, focus, active| st["transition list + at(state key, values)"]
  t -->|toggle| tg["transition list + '&[data-on]': values"]
  st -->|keep| kp["composing value (keep.md) + native part: the transition list and the reduced-motion block"]
  tg -->|keep| kp
  t -->|enter| en["effect + timeline-trigger + animation-trigger (marked)"]
  en --> nat["native part: paused + held fill (or name none with repeat), '&[data-umber-in-view]': running (or the name)"]
  en --> fb["@supports not (timeline-trigger): paused + held fill, '&[data-umber-in-view]': running, '@media (scripting: none)': running"]
  en --> rule["engine writes the rule: with no native trigger, the handler starts the runtime, which reads the fallback rule from the stylesheets"]
  st --> rd{"reduce is end?"}
  tg --> rd
  fb --> rd
  rd -->|yes| media["+ @media (prefers-reduced-motion: reduce) block, last"]
  rd -->|no| done["style object"]
  media --> done
```

## Not here

- `values` takes properties with a single value; a nested block inside it is not a transition and is
  not supported.
- `enter` expects to be used on the element's own rule: nested under a selector (`&:hover`), the selector
  found in the stylesheet matches only while that selector does.
