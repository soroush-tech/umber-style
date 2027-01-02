# rtl()

The plugin that writes both directions of a style in one class. How to set it up is in [Right to left](../../../docs/right-to-left.md).

## API

```text
rtl(options?: RtlOptions): RtlPlugin
```

`options` are the switches below. Each is `true` by default, except `urls`, which is `false`. A switch given as `undefined` keeps its default. It returns one plugin for every binding: a `CachePlugin` of the web with the members `native` and `nativeSides`. Its name holds each switch that differs from its default. It throws nothing.

Types: `RtlOptions`, `RtlPlugin`, and `CachePlugin` of the core, exported again.

### What it writes on the web

- **A declaration that differs for the other side** (`margin-left: 8px`, `padding: 1px 2px 3px 4px`, `text-align: left`) is written as it is under `:where(:dir(ltr))` and flipped under `:where(:dir(rtl))`. One that is the same both ways (`margin: 0`, `padding: 12px`, `border-width: 1px`, `text-align: start`, `cursor: pointer`) and one with no side (`color`) stay in the class itself, in their place.
- **A later declaration wins, as without the plugin.** The rules of a direction come after the rule of the class and are as strong, so a declaration that follows one written there, and may override it, is written there too, after it. In `{ padding: '1px 2px 3px 4px', paddingTop: 9 }` the class holds `padding-top: 9px`, and each direction its `padding` followed by `padding-top: 9px`, so the top is 9px in both directions. The same holds for a shorthand after a flipped longhand (`marginLeft: 8`, then `margin: 0`), for a logical property after a flipped one, and for a list of styles that are merged. Which declarations may override each other is read from the first word of their names (`padding` and `padding-top`), with `top`, `right`, `bottom` and `left` taken with `inset`, and `all` with every property but a custom one.
- **The plugin never changes which rule wins.** `:where()` adds no specificity, so a direction rule is as strong as the class it came from (`.c:where(:dir(rtl))` is `.c`), and a pseudo-class you wrote still counts (`.c:hover:where(:dir(rtl))` is as strong as `.c:hover`). A rule of your own CSS wins or loses against a component with `rtl()` in `configure` as it does without it, and so does a rule that another component writes.
- **A browser without `:dir()`** drops the rules that have it (or, in one that reads `:where()` as a forgiving list, they match nothing), and `@supports not selector(:dir(ltr))` gives it the left-to-right declarations: an app that is not mirrored there, never a broken one.
- **With `rtl()`, write `dir()` for a value per direction.** A rule you write by hand whose selector names a direction (`[dir` or `:dir(` anywhere in it, at any nesting: `'[dir="rtl"] &'`, `'&:dir(rtl)'`) is flipped like any other, so its value is flipped twice; in development `console.warn` says so once for each selector, when a declaration under it is actually changed by the plugin (`transform: 'scaleX(-1)'` and `color` are written the same both ways, so they are not warned about), and production says nothing. Without the plugin there is nothing to flip, and `'&:dir(rtl)'` is the better of the two selectors: it follows the nearest element that has a `dir`, as `Direction` sets it, where `'[dir="rtl"] &'` follows any ancestor that has one.

### The switches

A property of one side becomes the same property of the other side, never a logical property, so the CSS runs in every browser it ran in before. One switch for each kind, all on by default except `urls`:

