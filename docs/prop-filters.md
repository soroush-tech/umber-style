# Prop filters

After this page you can keep the props of a component off the element it renders, on every platform, with one function: `isPropValid` of `@umber-style/is-prop-valid`, given as `shouldForwardProp`.

```sh
pnpm add @umber-style/is-prop-valid
```

The package has no root entry: `import ... from '@umber-style/is-prop-valid'` does not resolve. Each subpath is one function, `(prop: string) => boolean`, as its default export and as the named export `isPropValid` (`import { isPropValid } from '@umber-style/is-prop-valid/react'`), the same function:

| Subpath                                   | True for                                                                                                                       |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `@umber-style/is-prop-valid/react`        | the attributes of HTML and SVG under the names React gives them, and React's own props                                         |
| `@umber-style/is-prop-valid/vue`          | the attributes of HTML and SVG as a Vue template or render function writes them, and the DOM properties Vue sets by their name |
| `@umber-style/is-prop-valid/react-native` | the props of React Native's built-in components                                                                                |

Each is false for `as`, `theme` and any name it does not know: `variant`, `isActive`, `tone`, `sx`, `bg`, `p`, `mt`. The package depends on nothing and touches neither the DOM nor the platform.

## React

What `@umber-style/is-prop-valid/react` is `true` for is in [its reference](../packages/is-prop-valid/src/react.docs.md).

