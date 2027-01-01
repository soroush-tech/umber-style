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

- **One class holds both directions.** What is written for each declaration, and what never changes which rule wins, is in the reference of [`rtl()`](../packages/rtl/src/rtl.docs.md#what-it-writes-on-the-web).
- **The browser picks** by the `dir` attribute of the nearest element that has one. The app writes `dir` (and `lang`) on `<html>` itself: in the root layout of Next.js (`<html lang="fa" dir="rtl">`), in the template of Vike, and with `document.documentElement.dir = 'rtl'` when the user changes language. That is an attribute change: no render, no new class, and the server render and the hydration are the same for both directions.
- **An area of the other direction** (a canvas, a map, a code sample) sits in `Direction`, which `@umber-style/react` and `@umber-style/vue` export (see [React](react.md#direction) and [Vue](vue.md#direction)): a `div` with `dir`, whose class has `display: contents`, so it takes no space. It has no context, so it works the same in server components, a server render and the browser. An app may also wrap itself in one instead of writing `dir` on `<html>`. `ThemeProvider` has no direction. `Direction` is not in `@umber-style/rtl`: the package is the plugin, `dir()` and `keep()` only, knows no framework and has no peer.
- **[`dir({ ltr, rtl })`](../packages/rtl/src/dir.docs.md)** gives a property a value of its own for each direction, and **[`keep(value)`](../packages/rtl/src/keep.docs.md)** is a value that is never flipped. Both work with `rtl()` in `configure` and without it, so a library can use them not knowing how the app is configured.

In Chromium, Firefox and WebKit, an element under `dir="rtl"` has the mirrored box of the same element under `dir="ltr"` (position, margins, paddings, border widths, corners, translation); an area under `Direction dir="ltr"` in a right-to-left page is not mirrored; changing `<html dir>` mirrors the page with no render; the style prop still beats the classes of a component, and the props class the base class, in both directions; and with only the rules a browser without `:dir()` keeps, the box is the left-to-right one; a button that a group rounds, and a component that a rule of the app restyles, are the same with `rtl()` as without it (`packages/react/src/style/rtl.browser.test.tsx`). The Next.js App Router fixture `fixtures/next-rtl` renders a server component and a client component under `<html dir="rtl">`, and both again under `Direction dir="ltr"` in a server component: the first HTML has the classes of the hydrated page, the page boxes start from the right and those of the area from the left; a button of a client component writes `dir="ltr"` on `<html>`, and the page boxes then start from the left with the same classes, and no client box renders again; in the production build and in the development server (`e2e/helpers/rtl.ts`).

## Without the plugin

[`dir()`](../packages/rtl/src/dir.docs.md) and [`keep()`](../packages/rtl/src/keep.docs.md) work whether or not `rtl()` is in `configure`, so a library that depends on the package works in an app that never configured it. Only `rtl()` flips.

## What flips

A property of one side becomes the same property of the other side, never a logical property, so the CSS runs in every browser it ran in before. The switches, and what never flips, are in the reference of [`rtl()`](../packages/rtl/src/rtl.docs.md#the-switches).

**Animations.** An animation whose steps hold a declaration that flips is written twice: as it is, under its name, and flipped, under another name. A class that names it writes its `animation` under each `:where(:dir())` with the name of that direction. A step takes `dir()` and `keep()` too, with `rtl()` and without it.

## React Native

React Native has no CSS, so no `:dir()`: the platform mirrors layout itself under the `direction` style of a `View`. The same `rtl()` of the root, given to `configure` of `@umber-style/react-native`, mirrors what the platform does not, such as `marginLeft`; `Direction` of `@umber-style/react-native` only sets the direction (see [React Native](react-native.md#direction)).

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

`Label` in the right-to-left area gets `{ marginStart: 4, textAlign: 'left', transform: [{ translateX: -8 }], shadowOffset: { width: -3, height: 1 }, marginTop: 4 }`; in the area inside it, the style as it is written, with `marginTop: 2` (`packages/react-native/src/rtl.test.tsx`). `marginLeft` is the `marginStart` there, so the space is on the right. `textAlign` is passed on as it is written, because React Native itself puts a `Text` with `left` on the right there. The one object that `rtl()` returns is accepted by `configure` of the web binding and of React Native (`packages/react-hybrid/src/rtl.test.tsx`).

- **`Direction`** renders a `View` whose style is `{ direction }`: the platform mirrors the layout of that subtree at once: `row` layouts, `flex-start` and `flex-end`, and the start and end forms (`marginStart`, `paddingEnd`, `start`, `borderStartWidth`). It does not mirror the styles that name `left` or `right`; `rtl()` does ([below](#what-direction-mirrors)). It also gives the direction to the styled components and `useStyle` of the binding below it, which read it only when a configured plugin has `native`; the context that carries it is the binding's own and is not exported. A `Direction` inside another sets its own subtree. Changing `dir` is a render below it: no reload, no `I18nManager`.
  What the plugin flips there is in [`rtl()`](../packages/rtl/src/rtl.docs.md#native-for-react-native); what [`dir()`](../packages/rtl/src/dir.docs.md) and [`keep()`](../packages/rtl/src/keep.docs.md) give there is in their references.

### What `Direction` does without the plugin

| Platform     | Without `rtl()` in `configure`                                                                                                                                                                              | With it                                                                                                                            |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Web          | The `dir` attribute: text direction and logical properties follow it; physical properties (`margin-left`, `left`, `text-align: left`) do not flip; `dir()` is written for each direction, `keep()` as given | Each declaration that differs for the other side is written for both directions under `:dir()`; `dir()` and `keep()` as before     |
| React Native | The platform mirrors `row`, alignment, the start and end forms and the `textAlign` of a `Text`; `dir()` takes the side of the `Direction`, `keep()` is the value as given                                   | The plugin also mirrors the styles that name `left` or `right`, and flips transforms, shadows and the `textAlign` of a `TextInput` |

### What `Direction` mirrors

By itself, inside an area with its own direction, React Native leaves the styles that name a side as they are written. With `rtl()` in `configure` they are mirrored there, as on the web ([#441](https://github.com/soroush-tech/umber-style/issues/441)):

| Style under a right-to-left `Direction`                                                                      | React Native by itself                                                                          | With `rtl()`                                                                  |
| ------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `marginLeft`, `paddingLeft`, `left` and those of the right                                                   | As written                                                                                      | The other side                                                                |
| `borderLeftWidth`, `borderLeftColor`, the corners of one side (`borderTopLeftRadius`) and those of the right | As written on iOS; Android draws them on the other side and keeps the space where it is written | The other side, drawn and spaced                                              |
| `boxShadow`                                                                                                  | As written                                                                                      | The horizontal offset of each shadow is negated, in the styles of a component |
| `marginStart`, `paddingEnd`, `start`, `borderStartWidth`, rows and alignment                                 | Mirrored                                                                                        | Left to the platform                                                          |

- The plugin gives a side as the start or the end that is on the other one: `marginLeft: 8` is `marginStart: 8`. The platform swaps no start or end, so nothing is mirrored twice in an app that is right to left as a whole.
- `keep()` and `dir()` stay on the side that is written: `marginLeft: keep(8)` is `marginEnd: 8` there. A position that is measured or counted from the left of the screen (an indicator, a popover) needs `keep()`.
- The `style` prop has its sides mirrored too. Its transforms and shadows are not flipped.
- The steps of an animation are flipped as the styles are, transforms and shadows too, also when the `style` prop names the animation. An animation driver of your own does it in `turnSteps` of its `Motion`; without that member the steps stay as they are written. A component that mirrors its steps itself writes them with `dir()` or `keep()`, which are never flipped.

### An app that is right to left as a whole

React Native lays the whole app out from right to left when the language of the phone is one and the app allows it, or after `I18nManager.forceRTL(true)` and a restart. Then no `Direction` is needed: where there is none, `rtl()`, `dir()` and `keep()` take the direction of the app (`I18nManager.isRTL` of `react-native`, read once at the start). A `Direction` inside it wins for its area.

- Without `rtl()` in `configure`, the platform is alone: it swaps the styles that name `left` or `right`, those of `keep()` and `dir()` too, and it does not mirror a `translateX`.
- Where nothing sets a direction, it is left to right.
- After `I18nManager.swapLeftAndRightInRTL(false)` the platform swaps no sides, and `rtl()` still mirrors them: write `keep()` for one that must stay.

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

The limits of the plugin are in [the reference of `rtl()`](../packages/rtl/src/rtl.docs.md#limits), and of `dir()` in [its reference](../packages/rtl/src/dir.docs.md#limits). Of the platforms:

- On React Native, what the platform mirrors was measured by hand on one iPhone and one Android phone (2027-01-01, React Native 0.88.2); the tests here use a stand-in for the platform. Inside a `Direction` and with none, the same was done in an app that is right to left as a whole, on both, started that way by the app that runs projects in development; a built app was not run. Other versions were not run. Parts that follow only the app-wide setting (`I18nManager`, which needs a reload of the app to change) do not follow `Direction`: the direction of a text input, the starting edge of a horizontal `ScrollView`, native navigation transitions and system dialogs.
- `plugins` is typed in `configure` of the React and Vue bindings; the configuration is one for the program. The Vue binding has not been run with it in a browser or an app.
