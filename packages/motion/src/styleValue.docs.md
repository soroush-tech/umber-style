# styleValue()

A value that a style reads through a CSS variable, changed in place.

## API

| Name         | What it is                                         |
| ------------ | -------------------------------------------------- |
| `styleValue` | The value of `useStyleValue`, for plain JavaScript |

```text
styleValue(initial: number, { unit?, cache? }?): StyleValue
styleValue(initial: string, { cache? }?): StyleValue<string>

value.get()                  value.set(next)        value.jump(next)
value.on(event, listener)    value.getVelocity()    value.isAnimating()
value.destroy()
```

`styleValue(initial, { unit, cache })` is the same value as `useStyleValue`, for plain JavaScript: a number that a style reads through a CSS variable and that you change in place. It goes into a style as it is (`{ left: x }`, or inside a template string), the class never changes, and `x.set(120)` writes the variable on the elements that read it: on each styled element of a binding whose class reads the value, through the CSSOM (`element.style.setProperty`, about 0.005 ms a write), and in its rule on `:root` only when something the engine cannot see reads it (a `css()` class on a plain element, `apply()`, a global style). It never renders a `style` attribute in markup; see [No inline styles](../../../docs/no-inline-styles.md). A server declares nothing, so the reference shows the first number.

- `initial`: a number, a percentage as text, or CSS text. Required.
- `unit`: what is written after a number, `%` or letters such as `px`. Default: none.
- `cache`: the cache whose sheet holds the rule. Default: the one of the engine's prefix (`css`) in the document.

It throws a `TypeError` in a browser that has neither cache (it says to pass one), for a number that is not finite, for a unit that is not `%` or letters, and for text that is not one declaration value ([`transformValue`](transformValue.docs.md) says which).

`set(next)` changes the value, and `jump(v)` sets it and stops an animation of it. `on` takes `'change'`, `'animationStart'` and `'animationComplete'` and returns what removes the listener. `getVelocity()` is the speed between the last two frames that changed the value, and 0 once it has been still for 30 ms. `destroy()` removes the rule. A test drives the loop with `startManualClock()`: `advance(ms)` moves its clock and runs the frame that was asked for, and `stop()` gives the page back.

Types: `Cache`, `LivePercent`, `LiveValue`, `StyleValue`, `StyleValueCacheOption`, `StyleValueEvent`, `StyleValueInput`, `StyleValueOptions`.

## Examples

A value in a style, changed, listened to and destroyed:

```ts
const x = styleValue(0, { unit: 'px', cache })
const style = { transform: `translateX(${x})` } // the style never changes
x.set(120) // changes the declaration of its variable, in place
const stop = x.on('change', (value) => value)
x.getVelocity() // units per second
stop()
x.destroy() // removes the rule
```

## Limits

- A value that a plain element, `apply()`, a global style or keyframes read keeps its rule on `:root` in step on each `set`, which is the slower write (6.6 ms on a page of 12,000 elements, against 0.005 ms when only styled components read it): see [Writing styles](../../../docs/writing-styles.md#on-the-web).
- `styleValue` was checked in a DOM that parses style sheets (jsdom) and in Chromium (`packages/motion/src/styleValue.browser.test.ts`); other browsers were not run. A server and a browser name a value alike only when they make values in the same order; where there is no document the value declares nothing and the reference shows its first number. `getVelocity()` reads the timestamps of the frames, so a value changed outside the loop has one velocity for all changes made in one go.