It is the default filter of a string tag in the React binding (see [Which props reach the element](writing-styles.md#which-props-reach-the-element)). Give it yourself where the binding forwards every prop, to a component, or build a filter of your own on it (`packages/react/src/styled/propFilters.docs.test.tsx`):

```tsx
import type { ComponentProps } from 'react'
import { createStyle } from '@umber-style/react'
import isPropValid from '@umber-style/is-prop-valid/react'

const theme = { palette: { primary: '#1b5fd1', text: '#1a1a1a' } }
const { styled } = createStyle(theme, { prefix: 'umber', hasServerStyleElements: false })

function Anchor(props: ComponentProps<'a'>) {
  return <a {...props} />
}

const Link = styled(Anchor, { shouldForwardProp: isPropValid })<{ tone?: 'primary' }>(
  ({ theme, tone }) => ({ color: tone === 'primary' ? theme.palette.primary : 'inherit' })
)

const Swatch = styled('div', {
  shouldForwardProp: (prop) => isPropValid(prop) && prop !== 'color',
})<{ color?: string }>(({ color }) => ({ backgroundColor: color }))
```

`<Link tone="primary" href="/docs" />` renders `<a href="/docs" class="umber-...">`: `Anchor` gets `href` and the class, not `tone`. `<Swatch color="#c2410c" title="orange" />` renders `<div title="orange" class="umber-...">`.

## Vue

What `@umber-style/is-prop-valid/vue` is `true` for is in [its reference](../packages/is-prop-valid/src/vue.docs.md).

The Vue binding has no default filter: a string tag gets every attribute (see [Vue](vue.md)), and it stays so. The entry is opt-in: give it as `shouldForwardProp` to keep the attributes that only the styles read off the element. It applies to a string tag; a component gets every attribute, as before (`packages/vue/src/propFilters.docs.test.ts`):

```ts
import { createSSRApp, h } from 'vue'
import { createStyle } from '@umber-style/vue'
import isPropValid from '@umber-style/is-prop-valid/vue'

const theme = { palette: { primary: '#1b5fd1', text: '#1a1a1a' } }
const { styled } = createStyle(theme, { prefix: 'umber' })

const Box = styled('div', { shouldForwardProp: isPropValid })(({ theme, tone }) => ({
  color: tone === 'primary' ? theme.palette.primary : theme.palette.text,
}))

const app = createSSRApp({
  render: () => h(Box, { tone: 'primary', tabindex: 0, onClick: () => {} }),
})
```

The app renders `<div tabindex="0" class="umber-...">`, with the listener and without `tone`. Without the filter, the same `Box` renders `tone="primary"` on the element.

## React Native

What `@umber-style/is-prop-valid/react-native` is `true` for is in [its reference](../packages/is-prop-valid/src/react-native.docs.md).

The React Native binding forwards every prop to the component but `as`, `theme` and `style` (see [React Native](react-native.md)), and it stays so. The entry is opt-in: give it to keep the props that only the styles read off a built-in component (`packages/react-native/src/propFilters.docs.test.tsx`, with a stand-in for `View`):

```tsx
import { View } from 'react-native'
import { createStyle } from '@umber-style/react-native'
import isPropValid from '@umber-style/is-prop-valid/react-native'

const theme = { palette: { primary: '#1b5fd1' } }
const { styled } = createStyle(theme)

const Card = styled(View, { shouldForwardProp: isPropValid })<{ elevated?: boolean }>(
  ({ elevated }) => ({ padding: 16, elevation: elevated ? 4 : 0 })
)
```

`<Card elevated testID="card" />` gives `View` the props `testID` and `style`, not `elevated`.

## The three side by side

| Prop                                  | `/react`                 | `/vue`                | `/react-native`                       |
| ------------------------------------- | ------------------------ | --------------------- | ------------------------------------- |
| `tabIndex`                            | true                     | true (a DOM property) | true (`View`, `TextInput` and others) |
| `tabindex`                            | false                    | true                  | false                                 |
| `className`                           | true                     | true (a DOM property) | false                                 |
| `class`                               | true (an older spelling) | true                  | false                                 |
| `htmlFor` / `for`                     | true / true              | true / true           | false / false                         |
| `readOnly` / `readonly`               | true / false             | true / true           | true / false (`TextInput`)            |
| `strokeWidth` / `stroke-width`        | true / false             | false / true          | false / false                         |
| `viewBox`                             | true                     | true                  | false                                 |
| `xlinkHref` / `xlink:href`            | true / false             | true / true           | false / false                         |
| `innerHTML` / `textContent`           | true / false             | true / true           | false / false                         |
| `children`, `dangerouslySetInnerHTML` | true                     | false                 | true, false                           |
| `style`, `key`, `ref`                 | true                     | true                  | true                                  |
| `data-row`                            | true                     | true                  | false                                 |
| `DATA-row`                            | true                     | false                 | false                                 |
| `x-init`                              | true                     | false                 | false                                 |
| `aria-label`                          | true                     | true                  | true                                  |
| `accessibilityLabel`                  | false                    | false                 | true                                  |
| `onClick`, `onPress`                  | true                     | true                  | true                                  |
| `onClickOnce`, `onUpdate:modelValue`  | true                     | true                  | true                                  |
| `on-click`, `on1`                     | true                     | false                 | false                                 |
| `onclick`                             | false                    | false                 | false                                 |
| `testID`, `nativeID`                  | false                    | false                 | true                                  |
| `color`, `size`, `width`, `height`    | true                     | true                  | true                                  |
| `as`, `theme`, `variant`, `bg`, `p`   | false                    | false                 | false                                 |

`color`, `size`, `width` and `height` are true everywhere because each is a real attribute or prop somewhere: on the web `size` of an `input` or a `select`, `width` and `height` of an `img`, a `canvas` or an SVG element, `color` of SVG and of the older `font` and `hr`; on React Native `color` of `ActivityIndicator` and `Button`, `size` of `ActivityIndicator` and `RefreshControl`, `width` and `height` of `Image`. A component whose own prop has one of these names, a `size` that picks a variant or a `color` that names a theme color, keeps it off the element with a filter of its own: `(prop) => isPropValid(prop) && prop !== 'size'`, as `Swatch` does above.

Each answer is kept by name after the first call, so a name is looked up once; the lists are expanded at the first call, not when the module is loaded. A name that a prefix rule answers (`data-row-12`) is not kept, so the names an app makes at run time do not grow the store.

## Coming from the predicate apps use today

The React entry is true for every name that the predicate apps use today is true for, with no exception: a comparison over 11644 names (every name either list knows, every key of the three platforms' types, and 10027 generated names: camelCase and kebab-case words, the prefixes in several cases, `on` with every ASCII character, random names) found none that it accepts and the entry refuses. The entry is also true for 45 names that the other predicate does not know: newer attributes (`blocking`, `closedBy`, `command`, `commandFor`, `shadowRootMode`, `writingSuggestions`), React's `precedence`, legacy table and frame attributes (`align`, `valign`, `bgcolor`, `border`, `frame`, `rules`), `part` and `exportparts`, and the attributes of the `webview` element that React's types declare (`nodeintegration`, `webpreferences`, `partition`). A string tag that forwards one of them now writes it to the element.

## What the package exports

<!-- readme:prop-filters-api start -->

| Entry                                     | What it is                                                                                                                   |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `@umber-style/is-prop-valid/react`        | `isPropValid(name)`, the default export and a named export: whether a prop is one that an element takes, under React's names |
| `@umber-style/is-prop-valid/vue`          | The same, under Vue's names                                                                                                  |
| `@umber-style/is-prop-valid/react-native` | The same, for the props of the built-in components of React Native                                                           |

<!-- readme:prop-filters-api end -->

The package has no root entry: its bare name does not resolve, and it depends on nothing, not even the core.

## Limits

What is particular to one entry is in the Limits of its reference: [React](../packages/is-prop-valid/src/react.docs.md#limits), [Vue](../packages/is-prop-valid/src/vue.docs.md#limits), [React Native](../packages/is-prop-valid/src/react-native.docs.md#limits).

<!-- readme:prop-filters-limits start -->

- The lists follow the versions they were read from: `@types/react` 19.3.0 for `/react`, `vue` 3.5.45 (`@vue/runtime-dom`) for `/vue`, `react-native` 0.88.1 for `/react-native`, with the DOM properties of the `lib.dom.d.ts` of TypeScript 6.0.3. An attribute added after them is false until the list is updated. The tests compare each list with the installed type definitions both ways, so an update of those definitions names what changed.

<!-- readme:prop-filters-limits end -->

- None of the entries knows which element a prop goes to: `size` is true for a `div` too.
- The comparison with the predicate apps use today was a one-off run outside the repository; no test of the repository runs it again.
- The React Native example ran against a stand-in for `View`; the platform itself is not run here.
