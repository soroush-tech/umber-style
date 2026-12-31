# Right to left

After this page you can render an app in a right-to-left language with the same components, on the web and on React Native, switch the direction at run time by changing one attribute, keep an area that never flips, give a property a value of its own for each direction, keep a value that never flips, use both with or without the plugin, and say what is not flipped.

## One configure, both directions

`configure` takes `plugins`: each declaration that the default style writes goes through them, after a style object becomes declarations and before they are written as text. `@umber-style/rtl` is such a plugin.

```sh
pnpm add @umber-style/rtl
```

```tsx
import { configure, Direction, styled } from '@umber-style/react'
import { dir, rtl } from '@umber-style/rtl'

configure({ prefix: 'app', plugins: [rtl()] })

const Item = styled('li', { name: 'Item' })({
  marginLeft: 8,
  textAlign: 'left',
  color: 'teal',
  marginTop: dir({ ltr: 2, rtl: 4 }),
})

export function List() {
  return (
    <ul>
      <Item>One</Item>
      <Direction dir="ltr">
        <Item>Two</Item>
      </Direction>
    </ul>
  )
}
```

Both items have the class `app-item-root-kbbqj1`, which holds both directions:

```css
@layer app-components {
  .app-item-root-kbbqj1 {
    color: teal;
  }
}
@layer app-components {
  .app-item-root-kbbqj1:where(:dir(ltr)) {
    margin-left: 8px;
    text-align: left;
    margin-top: 2px;
  }
}
@layer app-components {
  .app-item-root-kbbqj1:where(:dir(rtl)) {
    margin-right: 8px;
    text-align: right;
    margin-top: 4px;
  }
}
@layer app-components {
  @supports not selector(:dir(ltr)) {
    .app-item-root-kbbqj1 {
      margin-left: 8px;
      text-align: left;
      margin-top: 2px;
    }
  }
}
```

(`packages/react/src/style/rightToLeft.docs.test.tsx`.)