| Switch               | What flips                                                                                                                                                                  |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `margin`             | `margin-left` and `margin-right`; of four values of `margin`, the second and the fourth; the same of `scroll-margin`                                                        |
| `padding`            | `padding-left` and `padding-right`; of four values of `padding`, the second and the fourth; the same of `scroll-padding`                                                    |
| `inset`              | the properties `left` and `right`; of four values of `inset`, the second and the fourth                                                                                     |
| `border`             | `border-left` and `border-right` with their `-width`, `-color` and `-style`; of four values of `border-width`, `border-color` and `border-style`, the second and the fourth |
| `borderRadius`       | the corners `border-top-left-radius` and the like; the corners of `border-radius`, on both axes of the `a / b` form (`8px 0 0 8px` is `0 8px 8px 0`)                        |
| `float`              | `left` and `right` in `float` and `clear`                                                                                                                                   |
| `textAlign`          | `left` and `right` in `text-align`                                                                                                                                          |
| `direction`          | `ltr` and `rtl` in `direction`                                                                                                                                              |
| `boxShadow`          | the horizontal offset of each shadow of `box-shadow` (`3px 4px 5px black` is `-3px 4px 5px black`)                                                                          |
| `textShadow`         | the horizontal offset of each shadow of `text-shadow`                                                                                                                       |
| `translateX`         | the argument of `translateX()` and the first argument of `translate()` and `translate3d()` in `transform`; the first value of the `translate` property                      |
| `backgroundPosition` | `left` and `right`, and a horizontal percentage (`25%` is `75%`), in `background-position` and `background-position-x`                                                      |
| `cursor`             | `e-resize` and `w-resize`, `ne-resize` and `nw-resize`, `se-resize` and `sw-resize`, `nesw-resize` and `nwse-resize`                                                        |
| `urls`               | off by default: `left`, `right`, `ltr` and `rtl` as words of the address of a `url()` (`chevron-left.svg` is `chevron-right.svg`), in any declaration                       |

A negated value that is not a number is multiplied by -1: `translateX(var(--shift))` is `translateX(calc(-1 * var(--shift)))`, and a bare `var()` as the horizontal offset of a shadow is negated the same way (`inset var(--w) 0 0 red` is `inset calc(-1 * var(--w)) 0 0 red`, with a fallback too, in every shadow of a list). A `var()` that may be the colour of a shadow is told from an offset by the rest of the shadow: with no colour written, a `var()` at the end of the shadow is its colour (`inset var(--w) 0 0 var(--c)` flips `var(--w)`, the shape a theme gives), else a `var()` at the start is (`var(--c) 2px 2px` flips `2px`). A declaration of a property of this table whose value is the same both ways is written once, in the class itself. Two classes keep their order: the rules of a class are written together, and a direction rule is as strong as the class rule, so `margin: 0` of a later class wins over a flipped `margin-left` of an earlier one, and a flipped side of a later class over `margin: 0` of an earlier one, as without the plugin.

**Animations.** An animation whose steps hold a declaration that flips is written twice: as it is, under its name, and flipped, under another name. A class that names it writes its `animation` under each `:where(:dir())` with the name of that direction.

### What never flips

- Logical properties (`margin-inline-start`, `padding-inline`, `inset-inline-end`, `border-start-end-radius`), and the values `start` and `end` (`text-align: start`, `float: inline-start`): they follow `dir` already.
- Vertical values: `top`, `margin-top`, `translateY()`, the vertical offset of a shadow, `background-position-y`, a vertical percentage.
- Unknown properties, custom properties (`--side: left`) and class names.
- A percentage inside a function: `calc(10% + 2px)` in `background-position`, the stops of a gradient.
- A `dir()` value, and a `keep()` value.

### `native`, for React Native

