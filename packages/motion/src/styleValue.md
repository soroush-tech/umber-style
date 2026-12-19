# styleValue.ts

## What it does

`styleValue(initial, options)` is the framework-free twin of `useStyleValue` of the React and Vue
bindings: a number that a style reads through a CSS variable, and that JavaScript changes without
rendering anything. It is the target that the animation of later tasks writes to (`springValue`, `followValue`, `animate`).

## The model

- **It is a live value.** It is made with `createLiveValue` of the core and then given members, so
  `isLiveValue` is true and the engine writes it into a style as the reference `var(--x, initial)`
  (`{ left: x }` and `` `${x}` `` alike). The class a style compiles to never depends on the number.
  The members are added to the same object, not to a copy: the core's `writeLiveValue` and `get` act on
  the object they are given, and a copy would have two places that hold the number.
- **The number is written on the elements that read it, by the core's `LiveRule`.** `declareLiveValue` writes
  one rule on `:root` in the theme layer, in the `<prefix>-values` style element, with the number it holds
  then; `set` calls `rule.set(text)`, which writes the variable (`element.style.setProperty`, through the
  CSSOM, never a `style` attribute in markup) on each element that a styled component of a binding attached
  to it, and changes the rule on `:root` only when the value is read where the engine cannot see the element
  (a `css()` class on a plain element, `apply`, a global style): see the core's `liveValue.md`. A
  hosted value (`react.ts`, `vue.ts`) and a value made by `styleValue` alike get this: both are the one
  `LiveRule`, and this file only calls `set`. A value no one reads keeps the first number in its rule.
- **The variable is `--<prefix>-value-m<n>`**, the name the bindings give with an id of their own. `n` is
  a counter in base 36, so two values of one module never share a name (a hash of the counter could).
  The `m` keeps it apart from the ids of the bindings, which are hashes. A server and a browser name a
  value alike only if they make values in the same order.
- **The cache** is `options.cache`, else the cache that the engine made for the prefix `css` in the
  document (`findCache`: the first cache of a prefix that writes into a style element of the page). In
  a browser with none, a `TypeError` says how to pass one: guessing a prefix would write the rule into a
  sheet no component reads. With no document (a server) there is nothing to look for, the prefix is
  `css` (or the given cache's), and `declareLiveValue` declares nothing: the reference falls back to
  `initial`, as it does for a server render of the hook.
- **A host can name it and declare it later.** The hooks of `react.ts` and `vue.ts` give a value a host through a symbol key of the options (`VALUE_HOST`, not in the entry and not in the public option types): the host names the variable from the framework's id, the value declares nothing when it is made, and hands back a `mount` that declares its rule with the number it holds (`hosted.md`). Without a host nothing changes, and the counter is not used for a hosted name.
- **A change is a different number.** `set` to what the value holds writes nothing and tells nobody.
  A percentage as text behaves as in the hook (the core owns the rules: unit from the text, `get()` as
  text, a number keeps the unit, a bad value is a `TypeError` and leaves the value as it was).
- **A text value is a different kind.** An `initial` that is text and not a percentage (`'#000'`, `'2rem'`,
  `'10px 20px'`) is made with `createLiveText` of the core: `get()` is the text, `set` and `jump` take text
  only (a number is a `TypeError`), there is no unit option, and `getVelocity()` is 0 because no change is
  measured (`set` takes its own short path: same text writes nothing, else it writes the declaration and
  tells `change`). The core validates the text as one declaration value, because it is written into class
  rules and into the rule of the variable. What a percentage is comes from the core (`isLivePercent`), so the
  two packages never disagree.
- **Velocity** is the change between the value as of the previous time and the value now, over the time
  between them, per second. A time is `time.now()` of `frame.ts`: the timestamp of the frame while a
  frame runs, so a value that a frame loop changes has a velocity per frame, and several changes in one
  time count once (the last). It is 0 for the first change (no time before it) and 0 when the last
  change is more than `MAX_VELOCITY_AGE` (30 ms) old: a value at rest has no speed, whatever it did.
- **Animations attach through a control.** There is no animation in this file. `readStyleValueControl`
  gives the later tasks `start(stop)` and `complete()`: `start` stops the animation that was running,
  keeps `stop` and fires `animationStart`; `complete` fires `animationComplete` unless the animation was
  stopped. `isAnimating()` is whether a stopper is held. The control is not in the entry of the package.
- **A read can be tracked.** `get()` adds the value to the set of a tracked run, when one is going
  (`trackStyleValueReads`, internal): how `transformValue` finds what its function reads. Reads inside this
  file (`set`, the listeners) go around it, so they are never dependencies. `readNumber` (the number of
  a held value) is exported for the derived values, and is not in the entry.
- **`jump(v)`** stops the animation (calls its `stop`, no `animationComplete`: it was cut, not finished)
  and sets the value. `set` does not stop an animation, because an animation moves the value by `set`.
- **`destroy()`** stops the animation, removes the rule and the listeners. After it `set`, `jump` and
  `on` do nothing and `get()` keeps the last number.
- **Scopes.** A value registers `() => value.destroy()` with the running `scope` (`scope.ts`), read when the
  scope stops so that a `destroy` a derived value or a driver wrapped runs too.

Decided: `set` takes a number or text, not a function of the previous value (the hook has one for
React's batching; here `set(x.get() + 1)` says the same). Rejected: a copy of the value per cache, a
`style` attribute for a "fast path", and writing the rule on first `set`.

```mermaid
flowchart TD
  make["styleValue(initial, options)"] --> findc{"options.cache?"}
  findc -->|yes| decl
  findc -->|no| doc{"document?"}
  doc -->|no, a server| nodecl["no rule: the reference falls back to initial"]
  doc -->|yes| found{"findCache(css, document)?"}
  found -->|no| err["TypeError: pass a cache"]
  found -->|yes| decl["declareLiveValue: one rule on :root"]
  decl --> setv["set(next)"]
  setv --> same{"same number?"}
  same -->|yes| nothing["nothing written"]
  same -->|no| write["setProperty in the rule, sample the velocity, emit change"]
  anim["control.start(stop)"] --> run["isAnimating, animationStart"]
  jumpv["jump(next)"] --> cut["stop(), no animationComplete"] --> setv
  run --> comp["control.complete()"] --> done["animationComplete"]
```