- **A declaration that differs for the other side** (`margin-left: 8px`, `padding: 1px 2px 3px 4px`, `text-align: left`) is written as it is under `:where(:dir(ltr))` and flipped under `:where(:dir(rtl))`. One that is the same both ways (`margin: 0`, `padding: 12px`, `border-width: 1px`, `text-align: start`, `cursor: pointer`) and one with no side (`color`) stay in the class itself, in their place.
- **A later declaration wins, as without the plugin.** The rules of a direction come after the rule of the class and are as strong, so a declaration that follows one written there, and may override it, is written there too, after it. In `{ padding: '1px 2px 3px 4px', paddingTop: 9 }` the class holds `padding-top: 9px`, and each direction its `padding` followed by `padding-top: 9px`, so the top is 9px in both directions (`packages/rtl/src/index.test.ts`, `packages/react/src/style/rtl.browser.test.tsx`). The same holds for a shorthand after a flipped longhand (`marginLeft: 8`, then `margin: 0`), for a logical property after a flipped one, and for a list of styles that are merged. Which declarations may override each other is read from the first word of their names (`padding` and `padding-top`), with `top`, `right`, `bottom` and `left` taken with `inset`, and `all` with every property but a custom one.
- **The plugin never changes which rule wins.** `:where()` adds no specificity, so a direction rule is as strong as the class it came from (`.c:where(:dir(rtl))` is `.c`), and a pseudo-class you wrote still counts (`.c:hover:where(:dir(rtl))` is as strong as `.c:hover`). A rule of your own CSS wins or loses against a component with `rtl()` in `configure` as it does without it, and so does a rule that another component writes (`packages/react/src/style/rtl.browser.test.tsx`).
- **The browser picks** by the `dir` attribute of the nearest element that has one. The app writes `dir` (and `lang`) on `<html>` itself: in the root layout of Next.js (`<html lang="fa" dir="rtl">`), in the template of Vike, and with `document.documentElement.dir = 'rtl'` when the user changes language. That is an attribute change: no render, no new class, and the server render and the hydration are the same for both directions.
- **An area of the other direction** (a canvas, a map, a code sample) sits in `Direction`, which `@umber-style/react` and `@umber-style/vue` export (see [React](react.md#direction) and [Vue](vue.md#direction)): a `div` with `dir`, whose class has `display: contents`, so it takes no space. It has no context, so it works the same in server components, a server render and the browser. An app may also wrap itself in one instead of writing `dir` on `<html>`. `ThemeProvider` has no direction. `Direction` is not in `@umber-style/rtl`: the package is the plugin and `dir()` only, knows no framework and has no peer.
- **`dir({ ltr, rtl })`** gives a property a value of its own for each direction, written as it is given and never flipped. A side left out writes nothing for that direction: `marginLeft: dir({ rtl: 2 })` writes `margin-left: 2px` in right to left only. It works with `rtl()` in `configure` and without it (see [Without the plugin](#without-the-plugin)), so a library can use it not knowing how the app is configured (`packages/rtl/src/dir.test.ts`).
- **`keep(value)`** is a value that is never flipped: `left: keep(0)` writes one plain declaration, as it is given, for both directions, with `rtl()` and without it, where `rtl()` would write a pair under `:dir()` for `left`. It goes in any declaration, at any nesting, and has no development error (`packages/rtl/src/keep.test.ts`).
- **With `rtl()`, write `dir()` for a value per direction.** A rule you write by hand whose selector names a direction (`[dir` or `:dir(` anywhere in it, at any nesting: `'[dir="rtl"] &'`, `'&:dir(rtl)'`) is flipped like any other, so its value is flipped twice; in development `console.warn` says so once for each selector, when a declaration under it is actually changed by the plugin (`transform: 'scaleX(-1)'` and `color` are written the same both ways, so they are not warned about), and production says nothing (`packages/rtl/src/index.test.ts`). Without the plugin there is nothing to flip, and `'&:dir(rtl)'` is the better of the two selectors: it follows the nearest element that has a `dir`, as `Direction` sets it, where `'[dir="rtl"] &'` follows any ancestor that has one.
- **A browser without `:dir()`** drops the rules that have it (or, in one that reads `:where()` as a forgiving list, they match nothing), and `@supports not selector(:dir(ltr))` gives it the left-to-right declarations: an app that is not mirrored there, never a broken one.

In Chromium, an element under `dir="rtl"` has the mirrored box of the same element under `dir="ltr"` (position, margins, paddings, border widths, corners, translation); an area under `Direction dir="ltr"` in a right-to-left page is not mirrored; changing `<html dir>` mirrors the page with no render; the style prop still beats the classes of a component, and the props class the base class, in both directions; and with only the rules a browser without `:dir()` keeps, the box is the left-to-right one; a button that a group rounds, and a component that a rule of the app restyles, are the same with `rtl()` as without it (`packages/react/src/style/rtl.browser.test.tsx`). The Next.js App Router fixture `fixtures/next-rtl` renders a server component and a client component under `<html dir="rtl">`, and both again under `Direction dir="ltr"` in a server component: the first HTML has the classes of the hydrated page, the page boxes start from the right and those of the area from the left; a button of a client component writes `dir="ltr"` on `<html>`, and the page boxes then start from the left with the same classes, and no client box renders again; in the production build and in the development server (`e2e/helpers/rtl.ts`).

## Without the plugin

The functions of `@umber-style/rtl` work whether or not `rtl()` is in `configure`, so a library that depends on the package works in an app that never configured it:

- **`dir({ ltr, rtl })`** is written for each direction under `:where(:dir(ltr))` and `:where(:dir(rtl))`, with the same `@supports not selector(:dir(ltr))` fallback that `rtl()` writes. One side only writes that side only (and its fallback, when it is the left-to-right one). When both sides are the same value, one plain declaration is written; with `rtl()` each side is written under its direction also then. With the plugin or without it, a later declaration that may override a `dir()` value is written in the rules of its directions too, after it.
- **`keep(value)`** writes the value as it is given, in one plain declaration.
- Nothing else is written for a declaration that has a side: `marginLeft: 8` stays `margin-left: 8px` in both directions. Only `rtl()` flips.
- Neither is reported in development.
- A step of an animation holds declarations only, so `dir()` and `keep()` cannot be given there, with the plugin or without it.

## What flips

A property of one side becomes the same property of the other side, never a logical property, so the CSS runs in every browser it ran in before. One switch for each kind, all on by default except `urls`:

| Switch               | What flips                                                                                                                                                                  |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `margin`             | `margin-left` and `margin-right`; of four values of `margin`, the second and the fourth                                                                                     |
| `padding`            | `padding-left` and `padding-right`; of four values of `padding`, the second and the fourth                                                                                  |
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

```ts
configure({ plugins: [rtl({ cursor: false, urls: true })] })
```

A negated value that is not a number is multiplied by -1: `translateX(var(--shift))` is `translateX(calc(-1 * var(--shift)))`, and a bare `var()` as the horizontal offset of a shadow is negated the same way (`inset var(--w) 0 0 red` is `inset calc(-1 * var(--w)) 0 0 red`, with a fallback too, in every shadow of a list). A `var()` that may be the colour of a shadow is told from an offset by the rest of the shadow: with no colour written, a `var()` at the end of the shadow is its colour (`inset var(--w) 0 0 var(--c)` flips `var(--w)`, the shape a theme gives), else a `var()` at the start is (`var(--c) 2px 2px` flips `2px`). A declaration of a property of this table whose value is the same both ways is written once, in the class itself. Two classes keep their order: the rules of a class are written together, and a direction rule is as strong as the class rule, so `margin: 0` of a later class wins over a flipped `margin-left` of an earlier one, and a flipped side of a later class over `margin: 0` of an earlier one, as without the plugin (`packages/react/src/style/rtl.browser.test.tsx`). Each case and each switch on and off is in `packages/rtl/src/index.test.ts` and the tests of the module of its kind.

**Animations.** An animation whose steps hold a declaration that flips is written twice: as it is, under its name, and flipped, under another name. A class that names it writes its `animation` under each `:where(:dir())` with the name of that direction.

## React Native

React Native has no CSS, so no `:dir()`: the platform mirrors layout itself under the `direction` style of a `View`. The same `rtl()` of the root, given to `configure` of `@umber-style/react-native`, flips what the platform does not mirror; `Direction` of `@umber-style/react-native` only sets the direction (see [React Native](react-native.md#direction)).

```tsx
import { configure, Direction, styled } from '@umber-style/react-native'
import { dir, rtl } from '@umber-style/rtl'
import { Text } from 'react-native'

configure({ plugins: [rtl()] })

const Label = styled(Text, { name: 'Label' })({
  marginLeft: 4,
  textAlign: 'left',
  transform: [{ translateX: 8 }],
  shadowOffset: { width: 3, height: 1 },
  marginTop: dir({ ltr: 2, rtl: 4 }),
})

export function Screen() {
  return (
    <Direction dir="rtl">
      <Label>One</Label>
      <Direction dir="ltr">
        <Label>Two</Label>
      </Direction>
    </Direction>
  )
}
```

`Label` in the right-to-left area gets `{ marginLeft: 4, textAlign: 'right', transform: [{ translateX: -8 }], shadowOffset: { width: -3, height: 1 }, marginTop: 4 }`; in the area inside it, the style as it is written, with `marginTop: 2` (`packages/react-native/src/rtl.test.tsx`). The one object that `rtl()` returns is accepted by `configure` of the web binding and of React Native (`packages/react-hybrid/src/rtl.test.tsx`).

- **`Direction`** renders a `View` whose style is `{ direction }`: the platform mirrors the layout of that subtree at once (margins, padding, `left` and `right`, border edges, `row` layouts). It also gives the direction to the styled components and `useStyle` of the binding below it, which read it only when a configured plugin has `native`; the context that carries it is the binding's own and is not exported. A `Direction` inside another sets its own subtree. Changing `dir` is a render below it: no reload, no `I18nManager`.
- **`rtl()`** has a plain member `native(style, { dir })` that the React Native binding calls for each style a styled component and `useStyle` resolve (and only when a configured plugin has one: with none a component reads no context and its styles are unchanged). Under `rtl` it flips only what the platform does not mirror: the `translateX` of `transform` (and the horizontal part of a `{ translate: [x, y] }`), the width of `shadowOffset` and of `textShadowOffset`, and `left` and `right` of `textAlign`. Layout is never flipped by the plugin: the platform does it under `direction`, so there is no double flip. The switches `translateX`, `boxShadow` (for `shadowOffset`), `textShadow` and `textAlign` turn each kind off; the other switches have nothing to flip there.
- **`dir({ ltr, rtl })`** picks its side from the nearest `Direction` for any property and is never flipped; one side only gives that side only, and the key is left out in the other direction. Under left to right (and with no `Direction`) it is its `ltr` side. It does this with `rtl()` in `configure` and without it: with no plugin, a styled component or `useStyle` whose styles hold one reads the `Direction` for it, and one whose styles hold none reads nothing (`packages/react-native/src/rtl.test.tsx`). Write each side as a native value (`2`, not `'2rem'`).
- **`keep(value)`** is the value as it is given, in both directions, with `rtl()` and without it, and `rtl()` never flips it. It also takes a transform list, for a translation that the platform has already mirrored (a shift measured from a layout, which React Native has laid out from the right): `transform: keep([{ translateX: shift }, { scaleX: scale }])` stays as written under `rtl()`, where `transform: [{ translateX: shift }]` is flipped. It goes in a style of `@umber-style/react-native` and in the `native` part of a shared style; a web style and the top of a shared style still reject it, since a web `transform` is text (`packages/rtl/src/nativeFlips.test.ts`, `packages/react-native/src/rtl.test.tsx` and, for the types, `packages/umber-style/src/keepTransform.test.ts`).

```ts
import { keep } from '@umber-style/rtl'
import type { SharedStyleObject } from '@umber-style/react-hybrid'

export const indicator = (shift: number, scale: number) =>
  ({
    native: { transform: keep([{ translateX: shift }, { scaleX: scale }]) },
  }) satisfies SharedStyleObject
```

- **`plugins`** is typed in `configure` of the React Native binding as a list of `NativePlugin`: a `name` and an optional `native(style, { dir })`, which is called once for a style and a direction.

### What `Direction` does without the plugin

| Platform     | Without `rtl()` in `configure`                                                                                                                                                                              | With it                                                                                                                        |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Web          | The `dir` attribute: text direction and logical properties follow it; physical properties (`margin-left`, `left`, `text-align: left`) do not flip; `dir()` is written for each direction, `keep()` as given | Each declaration that differs for the other side is written for both directions under `:dir()`; `dir()` and `keep()` as before |
| React Native | The platform mirrors layout (margins, padding, `left` and `right`, borders, `row`); `dir()` takes the side of the `Direction`, `keep()` is the value as given                                               | The plugin also flips transforms, shadow offsets and `textAlign`                                                               |

## What never flips

- Logical properties (`margin-inline-start`, `padding-inline`, `inset-inline-end`, `border-start-end-radius`), and the values `start` and `end` (`text-align: start`, `float: inline-start`): they follow `dir` already.
- Vertical values: `top`, `margin-top`, `translateY()`, the vertical offset of a shadow, `background-position-y`, a vertical percentage.
- Unknown properties, custom properties (`--side: left`) and class names.
- A percentage inside a function: `calc(10% + 2px)` in `background-position`, the stops of a gradient.
- A `dir()` value, and a `keep()` value.

## Server rendering

Nothing changes: one class holds both directions, so a server render, prerendered or not, sends the same CSS for a right-to-left page as for a left-to-right one, and the hydration finds the same classes. Server components write through the default style, so they follow `configure({ plugins })` as client components do. `configure` is once for the program and its plugins are the default style's alone: `createCache`, `createStyle` and `createEngine` take none. The names of the plugins are part of the stamp of the options of the default style's cache, so a browser with other plugins than the server throws an error that names them.

## What `@umber-style/rtl` exports

<!-- readme:rtl-api start -->

| Export                    | What it is                                                                                                                                                                                                                                                             |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `rtl(options?)`           | The plugin of `configure({ plugins })`, one object for every binding: each declaration that differs for the other side is written under `:where(:dir(ltr))` as it is and under `:where(:dir(rtl))` flipped. `options` are the switches that turn each kind of flip off |
| `dir({ ltr, rtl })`       | A value of its own for each direction, written as given and never flipped; with `rtl()` or without it                                                                                                                                                                  |
| `keep(value)`             | A value that is never flipped: one plain declaration as it is given, with `rtl()` or without it                                                                                                                                                                        |
| `RtlOptions`, `DirValues` | The types of the options of `rtl()` and of the argument of `dir()`                                                                                                                                                                                                     |
| `Direction`               | Not in this package: `@umber-style/react`, `@umber-style/vue` and `@umber-style/react-native` export it                                                                                                                                                                |

<!-- readme:rtl-api end -->

## Limits

<!-- readme:rtl-limits start -->

- `:dir()` is supported in every major browser from late 2023 (no version was checked here: see [Browser support](browser-support.md)). An older browser gets the left-to-right layout through the fallback, whatever `dir` says. A browser that knows neither `:dir()` nor `@supports selector()` gets neither the rules of a direction nor the fallback: no declaration with a side applies there.
- A class with a declaration that flips has a rule for each direction and one for the fallback, beside the rule of the class (where it has declarations that stay there). A declaration that follows a flipped one and may override it is written up to four times: once in each of these rules.
- A direction rule adds no specificity (`.class:where(:dir(rtl))` is as strong as `.class`), so it never wins where the plain declaration would have lost. `:where()` is supported in Chrome 88, Firefox 78 and Safari 14, wider than `:dir()`.

<!-- readme:rtl-limits end -->

- The plugin is applied to a cache that any copy of `@umber-style/core` made, also by an engine of another copy (an entry that bundles its own engine). A cache that no copy made (a plain object shaped like one, given as `cache` to `configure`) gets no plugin: development warns once, naming the plugins, and production writes the styles without them.
- The escapes for one declaration are `dir()` and `keep()`; for a whole area, `Direction dir="ltr"`.
- A value held in a theme token is not seen: the plugin is given `var(--shadow)`, not the shadow. Use `dir()` for a value that differs by direction, or `keep()` for one that must not flip.
- The horizontal offset of a shadow is its first number, math function or `var()`. A `var()` may be the colour as well, so with no colour written a `var()` at the end is taken for the colour, else one at the start: `var(--x) 0 0` (no colour, offset first) is read as a colour and not flipped: write the colour, or the offset as `calc(var(--x))`.
- Not flipped: the `background` shorthand, `rotate()`, `skewX()`, `scroll-margin-*` and `scroll-padding-*`, a value that holds four sides in one `var()`, and words in another case than lowercase (`url(Left.png)`).
- On React Native, what the platform mirrors comes from React Native's documentation of the `direction` style: it was not run on a device in this repository, and the tests use a stand-in for the platform. Parts that follow only the app-wide setting (`I18nManager`, which needs a reload of the app to change) do not follow `Direction`: the direction of a text input, the starting edge of a horizontal `ScrollView`, native navigation transitions and system dialogs.
- The native plugin runs over the styles of styled components and the entries `useStyle` returns. `css()` and `apply()` run no render, so no plugin runs there, and a `dir()` or `keep()` value in them stays an object. The `style` prop of a component is not transformed.
- Without `rtl()` in `configure` the same holds on React Native: `css()` and `apply()` leave a `dir()` or `keep()` value an object, and so does a sheet entry read without `useStyle` or a styled component. A value of another mark (one made with `markValue` and no handler) is left out of the style and development reports it with `console.error`.
- On React Native with no plugin, a function style that returns a `dir()` or `keep()` value is read from the `Direction` in each render, and a sheet made from a function of the theme through `useStyle`; a value inside an object part of a style (`native`, a condition, a media query) is found too.
- `plugins` is typed in `configure` of the React and Vue bindings; the configuration is one for the program. The Vue binding has not been run with it in a browser or an app.
- The warning for a rule that names a direction tests the text `[dir` or `:dir(` in its selector: `[direction=...]` matches too. A step of an animation is flat and its selector is its offset, so it never names a direction.
- With `urls` on, a word of the host name of an address (`left.example.com`) flips too.
