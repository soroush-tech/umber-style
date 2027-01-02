# The rules

What each of the thirteen rules reports, its fix, its options and an example. Why a rule is there is in [Linting](../../../docs/linting.md).

## API

A rule is `umber-style/<name>` in ESLint and in oxlint. A rule reads imports from UmberStyle and from the modules of the [`sources` setting](../../../docs/linting.md#settings) only; `no-inline-style` reads no import. `no-layout-animation` is the one rule with an option.

For a rule of your own, the entry has the two helpers the rules are made with:

```text
import { createRule, isUmberSource } from '@umber-style/eslint-plugin'

createRule(definition: RuleDefinition): Rule.RuleModule    // { name, meta, create }
isUmberSource(source: string, listed?: readonly string[]): boolean
```

`createRule` adds `meta.docs.url`, the section of `docs/linting.md` with the name of the rule. `isUmberSource` is true for `react-umber`, `vue-umber`, `react-native-umber`, `react-hybrid-umber` and their subpaths, a path of `umber-style` under a platform, a package of `@umber-style`, and a module that `listed` names or matches by a glob.

### `prefer-unit-helpers`

In `recommended`.

**Catches** a length or a duration written as text in a theme: `'4px'`, `'1.5rem'`, `'-0.05em'`, `'150ms'`, `'0.2s'`, at any depth and under any key of an object given to `createStyle`, `configure` (`serverTheme`) or a provider's `theme`. A value with more than one number (`'4px 8px'`), a percentage, an angle (`'45deg'`, `'0.25turn'`: neither a length nor a duration) and a template literal are not matched.

**Fix.** The rule fixes it, and keeps the unit that was written: `'4px'` is `px(4)`, `'1.5rem'` is `rem(1.5)`, `'-0.05em'` is `em(-0.05)`, `'150ms'` is `ms(150)` and `'2.02s'` is `s(2.02)`. The import is added to the one from UmberStyle that the file already has.

### `no-bare-theme-length`

In `recommended`.

**Catches** a number with no unit under `space`, `sizes`, `radii`, `fontSizes` or `borderWidths` of a theme, at any depth, and under `motion.duration`. `0` is allowed: it is the same with or without a unit.

**Suggestion.** Each report has a suggestion, not a fix, that wraps the number in `px()` (or `ms()` for a duration) and adds the import: only the author knows if a number was meant as `rem`.

### `no-deprecated-options`

In `recommended`.

**Catches** the key `lengthKeys` or `timeKeys` in the options given to `createStyle` (its second argument) or `configure` (its first), as an object written there or a `const` of the file that holds it.

**Fix.** None: delete the option and write the units in the theme (see `no-bare-theme-length`).

### `no-token-arithmetic`

In `recommended`.

**Catches** arithmetic on a theme token in a style function: `theme.space[1] * 2`, `theme.radii.md / 2`, `theme.space[1] - 2`, `theme.space[1] % 2`, `theme.space[1] + 2` and `-theme.space[2]`. The functions it reads are the ones an UmberStyle call takes: the function of a `styled` component, of `StyleSheet.create`, of `keyframes` and of `globalStyles`.

**Suggestion.** Each report has a suggestion, not a fix, that writes the call and adds the import: `T * n` is `multiply(T, n)`, `T / n` is `divide(T, n)`, `a - b` is `subtract(a, b)`, `T + n` is `add(T, n)` and `-T` is `negate(T)`. There is none for `%` (no helper is a remainder), nor where a helper cannot take the operands (`T * T`, `n / T`). A helper gives a length with its unit, so a template that is the calculation and `px` alone is replaced whole, and there is no suggestion where other text of a template touches the calculation.

### `no-em-in-native-sheet`

In `recommended`.

**Catches** a length in `em`, as `em()` or as text (`'-0.05em'`), in `StyleSheet.create`, `css()` (also in its template), `useStyle` and `apply()`, where the call is imported from `@umber-style/react-native` or `@umber-style/react-hybrid`, or from a path of an umbrella package for one of them. A `const` of the file that is given to one of these calls is read too. A sheet of a web entry is not reported, and neither is a `web` part.

**Fix.** None: move the style into a styled component, where the em is read against the element's font size.

### `no-deprecated-imports`

In `recommended`.

**Catches** a module source that is a deprecated entry: `@umber-style/react/next`, in an `import` (also `import type`), an `export { } from`, an `export * from` and a dynamic `import('...')` with a string literal. The message names the entry, the release that removes it (1.0) and the replacement, `@umber-style/next`.

**Fix.** The source is replaced by the replacement, in the same quotes.

### `hybrid-transform`

In `recommended`.

**Catches** the function given to `useTransformValue` of `@umber-style/motion/react-hybrid` (or of a module of the [`sources` setting](../../../docs/linting.md#settings)) in three cases. It does not start with the `'worklet'` directive. It reads `.value`: a hybrid value has `get()` and `set()` only. It calls something that is not `<x>.get()`, `Math.*` or a function of the same file whose body starts with `'worklet'`: that call cannot run on the UI thread of React Native, and the report says so.

**Fix.** The directive is added as the first statement of a function with a block body. A function with an expression body (`() => a.get() * 2`) is reported with no fix: it has no place for a directive, so write a block.

### `configure-in-own-file`

In `recommended`.

**Catches** a file that calls `compiled()` of `@umber-style/vite-react/runtime`, `@umber-style/vite-vue/runtime` or `@umber-style/turbopack-next/runtime` and also mounts the app, in any order: `createRoot` or `hydrateRoot` of `react-dom/client`, or `mount` of an app of `createApp` or `createSSRApp` of `vue`. The report is at `compiled()`, once for the file.

**Fix.** None: move `configure` to a file of its own, and import that file first in this one.

### `no-inline-style`

In `strict` only.

**Catches** a `style` attribute on a plain (lowercase) element of JSX, whatever its value: `<div style={{ width: 1 }}>`, `<span style={x}>`. The `style` prop of a styled component is the engine's own and is not reported.

**Fix.** None: what the style becomes (a styled component, a sheet entry, a prop) is for the author.

### `no-styled-in-render`

In `recommended`.

**Catches** `styled(...)`, `styled.x(...)`, `css(...)`, `keyframes(...)` and `StyleSheet.create(...)`, as a call or as a template, made inside a function component or a hook (a function with a name that starts with a capital letter and returns JSX, or one whose name starts with `use`). A call inside `useMemo` is allowed: that is memoisation on purpose.

**Fix.** None: move the call to module scope. A value that depends on props goes in a function of props or in `style` (see `prefer-style-value`).

### `prefer-style-value`

In `strict` only.

**Catches** a property of the object given to the `style` prop of a styled component of the file when its value comes from props or state (`<Bar style={{ width: props.width }} />`, a `useState` value, a template literal of one). A plain object in `style` is the documented default way to give a value, and it is right for a value that changes rarely: that is why the rule is in `strict`.

**Fix.** None: the value becomes a `useStyleValue` and its setter is called where the value changes.

### `no-live-value-on-plain-element`

In `recommended`.

**Catches** a value of `useStyleValue` read inside `apply(...)`, or inside a `css(...)` that is the `className` of a plain element. The report is at the read of the value.

**Fix.** None: give the value to the `style` of a styled component.

### `no-layout-animation`

In `recommended`.

**Catches** an animation or a transition of a property that changes layout: `top`, `left`, `right`, `bottom`, `inset` and `inset-*`, `width`, `height`, `min-*`, `max-*`, `margin` and `margin-*`, `padding` and `padding-*`, in camelCase or in kebab-case. It looks in the steps of `keyframes` (the object, the array and the template form), in `transition({ property })` of `@umber-style/motion`, and in a `transition` or `transitionProperty` of a style given to `styled`, `css` or `StyleSheet.create`. `transition: all` and a property that is only set (`{ top: 0 }`) are not reported, and neither is a transition with a duration of zero: it animates nothing. A `duration` of `0`, `'0s'` or `'0ms'` in `transition()`, a `transitionDuration` that is all zeros next to a `transition` or `transitionProperty`, and a `0s` or `0ms` in the entry of a shorthand (`height 0s`) leave that property alone.

**Fix.** None: a layout animation and its `transform` form are not the same motion in every case. Animate `translate` or `scale` instead. For a size that pushes content (a push sidebar, a collapse), which no `transform` changes, transition the grid tracks of the parent: `grid-template-columns`, or `grid-template-rows` from `0fr` to `1fr` (see [A size that pushes content](../../../docs/motion.md#a-size-that-pushes-content)). The rule does not report it.

**On React Native.** In a file whose name has a `.native.` part (`Sidebar.native.tsx`) the message names the cost there: React Native lays out on every frame, and the fix is the same, a `transform`. Any other file gets the message of the web, which says the browser lays out and paints.

**Option `allow`.** For a layout transition that neither a `transform` nor the grid tracks can do. A list of properties, in camelCase or in kebab-case, is not reported (`minWidth` and `min-width` are the same entry; `margin` does not allow `margin-left`).

oxlint takes the same option in `rules`: `"umber-style/no-layout-animation": ["error", { "allow": ["height", "width"] }]`.

## Examples

The two helpers:

```ts
const rule = createRule({ name: 'no-debugger', meta: { type: 'problem' }, create: () => ({}) })
const isListed = isUmberSource('@acme/react', ['@acme/**'])
```

### `prefer-unit-helpers`

The rule reports this:

```js
import { createStyle } from '@umber-style/react'

const theme = {
  space: ['4px', '8px'],
  letterSpacings: { tight: '-0.05em' },
  motion: { duration: { fast: '150ms', slow: '2.02s' } },
}
export const style = createStyle(theme)
```

The fix of the code above:

```js
import { createStyle, px, em, ms, s } from '@umber-style/react'

const theme = {
  space: [px(4), px(8)],
  letterSpacings: { tight: em(-0.05) },
  motion: { duration: { fast: ms(150), slow: s(2.02) } },
}
export const style = createStyle(theme)
```

### `no-bare-theme-length`

The rule reports this:

```js
import { createStyle } from '@umber-style/react'

export const style = createStyle({ space: [0, 4, 8], motion: { duration: { fast: 150 } } })
```

Written with the helpers:

```js
import { createStyle, px, ms } from '@umber-style/react'

export const style = createStyle({
  space: [0, px(4), px(8)],
  motion: { duration: { fast: ms(150) } },
})
```

### `no-deprecated-options`

The rule reports this:

```js
import { createStyle, px } from '@umber-style/react'

export const style = createStyle({ space: [px(0), px(4)] }, { lengthKeys: ['space'] })
```

Without the option:

```js
import { createStyle, px } from '@umber-style/react'

export const style = createStyle({ space: [px(0), px(4)] })
```

### `no-token-arithmetic`

The rule reports this:

```js
import { styled } from '@umber-style/react'

export const Box = styled('div')(({ theme }) => ({ padding: theme.space[1] * 2 }))
```

With the suggestion applied:

```js
import { styled, multiply } from '@umber-style/react'

export const Box = styled('div')(({ theme }) => ({ padding: multiply(theme.space[1], 2) }))
```

### `no-em-in-native-sheet`

The rule reports this:

```js
import { StyleSheet, em } from '@umber-style/react-hybrid'

export const sheet = StyleSheet.create({ title: { fontSize: 20, letterSpacing: em(-0.05) } })
```

In a styled component:

```js
import { styled, em } from '@umber-style/react-hybrid'

export const Title = styled('h1')({ fontSize: 20, letterSpacing: em(-0.05) })
```

### `no-deprecated-imports`

The rule reports this:

```js
import { StyleRegistry } from '@umber-style/react/next'
```

From the replacement:

```js
import { StyleRegistry } from '@umber-style/next'
```

### `hybrid-transform`

The rule reports this:

```js
import { useTransformValue } from '@umber-style/motion/react-hybrid'

export function useDouble(source) {
  return useTransformValue(() => {
    return source.value * 2
  })
}
```

As a worklet that reads with `get()`:

```js
import { useTransformValue } from '@umber-style/motion/react-hybrid'

export function useDouble(source) {
  return useTransformValue(() => {
    'worklet'
    return source.get() * 2
  })
}
```

### `configure-in-own-file`

The rule reports the first and not the two files that follow.

```jsx
// src/main.jsx
import { configure } from '@umber-style/react'
import { compiled } from '@umber-style/vite-react/runtime'
import { createRoot } from 'react-dom/client'
import { App } from './App'

configure({ prefix: 'app', plugins: [compiled()] })
createRoot(document.getElementById('root')).render(<App />)
```

In two files:

```js
// src/setup.js
import { configure } from '@umber-style/react'
import { compiled } from '@umber-style/vite-react/runtime'

configure({ prefix: 'app', plugins: [compiled()] })
```

```jsx
// src/main.jsx
import './setup'
import { createRoot } from 'react-dom/client'
import { App } from './App'

createRoot(document.getElementById('root')).render(<App />)
```

### `no-inline-style`

The rule reports this:

```js
export function Card() {
  return <div style={{ width: 240 }}>Card</div>
}
```

With a styled component:

```js
import { styled } from '@umber-style/react'

const Box = styled('div')({ width: 240 })

export function Card() {
  return <Box>Card</Box>
}
```

### `no-styled-in-render`

The rule reports this:

```js
import { styled } from '@umber-style/react'

export function Card({ children }) {
  const Box = styled('div')({ padding: 8 })
  return <Box>{children}</Box>
}
```

At module scope:

```js
import { styled } from '@umber-style/react'

const Box = styled('div')({ padding: 8 })

export function Card({ children }) {
  return <Box>{children}</Box>
}
```

### `prefer-style-value`

The rule reports this:

```js
import { styled } from '@umber-style/react'

const Bar = styled('div')({ height: 4 })

export function Progress({ percent }) {
  return <Bar style={{ width: `${percent}%` }} />
}
```

With a live value:

```js
import { styled, useStyleValue } from '@umber-style/react'

const Bar = styled('div')({ height: 4 })

export function Progress() {
  const [width, setWidth] = useStyleValue('0%')
  return <Bar style={{ width }} onClick={() => setWidth('50%')} />
}
```

### `no-live-value-on-plain-element`

The rule reports this:

```js
import { apply, useStyleValue } from '@umber-style/react'

export function Thumb() {
  const [left] = useStyleValue('10%')
  return <div {...apply({ left })} />
}
```

With a styled component:

```js
import { styled, useStyleValue } from '@umber-style/react'

const Box = styled('div')({ position: 'absolute' })

export function Thumb() {
  const [left] = useStyleValue('10%')
  return <Box style={{ left }} />
}
```

### `no-layout-animation`

The rule reports the first of these and not the second.

```js
import { keyframes } from '@umber-style/react'

export const slide = keyframes({ from: { left: 0 }, to: { left: 200 } })
```

With `transform`:

```js
import { keyframes } from '@umber-style/react'

export const slide = keyframes({
  from: { transform: 'translateX(0)' },
  to: { transform: 'translateX(200px)' },
})
```

`allow` in an ESLint config:

```js
// eslint.config.js
import umberStyle from '@umber-style/eslint-plugin'

export default [
  umberStyle.configs.recommended,
  { rules: { 'umber-style/no-layout-animation': ['error', { allow: ['height', 'width'] }] } },
]
```

## Limits

- What is not followed in any rule is in [the limits of Linting](../../../docs/linting.md#limits).
- `prefer-style-value` reads the `style` of a styled component made in the same file, with an object written there; a component of another file may be anything, and a plain element's `style` is React's own. `no-live-value-on-plain-element` follows the variable of a `useStyleValue` of the same file, and judges a `css()` by where it lands: one kept in a variable is left alone.
- `no-token-arithmetic` reads the theme through the parameter of a style function given to an UmberStyle call (`({ theme })` or `(props)` for `styled`, the first parameter for `StyleSheet.create`, `keyframes` and `globalStyles`). A function that is not given to one of them, or a theme read through another name, is not a style function to it.
- `no-layout-animation` does not report `all` (the default of `transition()`, which animates whatever changes), `animation()` of motion (the keyframes it names are checked where `keyframes` is called), a property or a duration from an expression, or a keyframes object that is a `let`, from another file or from a function with a block body. A zero duration is read where it is written as `0`, `'0s'` or `'0ms'` (`ms(0)` and a `const` are not), and `transitionDuration` is read in a style object, not in a template. A property built by an expression is not seen, so the web copy and the React Native copy of one component can be reported differently (one writes `height` plainly, the other builds it): the message depends on the file name, and what is reported on what is written.
- `hybrid-transform` reads the function written in place as the argument of `useTransformValue`, not one passed by name, and a worklet of the same file by the name it is called with: a function from another file is not known to be a worklet, so a call to it is reported. A hybrid value is told from another object by name only: any `.value` in the function is reported.
- `no-em-in-native-sheet` reads one file. A theme token that holds an em (`theme.letterSpacings.tight`), a style from another file, and `StyleSheet` or `css` taken from the result of `createStyle` are not seen. A module of the `sources` setting is read as React Native only when its specifier ends in `react-native` or `react-hybrid`. It reads the import, not the file: a `.web.` file that imports from the hybrid entry is reported too.
- `prefer-unit-helpers` does not read a string built by code (a template literal), and does not match a value of several numbers (`'4px 8px'`) or `calc()`.
- `configure-in-own-file` reads one file: `compiled` passed on by a module of your own, and `react-dom/client` loaded by `import()`, are not seen, and a `createRoot` or `hydrateRoot` inside a function that the module never calls is reported too. It does not report other reads of `window` or `document` that stop the build, and the `sources` setting does not change what it matches.