- `rtl()` has a plain member `native(style, { dir, isAlignMirrored })` that the React Native binding calls for each style a styled component and `useStyle` resolve (and only when a configured plugin has one: with none a component reads no context and its styles are unchanged). Under `rtl` a key that names a side becomes the start or the end that is on the other one (`marginLeft` is `marginStart`, `right` is `end`, `borderTopLeftRadius` is `borderTopStartRadius`), and a side of `dir()` or `keep()` the one on the side it names (`marginLeft: keep(8)` is `marginEnd: 8`). Of two keys that come to one, the later wins. It also flips what else the platform does not mirror: the `translateX` of `transform` (and the horizontal part of a `{ translate: [x, y] }`), the horizontal offset of `boxShadow`, the width of `shadowOffset` and of `textShadowOffset`, and `left` and `right` of the `textAlign` of a `TextInput`. For every other component the platform swaps `left` and `right` of `textAlign` itself, whatever the switch `textAlign` says: a plain one is passed on as it is written, and a side of `dir()` or `keep()` is passed on swapped, so that it ends where it is written. The platform mirrors rows, alignment and the start and end forms under `direction`, so the plugin leaves those ([what `Direction` mirrors](../../../docs/right-to-left.md#what-direction-mirrors)). A live value (`useStyleValue`) under `translateX` is left as it is in both directions; [`dir()` with a derived value](dir.docs.md#examples) mirrors it. The switches `margin`, `padding`, `inset`, `border`, `borderRadius`, `translateX`, `boxShadow` (for `shadowOffset` too), `textShadow` and `textAlign` turn each kind off; the other switches have nothing to flip there.
- `nativeSides(style, context)` is the same for the `style` prop: the keys that name a side and the `dir()` and `keep()` values only, so a style that went through `native` before, and is passed on as a prop, is not flipped twice.
- **`plugins`** is typed in `configure` of the React Native binding as a list of `NativePlugin`: a `name` and an optional `native(style, { dir, isAlignMirrored })`, which is called once for a style and a context, and an optional `nativeSides` with the same arguments. `isAlignMirrored` is false for a `TextInput` only.

## Examples

One switch off and one on:

```ts
configure({ plugins: [rtl({ cursor: false, urls: true })] })
```

## Limits

<!-- readme:rtl-limits start -->

- `:dir()` is supported in every major browser from late 2023 (no version was checked here: see [Browser support](../../../docs/browser-support.md)). An older browser gets the left-to-right layout through the fallback, whatever `dir` says. A browser that knows neither `:dir()` nor `@supports selector()` gets neither the rules of a direction nor the fallback: no declaration with a side applies there.
- A class with a declaration that flips has a rule for each direction and one for the fallback, beside the rule of the class (where it has declarations that stay there). A declaration that follows a flipped one and may override it is written up to four times: once in each of these rules.
- A direction rule adds no specificity (`.class:where(:dir(rtl))` is as strong as `.class`), so it never wins where the plain declaration would have lost. `:where()` is supported in Chrome 88, Firefox 78 and Safari 14, wider than `:dir()`.

<!-- readme:rtl-limits end -->

- The plugin is applied to a cache that any copy of `@umber-style/core` made, also by an engine of another copy (an entry that bundles its own engine). A cache that no copy made (a plain object shaped like one, given as `cache` to `configure`) gets no plugin: development warns once, naming the plugins, and production writes the styles without them.
- The escapes for one declaration are `dir()` and `keep()`; for a whole area, `Direction dir="ltr"`.
- A value held in a theme token is not seen: the plugin is given `var(--shadow)`, not the shadow. Use `dir()` for a value that differs by direction, or `keep()` for one that must not flip.
- Where a shadow has no colour written, a `var()` that is its offset can be [taken for the colour](#the-switches): `var(--x) 0 0` is not flipped. Write the colour, or the offset as `calc(var(--x))`.
- Not flipped: the `background` shorthand, `rotate()`, `skewX()`, a value that holds four sides in one `var()`, and words in another case than lowercase (`url(Left.png)`).
- The native plugin runs over the styles of styled components and the entries `useStyle` returns. The `contentContainerStyle` of a styled component is treated as its `style` prop is (the other style props of a list, such as `columnWrapperStyle`, and a component that is not styled are not: give them an entry of `useStyle`). `css()` and `apply()` run no render, so no plugin runs there, and a `dir()` or `keep()` value in them stays an object. In the `style` prop of a component the sides are mirrored and a `dir()` or `keep()` value is resolved; `transform`, `boxShadow`, `shadowOffset`, `textShadowOffset` and the `textAlign` of a `TextInput` are not flipped.
- On React Native a style resolved under one `Direction` and given to an element under another keeps the sides of the first.
- On React Native only the platform's own `TextInput` is known as an input. In a component of yours that renders one, and in what `useStyle` returns (a sheet does not know its element), `textAlign` is made for a `Text`: under `rtl`, `left` and `right` end on the other side in an input. Style the `TextInput` itself.
- On React Native a side of `dir()` or `keep()` in `textAlign` is made for the `Direction` of the component that names it. A `Text` that takes it from a styled component around it, across a `Direction` of the other way, shows it on the other side.
- The warning for a rule that names a direction tests the text `[dir` or `:dir(` in its selector: `[direction=...]` matches too. A step of an animation is flat and its selector is its offset, so it never names a direction.
- With `urls` on, a word of the host name of an address (`left.example.com`) flips too.
