# Effects

An effect writes values to a target on the [frame loop](../../../docs/motion.md#the-frame-loop-and-stylevalue). Each returns a cleanup, and none writes a `style` attribute or `element.style`.

## API

| Name           | What it is                                 |
| -------------- | ------------------------------------------ |
| `attrEffect`   | Writes attributes from values              |
| `propEffect`   | Writes properties of an object from values |
| `createEffect` | Makes an effect of your own                |

```text
attrEffect(element: Element, inputs): () => void
propEffect(target: object, inputs): () => void
createEffect(writer: (target, key, value) => void): (target, inputs) => () => void
```

An effect writes values to a target on the [frame loop](../../../docs/motion.md#the-frame-loop-and-stylevalue), and a listener runs your function when the page does something to an element. Each returns a cleanup, and none writes a `style` attribute or `element.style`. Where there is no window or no frames (a server) a listener listens to nothing, an effect writes nothing, and their cleanups do nothing.

**`attrEffect(element, inputs)`** writes attributes from values. A key of `inputs` is the attribute in camel case (`ariaValuenow` writes `aria-valuenow`, `dataValue` writes `data-value`); a value is a `StyleValue` or a derived value (written again after each change) or a number or text (written once). It writes in the `render` step of the frame, at most once per frame for each effect, however many inputs changed in it. It refuses `style` and any `on` attribute with a `TypeError`, before it writes anything: a style is a class, not an attribute, and a handler is not data. **`propEffect(target, inputs)`** is the same for properties of an object (a text node's `textContent`, a canvas object) and refuses `style` and `__proto__` with a `TypeError`. **`createEffect(writer)`** makes an effect of your own from `writer(target, key, value)`; `attrEffect` and `propEffect` are made with it, and it throws nothing itself. No parameter has a default.

Types: `Effect`, `EffectInput`, `EffectSource`, `EffectWriter`.

## Examples

A progress bar's attributes and a label's text, written from one value:

```ts
const percent = styleValue(0, { cache })
const stopAttrs = attrEffect(bar, { role: 'progressbar', ariaValuenow: percent })
const stopText = propEffect(label, { textContent: percent })
percent.set(40) // one write of each in the next frame, however many times it changes
```

An effect of your own, and what `attrEffect` refuses:

```ts
const logEffect = createEffect<string[]>((log, key, value) => {
  log.push(`${key}=${value}`)
})
const stopLog = logEffect(written, { size: styleValue(3, { cache }), kind: 'dot' })
// attrEffect(bar, { style: 'color: red' }) and { onclick: '...' } are a TypeError
```

## Limits

- `attrEffect` refuses `style` and `on` attributes, but writes any other attribute as given: a URL attribute such as `href` or an `innerHTML` property is the caller's to keep safe.
