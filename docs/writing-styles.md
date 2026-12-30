# Writing styles

After this page you can make styled components with `styled`: label them, compute styles from props and the theme, write them as objects or as CSS text, control which props reach the element, give the element a class of your own, change the element, build on another styled component, and use one as a selector.

The examples use the React binding. Vue's `styled` takes attributes instead of props and `class` instead of `className`: see [Vue](vue.md). React Native's `styled` takes components only: see [React Native](react-native.md).

## The shape of `styled`

```tsx
import { createStyle } from '@umber-style/react'

const theme = {
  palette: { primary: '#1b5fd1', onPrimary: '#ffffff', text: '#1a1a1a' },
  space: [0, 4, 8, 16],
  breakpoints: ['600px', '900px'],
}

const { styled, ThemeProvider } = createStyle(theme, { prefix: 'umber' })

const Card = styled('div', { name: 'Card' })({ padding: 16, borderRadius: 8 })

const CardHeader = styled('div', { name: 'Card', slot: 'header' })({ fontWeight: 600 })

const Badge = styled('span', {
  name: 'Badge',
  shouldForwardProp: (prop) => prop !== 'tone',
})<{ tone?: 'primary' | 'plain' }>(({ theme, tone }) => ({
  color: tone === 'primary' ? theme.palette.primary : theme.palette.text,
}))

const Row = styled('div', { name: 'Row' })(
  { display: 'flex', gap: 8 },
  ({ theme }) => ({ padding: theme.space[2] }),
  { '@media (min-width: 600px)': { gap: 16 }, '&:hover': { opacity: 0.9 } }
)

const Button = styled('button', { name: 'Button' })(({ theme }) => ({
  backgroundColor: theme.palette.primary,
  color: theme.palette.onPrimary,
}))
const WideButton = styled(Button, { name: 'WideButton' })({ width: '100%' })

const App = () => (
  <ThemeProvider theme={theme}>
    <Card as="section">
      <CardHeader>Title</CardHeader>
      <Badge tone="primary">new</Badge>
      <Row />
      <WideButton>Save</WideButton>
    </Card>
  </ThemeProvider>
)
```

`styled(tag, options)` returns a function that takes styles and returns a component. The rendered markup:

```html
<section class="umber-card-root-19c1q5u">
  <div class="umber-card-header-15j3uve">Title</div>
  <span class="umber-badge-root-n8ncc0">new</span>
  <div class="umber-row-root-1sgg100"></div>
  <button class="umber-wide-button-root-1r6qi7r">Save</button>
</section>
```

The provider is the outermost one: it renders no element, and its theme is declared on `:root`.

## Options

`styled(tag, options)` takes these options. `shouldForwardProp`, `mapProps` and `inputMemo` are the only ones the React Native binding uses; it ignores `name`, `slot` and `label`, and `target` is web only.

| Option              | Type                        | Default                              | Effect                                                                                                                            |
| ------------------- | --------------------------- | ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| `name`              | `string`                    | none                                 | The component's name. With it, the class is labelled `<name>-<slot>`                                                              |
| `slot`              | `string`                    | `root`                               | The part of the component this style is for. Used in the label                                                                    |
| `label`             | `string`                    | none                                 | The label of the class as it is written; it wins over `name`/`slot`                                                               |
| `shouldForwardProp` | `(prop: string) => boolean` | see below                            | Decides which props reach the element or component that is rendered                                                               |
| `target`            | `string`                    | none                                 | A class of your own that the element always has: see below                                                                        |
| `mapProps`          | `(props) => props`          | none                                 | What the component does to its props before it uses them: see [`mapProps`](#mapprops)                                             |
| `inputMemo`         | `boolean`                   | the style's `hasInputMemo` (`false`) | Whether the component does not call its style functions again for the same props and theme: see [The input memo](#the-input-memo) |

## Tag shorthands

`styled.div(...styles)` is `styled('div')(...styles)`, for every HTML and SVG tag, typed as the tag (`styled.button` takes the props of a `button`). They take no options: write `styled('div', options)` for those. The shorthands exist in the client build, the server components build, Vue, the default style (`import { styled } from '@umber-style/react'`) and `createStyle(...).styled`.

Each tag that React types as an element is an own enumerable member of `styled`, a getter that makes the shorthand when it is read. So `Object.assign(wrapper, styled)` copies them, and a wrapper of `styled` has `wrapper.div`. Reading a shorthand of the default style does not use it: `configure` can still be called after the copy. A name that looks like a tag and is not in that list is made when it is read, as before.

```tsx
const wrapper = Object.assign((tag: 'b') => styled(tag), styled)
const Strong = wrapper.b({ fontWeight: 700 })
```

```tsx
const Box = styled.div<{ tone?: string }>(({ tone }) => ({ color: tone }))
const Icon = styled.svg({ fill: 'red' })
```

`@umber-style/styled` has the same `styled` of the default style as its default export, for code that imports it that way: `import styled from '@umber-style/styled'`. Under the `react-server` condition it is the `styled` of the server build. It is a legacy entry for React only: it holds one line, a re-export of the `styled` of `@umber-style/react`, so that code written for a default export changes only the name of the package. New code imports `styled` from `@umber-style/react` and does not need it: the two are the same function, with the same engine, cache and theme.

## Name and slot labels

A label puts the component's name in its class, so the developer tools show `umber-card-header-15j3uve` and not `umber-15j3uve`. The label is `name-slot` in kebab-case: `ButtonBase` with the default slot is `button-base-root`. Without a `name` there is no label.

The same name can be used with different slots for the parts of one component, as `Card` and `CardHeader` do above. The label is not unique: it never decides which rule applies, only what the class is called.

A style can carry its own `label` key. `name` and `slot` write one for you.

The `label` option is a label as it is written, with no kebab-case: `styled('span', { label: 'AlertIcon' })` makes classes `<prefix>-AlertIcon-<hash>`, the base and the props class alike. Given with `name` and `slot`, it wins over them. A label is part of the class name only while the cache has `hasLabels`, which is on by default (see [Options reference](options.md)); without it the class is `<prefix>-<hash>`. Write a label with letters, digits, `-` and `_`: it goes into the class name as it is.

```tsx
const AlertIcon = styled('span', { label: 'AlertIcon' })({ color: 'red' })
// <span class="umber-AlertIcon-1x2y3z">
```

## Object styles and function styles

`styled(tag)(...styles)` takes any number of styles. Each is an object or a function:

- An object is used as it is. A component made only of objects reads no context at run time, and its class is computed once.
- A function receives the component's props and `theme`, and returns an object, `null`, `undefined` or `false` for nothing, or a list of them (below). A function that reads only `theme` is worked out once for each theme (it is part of the base, below). One that reads a prop runs on each render. Equal results give the same class, so nothing grows. Each render still returns a new object, which the cache compiles and hashes before it finds the class it has; with `hasStyleMemo` it finds the class from the object's contents (see [The style memo](style-memo.md)).

`theme` in a function style is the theme as references: a token is a `var(--name)` string, and everything that is not a token (breakpoints, your own functions) is its real value from the nearest provider. See [Themes](themes.md). A `theme` prop passed to the component is not forwarded to the element and does not replace this `theme`.

Styles merge in order, and a later key wins. A declaration written again moves to the end, so it wins over a shorthand written before it. A nested block (an at-rule such as `@media`, `@supports` or `@container`, or a selector such as `&:hover`) written again keeps the place where it first appeared, and the later one is merged into it, by the same rules inside it: `@media (min-width: 600px)`, then `(min-width: 900px)`, then the 600px block again stays in that order, so the 900px block still wins on a wide screen (`packages/core/src/style/serialize.merge.test.ts`; in Chromium, `packages/react/src/style/blockOrder.browser.test.tsx`).

The width blocks of a class are written in the order that lets the widest match win, whatever order the styles named them in (a component that wraps another names its blocks after the wrapped one's). Among the sibling keys of one style, at each level (the class itself, and each selector block inside it), a block whose only condition is one lower bound of the width (`@media (min-width: 600px)`, `(width >= 600px)`, `(600px <= width)`, the same with `inline-size`, and `@container` with a name or none) is written in ascending order of that width, and one whose only condition is an upper bound (`max-width`, `width <= `) in descending order. The blocks are reassigned within the places they already hold: a declaration, a selector, a `prefers-reduced-motion` block or any other key keeps its place relative to everything. `@media` blocks are ordered with `@media` blocks, and `@container` blocks with the `@container` blocks of the same name (or all unnamed); `screen and` and `all and` before the condition are read. Two blocks of the same width keep the order given. `@media (min-width: 1200px)` named first and `600px`, `840px` after it are written `600`, `840`, `1200` (`packages/core/src/style/breakpointOrder.test.ts`; through a component that wraps another, `packages/react/src/style/breakpointOrder.test.tsx`; in Chromium, `packages/react/src/style/breakpointOrder.browser.test.tsx`). In `Row`, none of the three styles reads a prop, so they become one class: `display: flex`, then `padding`, then the media rule and hover rule.

A key whose value is `undefined`, `null` or `false` declares nothing, and does not erase the same key of an earlier style. A parser that sets a property it was not given to `undefined` (`layout` of `@soroush.tech/styled-system` returns `{ width: undefined, height: undefined }` with no `size`) leaves the width of a style before it:

```tsx
const sizeStyle = ({ size = 40 }: { size?: number }) => ({ width: size, height: size })
const safeLayout = (props: { size?: number }) => layout({ ...props, size: undefined })
const Avatar = styled('span')<{ size?: number }>(sizeStyle, safeLayout)
// <Avatar size={80} /> has width: 80px and height: 80px.
```

The argument of a function is one object, the props with `theme`, shared by the style functions of one element in a render, on every platform. It is made in the render and never kept, so another element and another render get another. Never change it: in production a key that one function assigns or deletes is seen by the functions after it on the same element. In development (`NODE_ENV` is `development` on the web, the development checks of the engine; anything but `production` on React Native) it is frozen, and a function that assigns or deletes a key of it throws a `TypeError` that names the component:

```
[umber] A style function of "box-root" threw a TypeError of a write into a frozen object: Cannot define property tone, object is not extensible. In development the argument of a style function is frozen: it is one object, the props with the theme, shared by the style functions of the element in a render. Copy the argument before changing it: const own = { ...props }.
```

The part after `frozen object:` is the language's own message, which differs between JavaScript engines, and in Node between the first render of a component for a theme (`Cannot define property`) and the next (`Cannot add property`). Copy the argument first, and change the copy:

```tsx
const toneStyle = (props: { tone?: string }) => {
  const own = { ...props, tone: props.tone ?? 'plain' }
  return { color: own.tone === 'plain' ? 'inherit' : own.tone }
}
```

The `theme` in it cannot be written in development either: see [Themes](themes.md#the-theme-a-function-gets-is-shared-never-change-it).

### A function that returns a list

A function style may return a list instead of one object, nested to any depth. Its items are style objects, `css()` values and sheet entries, further lists, `null`, `undefined` and `false`; they merge in order, the last winning, exactly as if they had been separate styles in that order. A wrapper that adds the overrides of a theme returns as many as apply:

```tsx
const card = css({ padding: 8 })
const Toggle = styled('div')<{ isOn?: boolean }>(({ isOn }) => [
  { color: 'red', margin: 1 },
  [null, isOn && { color: 'blue' }, [undefined, card]],
  false,
])
// <Toggle isOn /> has the class of css({ color: 'red', margin: 1 }, { color: 'blue' }, card):
// margin: 1px, color: blue, padding: 8px.
```

A function that returns a list is cached and compared as one that returns an object is: it reads only `theme`, its list is part of the base class; it reads a prop, its list is part of the props class.

Anything else a function returns is not a style: a string, a number, `true`, a function. In development (`NODE_ENV` is `development`) each is warned about once for each message, with the label of the component, and a list is searched item by item. Outside development nothing is checked: a string is used as a class name, as it always was, and the rest is left out.

## The base and the props part

The base is the leading part of a component's styles that does not depend on props; it may use theme tokens. It is one class, written once. The props part is everything from the first style that depends on props, and gives one class for each distinct result:

```tsx
const Flex = styled('div', { name: 'Flex' })<{ gap?: number }>(
  { display: 'flex', minWidth: 0 },
  ({ theme }) => ({ color: theme.palette.text }),
  ({ gap }) => ({ gap }),
  { boxSizing: 'border-box' }
)
```

Here the base is `display`, `min-width` and `color` (the function reads only `theme`). The props part is the `gap` function and the `boxSizing` object after it: `boxSizing` does not depend on props, but it comes after a style that does, and it must stay after it. An element is `<div class="umber-flex-root-... umber-flex-root-...">`: the base, then the props class.

- A style depends on props when it is a function that reads any key of its argument other than `theme`, spreads or lists it (`{ ...props }`, `Object.keys(props)`, `'x' in props`), or is a parser that reads props by key, such as `space` from `@soroush.tech/styled-system`.
- A component made only of objects, or of objects and functions that read only `theme`, has no props part: one class, as before.
- A component whose first style depends on props has no base class.
- `hasBaseClass: false` (see [Options reference](options.md)) writes one class for the whole list, as before the split existed.
- With `hasLayers: false`, a component that is given something from outside (`style`, `className`) merges everything into one class, as before: without layers there is no order between classes to rely on.

Give a function the type of your props with the type argument, as `Badge` does: `styled('span')<{ tone?: 'primary' | 'plain' }>(...)`, or annotate the parameter of the function, `({ tone }: { tone?: 'primary' | 'plain' }) => ...`: the props it names, `theme` left out, are the component's (see [Typed styles](typed-styles.md#the-props-of-a-styled-component)).

## The input memo

A style function runs on every render of its component, with a new argument, and what it returns is merged,
compiled and named again, however little changed (the cost is in [Benchmarks](benchmarks.md)). The input
memo skips all of it for an input it has seen. It is an option you turn on: `hasInputMemo: true` in `createStyle` or
`configure` turns it on for every component of the style, and `inputMemo: true` or `inputMemo: false` in
`styled(tag, options)` decides for one component whatever the style says (a component that wraps another has
its own option; it does not take the wrapped one's). See [Options reference](options.md#hasinputmemo).

It pays only for a style function that reads named props (`({ tone, size }) => ...`). For a function that reads
all its props, by a rest spread, `Object.keys` or `for...in`, it caches nothing, because there is no set of
props to key on, and the tracking then costs a little (in one design system, whose functions all spread the
props, 1 input in 1,140 was kept and the allocation was about 14% higher). So turn it on for components whose
functions read named props, and leave it off for the rest.

What it does, for a component with a function style:

- The first time an input comes, it calls the functions with a recording argument and notes which props they
  read. It keeps the class they led to (on React Native, what they returned) with the values of those props
  and the theme, up to 8 inputs for each component, the one used least recently leaving first.
- When the same values come again (compared with `Object.is`) under the same theme object, it returns what it
  kept without calling the functions. A prop the functions did not read does not count: it may change, and
  the functions are not called again.
- It does not keep a call that reads the props as a whole (a spread, `Object.keys`, `in`), or reads a prop
  that is an object or a function (it cannot tell whether it changed inside): those calls run every render,
  as without the memo. A function that is not pure, and cannot be made so, leaves the memo off for its component.
- After 16 calls in a row that nothing it kept answered (inputs that never repeat, or more variants in turn
  than 8), the memo of that component stops for good: the functions get their argument unrecorded, as with the
  memo off, so that a component it cannot help does not pay for it.
- A class that the cache has dropped is made again, and the output is the same with the memo and without it.

The memo is right only when a style function is a function of its props and the theme: a value it reads
from anywhere else (a variable of your module, `Date.now()`, a store, a prop that is mutated in place) is not
part of the input, so a change of it is not seen and the old class stays. Write such a function with the value
as a prop, or leave the memo off for that component.

In development (the development checks on) the memo never answers: the functions run every render, as always,
and each time it has an input it kept it compares what they gave with what it kept. If they differ, it warns
once for the component, naming it and the props it read: "... read something besides its props and the theme
(props it read: tone)". A program that runs its tests with the checks on finds an impure function there before
production does. How to turn the option on safely, and what the check cannot see, is in
[Options reference](options.md#turning-the-input-memo-on-safely).

```tsx
const { styled } = createStyle(theme)
const Bar = styled('div', { inputMemo: true })<{ tone: number }>(({ tone }) => ({
  opacity: tone / 4,
}))
// <Bar tone={2} /> again: the function is not called and the class is the same.
```

(`packages/react/src/style/inputMemo.test.tsx`, `packages/vue/src/inputMemo.test.ts` and
`packages/react-native/src/styled/styleMemo.test.tsx`.)

## Which props reach the element

`theme`, `className` and `style` are the component's own and never reach the element, and so is `as` where it replaces what is rendered (see [`as`](#as)). Of the other props, a string tag such as `'span'` receives by default only those that `@umber-style/is-prop-valid/react` is true for (see [Prop filters](prop-filters.md)):

- the attributes of HTML and SVG, by the names React gives them (`id`, `title`, `type`, `disabled`, `tabIndex`, `htmlFor`, `viewBox`, `strokeWidth`, `xlinkHref` and the rest), and their older spellings (`class`, `for`, `autofocus`);
- `data-*` and `aria-*` attributes in any case, `x-*`, and event handlers (`onClick`, `onPointerDownCapture`: `on` followed by a character whose code is below 91, a capital letter, a digit, `-` or `:`);
- React's own props: `children`, `ref`, `key`, `dangerouslySetInnerHTML`, `defaultValue`, `defaultChecked`, `suppressHydrationWarning`, `suppressContentEditableWarning`.

So a prop that only the styles read stays off the element:

```tsx
const Button = styled('button')<{ variant?: string; isActive?: boolean }>({ color: 'red' })
const go = () => undefined

const App = () => (
  <Button variant="filled" isActive type="submit" data-test="b" aria-label="go" onClick={go} />
)
```

renders `<button type="submit" data-test="b" aria-label="go" class="...">` with the click handler, and neither `variant` nor `isActive`. A custom element (a tag with a hyphen, `'my-element'`) receives every prop, because its attributes are its own. A component (a tag that is not a string) receives every prop but `theme` and `style`, and `className` with the engine's classes in it; a component that is not made by `styled` receives `as` too, unless a `shouldForwardProp` keeps it off.

`shouldForwardProp` replaces that default: with it, a prop reaches the element or the component exactly when it returns `true`, whatever is rendered. In `Badge` above, `(prop) => prop !== 'tone'` keeps `tone` off and forwards everything else, an unknown attribute included.

The list is a module of `@umber-style/is-prop-valid`, a dependency of the binding that an app's bundler includes once: about 4.4 KB minified (2.3 KB gzipped). The Vue and React Native bindings have no default filter, and take the entry of their platform as `shouldForwardProp` when you give it: see [Prop filters](prop-filters.md), [Vue](vue.md) and [React Native](react-native.md).

The filter is applied to what is finally rendered: if you change the element with `as`, the default filter is only used when the new element is a string, and a `shouldForwardProp` you give is used for any element.

## `target`

`target` gives the element a class of your own, after the engine's classes: a stable name that a parent's selector, a test or a tool can find, whatever the hash of the styles is. It is not a style and has no rule. A component that wraps another keeps the wrapped component's `target` and adds its own:

```tsx
const Card = styled('div', { name: 'Card', target: 'card' })({ color: 'red' })
const WideCard = styled(Card, { target: 'wide' })({ width: '100%' })
```

`<Card className="mine" />` renders `<div class="umber-card-root-... mine card">`, and `<WideCard />` renders `<div class="umber-card-root-... card wide">`.

## `as`

The `as` prop renders another element or component in place of the one the component was made from:

```tsx
<Card as="section">...</Card>
```

The class is the same. One rule decides whether `as` replaces what is rendered:

```ts
rendered = (!shouldForwardProp('as') && props.as) || base
```

`base` is what the component was made from (for a styled component made from a styled component, the tag or component at the end of the chain), and `shouldForwardProp` is the filter in effect: the one you give, else the one inherited from the wrapped styled component, else the default for `base`. A filter that keeps `as` off lets it replace the base; one that forwards it passes it on as a prop.

| Made from                                                                                       | Without `shouldForwardProp`                                                                                                                                                     | With `shouldForwardProp`                                                                                                             |
| ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| A string tag: `styled('button')`                                                                | The default does not forward `as`, which is not an HTML attribute: `as` replaces the tag                                                                                        | `as` replaces the tag too: a filter given for a string tag is not asked about `as`                                                   |
| A styled component: `styled(Button)`                                                            | The two are one element (see [Wrapping a styled component](#wrapping-a-styled-component)): the rule is applied to the base at the end of the chain, with the filter it inherits | The same, with the filter you give                                                                                                   |
| Any other component (a function or class component, `forwardRef`, `memo`): `styled(Typography)` | The default forwards every prop, `as` included: the component is rendered, and `as` is one of its props                                                                         | It returns `false` for `as`: `as` replaces the component. It returns `true`: the component is rendered, and `as` is one of its props |

On React Native the same rule holds, with the built-in components of the platform (`View`, `Text`, `Pressable`, ...) where the web has a string tag: they are always replaced by `as`; any other component gets `as` as a prop unless its filter rejects it; and a tag name in `as` where it replaces the component is a `TypeError`, as React Native has no tags (see [`as` on React Native](react-native.md#as)).

Where `as` replaces the base, `as` itself is not forwarded, and the props of what is rendered go through the filter in effect when there is one (for a string and for a component alike), else through the default of what is rendered: the attributes of HTML and SVG for a string, every prop for a component.

A styled component made from a styled component made from `Typography` is still made from `Typography`, so the rule is applied to `Typography`. A component that takes `as` itself decides what to render:

```tsx
const join = (...names: (string | false | undefined)[]) => names.filter(Boolean).join(' ')
const Typography = ({ as: Tag = 'span', color, variant, className, ...rest }: TypographyProps) => (
  <Tag
    className={join(
      'typography',
      `typography-${variant}`,
      color && `typography-${color}`,
      className
    )}
    {...rest}
  />
)
const Link = styled(Typography, {
  shouldForwardProp: (prop) => prop !== 'underline',
})<{ underline?: string }>(({ underline }) => ({ textDecoration: underline }))

const App = () => (
  <Link as="a" color="primary" variant="inherit" underline="always" href="#top">
    top
  </Link>
)
```

renders `<a href="#top" class="typography typography-inherit typography-primary umber-...">top</a>`: the filter forwards `as`, so `Typography` rendered the `a`, its own classes are there, `color` and `variant` were its props and are not attributes, and `underline` was kept off by `shouldForwardProp`.

A filter that keeps `as` off, such as one that forwards only the attributes of HTML, makes `as` replace the component:

```tsx
const TableElement = (props: ComponentProps<'table'>) => <table {...props} />
const Table = styled(TableElement, {
  shouldForwardProp: (prop) => prop === 'id',
})({ borderCollapse: 'collapse' })
// <Table as="div" id="t" /> is <div id="t" class="umber-...">: TableElement is not rendered.
// <Table /> is <table class="umber-...">.
```

In React, `as` of a component that is not made by `styled` is typed by the component's own `as` when it has one (`'span' | 'a'` for `Typography`); otherwise, and made from a tag or a styled component, it is any element type.

Where `as` can be any element type, a React styled component also accepts, with `as`, the props of the tag or component given, along with the props of its own type argument, and types a handler and `ref` by it. From `packages/react/src/styled/asProps.types.test.tsx`:

```tsx
const Toned = styled('button')<{ tone?: 'quiet' | 'loud' }>({ padding: 8 })

const link = (
  <Toned as="a" href="/api" tone="quiet">
    API
  </Toned>
)
```

The props of the tag or component the component was made from stay accepted with `as`, also next to props of the new one (`<Button as="a" href="/docs" formAction="/save">`), and an inline handler that only the original declares is typed by the original. A prop that both declare has the type of what `as` names, and a prop that the original requires is not asked for next to a prop that only the new element takes. See [Limits](#limits).

## Wrapping a styled component

`styled(Button)(more)` does not render a `Button` inside a new element. It makes one component with the styles of `Button` first and yours after, rendered as the same element with one class. In the example, `WideButton` is one `button` with `background-color`, `color` and `width`. Its label is its own, the last of the chain: `wide-button-root`, not `button-root-wide-button-root` (0.11.1; earlier versions joined the labels of the chain, inner first). `shouldForwardProp` is inherited from the wrapped component unless you give one.

Every class of a wrapper carries its own label alone, however deep the chain is: the base class and the props class of `Popover = styled(Paper, { label: 'Popover' })` are `umber-Popover-<hash>`, and `styled(Popover, { label: 'Tiny' })` gives `umber-Tiny-<hash>`. The hash and the merged declarations are the ones of the whole chain, as before. A wrapper given no label has none, and its classes are `umber-<hash>`; a test or a rule of CSS that found an element by the label of a component it wraps (`[class*="-Paper-"]`) needs to name the wrapper's label, or give it a `target`:

```tsx
const byVariant = ({ variant }: { variant?: string }) => ({ fontWeight: variant ? 700 : 400 })
const Typography = styled('span', { label: 'Typography' })({ margin: 0 }, byVariant)
const Wrapper = styled(Typography, { label: 'W' })({ padding: 1 })
const Plain = styled(Typography)({ padding: 1 })
// <Typography variant="a" /> is <span class="umber-Typography-147y03t umber-Typography-1kjq2di">
// <Wrapper variant="a" />    is <span class="umber-W-147y03t umber-W-1g2lyul">
// <Plain variant="a" />      is <span class="umber-147y03t umber-1plbrlr">
```

`umber-W-147y03t` has the declarations of `umber-Typography-147y03t` (the same hash), written again under the label of the wrapper.

Wrapping any other component works, and then the styles go to that component as a `className`:

```tsx
const Link = ({ className, children }: { className?: string; children: string }) => (
  <a className={className}>{children}</a>
)
const BlueLink = styled(Link)({ color: 'blue' })
```

The component must accept `className` and put it on an element, as it must for any styling that uses classes.

Wrapping a component that has a base class keeps that base. The wrapper's styles come after the styles of the wrapped component, and the split is made on the whole list:

- the wrapped component has props-dependent styles: the wrapper's element carries the same base (under the label of the wrapper), and the rest of the list (the props part of the wrapped component, then all of the wrapper's styles) is its props part;
- the wrapped component has none (it is all base) and the wrapper's styles start with a function that reads props: the element carries the class of the wrapped component as it is, and the wrapper's styles are the props part. With a label of its own, the wrapper has the base under its label after that class, which stays so that the wrapped component as a selector (`${Paper}`) still matches the element: `<div class="umber-Paper-1 umber-Popover-1 umber-Popover-2">`;
- the wrapped component has none and the wrapper's styles start with plain objects: the plain objects are added to the base, which is then a new, larger class under the label of the wrapper. The declarations of the wrapped component are written again in it. The other choice, keeping the base of the wrapped component and adding the objects as a second fixed class, would write fewer declarations once, but it would put them in the props part, so that they would be repeated in every distinct props class. A wrapper without any props-dependent style also keeps the single class it always had.

## `mapProps`

`mapProps` is a plain function that the component calls once per render, before anything else, with the props it received (the attributes on Vue). What it returns is the props the component uses from then on: for its function styles, the `style` prop and `className` (`class` on Vue), `as`, the filter and the element. It is for a component whose props are not the ones its styles and its element read: a `slotProps` object that overrides the props of the root, a prop that stands for another.

```tsx
interface ViewProps extends ComponentProps<'div'> {
  slotProps?: { root?: ComponentProps<'div'> }
}

// The props of the slot over the props of the component; the class names join.
function mergeOverrides(slot: ComponentProps<'div'>, props: ComponentProps<'div'>) {
  const className = [props.className, slot.className].filter(Boolean).join(' ')
  return { ...props, ...slot, className: className || undefined }
}

const View = styled('div', {
  name: 'View',
  mapProps: ({ slotProps, ...props }: ViewProps) =>
    slotProps?.root ? mergeOverrides(slotProps.root, props) : props,
})<ViewProps>()

// The outer mapProps runs first: it gives the `slotProps` that the one of `View` reads.
const Panel = styled(View, {
  mapProps: ({ id, ...props }: ViewProps) => ({
    ...props,
    slotProps: { root: { id: `panel-${id}`, className: 'panel' } },
  }),
})<ViewProps>()
```

- It runs first of all, so `as` is read from what it returns: it may set `as` or remove it.
- `styled(View, { mapProps })` is one component on the web, and it keeps the `mapProps` of `View` and adds its own. The outer one runs first, then the one of `View` on what it returned: the order of a component that wraps `View` and renders it. On React Native the inner styled component is rendered as its own component, which gives the same order.
- It is pure. On React it calls no hook: the server components build has none. On Vue it calls nothing that reads the component's context (no `inject`, no composable): it runs in the render function, before the component's own calls. It runs on every render, so keep it cheap.
- Return what it does not change. A prop it leaves out of the result is gone for the component, `children` and `ref` included (`ref` is a prop in React 19).
- Annotate the parameter with the props of the component, in the default and in the strict style types. `styled(tag, options)` takes the options before the props type exists, so the check is made at the next call, `<Props>(...styles)`: the props of the component (those of the tag, and the declared ones) must fit the parameter. A parameter that takes props the component does not have is an error, and so is one that is not annotated.
- Annotate the result with the props it gives, to have it checked. The engine does not check the result itself: without an annotation TypeScript widens a literal such as `color: 'error'` to `string`, and a check would reject correct code.
- A component with no `mapProps` pays nothing for it: one check of a missing function on the web, nothing on React Native.

An `ErrorText` over a text component, whose `error` prop stands for a colour token. The result is annotated `TextProps`, so the token that is misspelt is caught, and a parameter that is wrong in the two ways of the list is an error at the call that follows:

```tsx
interface TextProps {
  color?: 'primary' | 'error'
}
interface ErrorTextProps extends TextProps {
  error?: boolean
}

// The parameter has the props of the component, the result the props it gives: a wrong token is caught.
const ErrorText = styled('span', {
  mapProps: ({ error, ...props }: ErrorTextProps): TextProps => ({
    ...props,
    color: error ? 'error' : props.color,
  }),
})<ErrorTextProps>()

const Misspelt = styled('span', {
  mapProps: ({ error, ...props }: ErrorTextProps): TextProps => ({
    ...props,
    // @ts-expect-error 'eror' is not a token of the colour
    color: error ? 'eror' : props.color,
  }),
})<ErrorTextProps>()

// @ts-expect-error the parameter requires `other`, which the component does not take
styled('span', { mapProps: (props: { other: number }) => props })<ErrorTextProps>()

// @ts-expect-error the parameter is not annotated
styled('span', { mapProps: ({ error, ...props }) => ({ ...props, error }) })<ErrorTextProps>()
```

The two errors of the calls are reported at the factory call, and read: `The 'this' context of type 'void' is not assignable to method's 'this' of type '{ 'the parameter of mapProps does not take the props of the component': { other: number; }; }'`. For a parameter that is not annotated, the type in that message is what its destructuring names, `{ [x: string]: any; error: any; }`: the shape of its destructuring, where every name is required.

## Template strings

The function that `styled(tag, options)` returns can also be used as a tag: the template is CSS text, and it is one style of the component, the same as the equal object. `css` and `keyframes` take the same form (see [Style sheets](style-sheets.md) and [Animations and global styles](animations-and-global-styles.md)), and so does `globalStyles`.

```tsx
const Title = styled('h1', { name: 'Title' })<{ isMuted?: boolean }>`
  margin: 0;
  color: ${({ theme, isMuted }) => (isMuted ? 'gray' : theme.palette.primary)};
  &:hover {
    opacity: 0.8;
  }
  @media (min-width: 600px) {
    font-size: 2rem;
  }
`

const Tag = styled.span`
  padding: ${({ theme }) => theme.space[1]}px 8px;
`
```

The text holds declarations, nested rules (`&:hover { }`, `> p { }`), at-rules that hold rules (`@media`, `@supports`, `@container`), block comments, and line comments (`//`) outside parentheses. A property is written in kebab-case and becomes the camelCase key (`font-size` is `fontSize`); a value is kept as text, so `2rem` stays `2rem`. A property declared twice in one block is a fallback list, as in CSS.

What is between `${ }`:

- a string, a number, an `alpha()` result or a `keyframes` name is text, in a value, a selector or a property name; `null`, `undefined`, `true` and `false` are nothing;
- a style object, a `css()` value or a list of them, standing alone on its line between declarations, is merged in at its place;
- a styled component is a selector (below);
- a function is called with the props and `theme`, as a function style is, and what it returns is read as one of the above. A template with a function is a function style: `Title` reads `isMuted`, so it has a props class for each value; `Tag` reads only `theme`, so it is part of the base, one class.

Give the props a type with the type argument, as `Title` does, or annotate the parameter of a function in the template (`${({ isMuted }: { isMuted?: boolean }) => ...}`): the props it names are the component's. A template that holds a styled component infers none, and takes the type argument (see [Typed styles](typed-styles.md#the-props-of-a-styled-component)). A template that cannot be read throws a `TypeError` with its line and the text around the place.

**What the parser costs.** The parser of the template form is part of `@umber-style/core` and is loaded with it, by every binding, also by code that writes objects only: `css`, `keyframes`, `globalStyles` and `styled` import it statically, so a bundler cannot leave it out. It is about 4.7 kB of the 73.7 kB of the core minified (6.4%), and about 1.6 kB of 26.2 kB gzipped (6.0%). Measured with the bundler of the repository (rolldown 1.3, `--minify`, ESM) on `packages/core/src/index.ts`, once as it is and once with `packages/core/src/sheet/templateStyle.ts` replaced by functions that read nothing: 73,706 and 68,977 bytes minified, 26,210 and 24,646 bytes after `gzip` at its default level.

## A styled component as a selector

A styled component is a selector in a template, and in a key: as text it is `.` and a class that every element of it has.

```tsx
const Icon = styled('span', { name: 'Icon', target: 'icon' })<{ size: number }>(({ size }) => ({
  width: size,
}))
const Button = styled('button', { name: 'Button' })`
  ${Icon} {
    margin-right: 4px;
  }
  &:hover ${Icon} {
    opacity: 0.8;
  }
`
```

The rules are `.umber-button-root-... .icon{margin-right:4px;}` and `.umber-button-root-...:hover .icon{opacity:0.8;}`. The class is:

1. the component's own `target`, when it has one (each of its classes, when it holds several);
2. else, when none of its styles is a function, its class: the one class every element of it has, the same in every build;
3. else there is none, because the classes of its elements depend on the props or the theme, and using it as a selector throws a `TypeError` that asks for a `target`.

In an object style write the key with `at`: `at(`&:hover ${Icon}`, { opacity: 0.8 })`.

## Interaction states

Hover, press, focus and disabled styles are written with `state(name)` and `at`, once, for every platform:

```tsx
import { Pressable } from 'react-native'
import { at, createStyle, state } from 'umber-style/react-hybrid'

const { styled } = createStyle({ palette: { primary: '#8a4b2a' } })

const Button = styled(Pressable)({
  opacity: 1,
  ...at(state('pressed'), { opacity: 0.7 }),
  ...at(state('disabled'), { opacity: 0.4 }),
})
```

`state` is exported by `@umber-style/core`, by every binding and by the root of every platform of `umber-style`, and it is the same function in each: the key it gives (`@state pressed`) is the same data wherever the style is made. The set is fixed: `hovered`, `pressed`, `focused`, `disabled`. Any other name is a type error, and in development, from plain JavaScript, a warning: `[umber-style] state("pressd") names no state: ...`.

| Key                 | On the web, the selector it is written as | On React Native, it applies while                                                                                                                                         |
| ------------------- | ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `state('hovered')`  | `&:hover`                                 | the component reports a pointer over it (`onHoverIn` / `onHoverOut`): a desktop or web target, or an app that turns the pointer-event flag on. A phone build reports none |
| `state('pressed')`  | `&:active`                                | a `Pressable` reports `{ pressed }`; another component gets the `pressed` prop                                                                                            |
| `state('focused')`  | `&:focus-visible` (keyboard focus)        | the component has any focus (`onFocus` / `onBlur`): React Native cannot tell keyboard focus from touch focus                                                              |
| `state('disabled')` | `&:disabled, &[aria-disabled="true"]`     | `disabled`, `aria-disabled` or `accessibilityState.disabled` is true, or `editable` is false (a `TextInput`)                                                              |

In a shared style (`umber-style/react-hybrid`) the block of a state key, and of a `whenScheme()` key, takes the keys both platforms have and state blocks, not a web-only key and not a `web` or `native` part: `at(state('pressed'), { display: 'grid' })` is a type error. Put a web-only key in `web: { ...at(state('pressed'), { display: 'grid' }) }` instead.

**On the web** a state key is the selector key written by hand. The rules, the class name and their order are the same, byte for byte, as with `'&:active': { ... }` (`packages/core/src/style/state.test.ts`, and the tests of the React client and server builds and of Vue compare the two forms):

```ts
compileRules('.x', {
  opacity: 1,
  ...at(state('hovered'), { opacity: 0.9 }),
  ...at(state('pressed'), { opacity: 0.7 }),
  ...at(state('focused'), { outlineWidth: 2 }),
  ...at(state('disabled'), { opacity: 0.4 }),
})
// '.x{opacity:1;}'
// '.x:hover{opacity:0.9;}'
// '.x:active{opacity:0.7;}'
// '.x:focus-visible{outline-width:2px;}'
// '.x:disabled,.x[aria-disabled="true"]{opacity:0.4;}'
```

No script runs for them, server rendering and extraction write the same CSS, and a state key nests and combines with `when()`, `whenScheme()`, media keys, selectors and other state keys as the selector would: `at(state('pressed'), { ...at(state('disabled'), { opacity: 0.2 }) })` is `:active:disabled, :active[aria-disabled="true"]`. In Chromium each key changes the computed style (`packages/react/src/style/states.browser.test.tsx`): hover, a pointer held down, keyboard focus and not the focus a click gives, the `disabled` attribute and `aria-disabled="true"`.

**On React Native** each key is a condition that the binding evaluates when the component renders, as it does for `when()` and a media key. A `Pressable` needs nothing more; another component is told the state through the props `pressed`, `hovered` and `focused`. How each state is learned, and what it costs, is in [React Native](react-native.md#interaction-states). A change of state can be animated on both platforms with a `transition` (`transition: 'opacity 150ms ease-out'` next to the state key): the web's CSS runs it, and React Native runs it with the animated entry, see [Transitions and state keys](react-native.md#transitions-and-state-keys).

**When to use which.** Use a state key in a style that React Native renders too: a shared component, a design system. A selector key stays right for what has no state key, or exists on the web only: `&:hover:not(:disabled)`, `&:focus` (any focus on the web), `&:focus-within`, `&::placeholder`, `& svg`. Put such a key in the `web` part of a shared style; outside it React Native drops it with a development warning, as before. A state of the component itself (selected, expanded, checked, current) stays in a function style, which runs on both platforms already. A focus ring stays the web's `outline`: React Native cannot report keyboard focus, so `focused` there is any focus, and a ring drawn for it would show on every tap.

## Media keys on React Native

A key that starts with `@media` is the same key on every platform. On the web it is a media rule, and the browser decides it. On React Native there is no style sheet to decide it, so the binding evaluates the query against the window and the system settings and merges the block of a query that matches:

- `min-width`, `max-width`, `width`, the same three for `height`, and their range form (`width >= 600px`, `400px <= width < 800px`);
- `orientation`, `prefers-color-scheme` and `prefers-reduced-motion`;
- `and`, a comma list, `not`, and the media types `all`, `screen` and `only`;
- lengths in `px` or with no unit, and `rem` and `em` as `remBase` times their number.

Any other feature, media type or unit never matches, with a development warning that names it, and `@container` and `@supports` blocks are dropped. The matching blocks merge over the plain keys of their object in the order they are written, as on the web (the width blocks first put in the order the web writes them: see [Object styles and function styles](#object-styles-and-function-styles)), and a component renders again only when the set of its matching queries changes. See [Media queries](react-native.md#media-queries) for the whole table, what is cached, and `useMediaQuery`.

## Animations and styles outside a class

A style names an animation that `keyframes` made, inside the `animation` shorthand or as `animationName`; the `@keyframes` rule is written once, with the first class that uses it. Styles for `body`, a reset or a `@font-face` are not a component's: write them with `globalStyles` and render them with `Global`. Both are in [Animations and global styles](animations-and-global-styles.md).

```tsx
const { styled, keyframes } = createStyle(theme, { prefix: 'umber' })

const pulse = keyframes({ '0%, 100%': { opacity: 1 }, '50%': { opacity: 0.4 } }, { label: 'pulse' })

const Dot = styled('span', { name: 'Dot' })({
  animationName: pulse,
  animationDuration: 800,
  animationIterationCount: 'infinite',
})
```

A number for `animationDuration` (and `animationDelay`, `transitionDuration`, `transitionDelay`) is in milliseconds: `800` is `800ms`.

## Merging with `className` and `style`

A `className` you give a styled component is kept, and any class the engine made in it is merged into the component's overrides. The `style` prop takes sheet entries and objects and turns them into a class. Both are covered in [Style sheets and the style prop](style-sheets.md) and [Cascade layers and overrides](cascade-layers.md).

### The labels of merged styles

A component that is not made by `styled` often gives its `className` to a styled root. An engine class that arrives there is read back to its styles and merged into the root's override class, and that class carries the labels of everything merged into it: the labels of the root first, then the labels of the class that came in:

```tsx
const Root = styled('span', { label: 'Typography' })({ margin: 0 })
const Typography = ({ className, children }: { className?: string; children?: ReactNode }) => (
  <Root className={className}>{children}</Root>
)
const Link = styled(Typography, { label: 'Link' })({ color: 'blue' })
const NavLink = styled(Link, { label: 'NavLink' })({ fontWeight: 700 })
// <Typography /> is <span class="umber-Typography-147y03t">
// <Link />       is <span class="umber-Typography-147y03t umber-Typography-Link-3n5swy">
// <NavLink />    is <span class="umber-Typography-147y03t umber-Typography-NavLink-13lzy4r">
```

So the developer tools show which components styled the element, and a test finds it by `-Link-` as well as by `-Typography-`. It is the rule of every merge of labels through `className`, and in `css()` and `cache.css` (a chain of styled components keeps the last label, see above):

- the labels are joined by `-` in the order of the merge, the inner component first: `<prefix>-<inner>-<outer>-<hash>`;
- a label that is already written, as a whole run of the `-`-separated parts before it, is not written again: `styled(Button, { label: 'Button' })` adds nothing;
- a style or a class with no label adds none: the class of `styled(Typography)` given to the root leaves `umber-Typography-<hash>`;
- with `hasLabels: false` no class has a label, and the names are `<prefix>-<hash>`;
- a class name that is not the engine's passes through untouched, and a `className` with no engine class in it merges nothing.

Every class the merge makes carries the joined label: the override class with layers, the one merged class of the element without them (`umber-Typography-Link-<hash>`). The base and props classes of the root stay the root's own.

## A value that changes without a render

A plain object in `style` is the default way to give a component a value: each value is a class, and the class of the old value goes when nothing uses it (see [No inline styles](no-inline-styles.md#a-value-that-changes)). For a value that changes many times a second (a slider's thumb, a progress bar, a scroll position) `useStyleValue` writes the class once and changes a CSS variable instead. The form is the same on the web, in Vue's way of writing it, and on React Native:

```tsx
const [left, setLeft] = useStyleValue('10%') // or useStyleValue(10)

<Thumb style={{ left }} />                     // the value straight into a style
setLeft('40%')                                 // or setLeft((previous) => ...)
left.get()                                     // outside a render
```

`useStyleValue(initial)` takes a number or a percentage (`'10%'`) and returns `[value, setValue]`, as `useState` does. `value` goes as it is into a style: at the top level, in a nested selector or an at-rule, in the result of a style function, in a sheet entry or in `css()`. `setValue(next)` takes a value or a function of the previous one, and changes it with no render. A number stays a number and a percentage stays a percentage: `get()` returns `10` or `'10%'` as the first value was, and so does the `previous` that a setter function gets. The same source runs on both platforms through `umber-style/react-hybrid`, which has this form and nothing more (see [Typed styles](typed-styles.md#web-and-mobile-umber-stylereact-hybrid)); `packages/react-hybrid/src/sharedStyleValue.test.tsx` runs one component on the web and on React Native.

The two differences from `useState`:

- The setter renders nothing. What reads the value in JavaScript reads `left.get()`; nothing that rendered from it renders again.
- `left` is not a number. It is a reference that a style reads, so `left + 1` is a type error.

What each platform adds is below.

### On the web

```tsx
const style = createStyle({}, { prefix: 'sb' })
const Thumb = style.styled('div', { name: 'Thumb' })({ position: 'absolute' })

function Slider() {
  const [left, setLeft] = style.useStyleValue(10, '%')
  return <Thumb data-testid="thumb" style={{ left: `${left}`, top: multiply(left, 2) }} />
}
```

A value given as a property value, `{ left }`, is written as the reference to its variable, `var(--<prefix>-value-<id>, 10%)`, exactly as `${left}` is (`packages/core/src/style/liveStyle.test.ts`; in Chromium, `packages/react/src/hooks/useStyleValue.browser.test.tsx` sets the computed `left` through `{ left }` and changes it 300 times with no new rule). The template string and the helpers `add`, `subtract`, `multiply`, `divide` and `negate`, which take the value as they take a token, keep working. `setLeft(next)`, or `setLeft((previous) => previous + 5)`, writes the variable on the element that reads it (see below). In `packages/react/src/hooks/useStyleValue.test.tsx` 300 calls change the value on the element each time, the component renders once, and its class stays the same; in Chromium the computed `left` follows each of 300 calls with no rule written or removed, and a `transition: left 2s linear` on the element runs (`left` is `100px` halfway between `0px` and `200px`).

**The unit.** The variable holds the number as the engine writes a number for any custom property: as it is, with no unit. Two ways give it one. A percentage as the first value, `useStyleValue('10%')`, reads the unit from it: the variable holds `10%`, `get()` returns `'10%'`, and the setter takes `'40%'` or a number. A string set must keep the unit (`'40px'` is a `TypeError`, and a type error in a typed source), and a number keeps it: after `setLeft(12.5)` the variable holds `12.5%`. Or give the unit as the second argument, `useStyleValue(0, 'px')` or `useStyleValue(10, '%')`: the variable holds `0px`, `10%`, `get()` returns the number, and the setter takes numbers only. A unit is `%` or letters; another throws a `TypeError`, as does a unit given together with a percentage, and a number that is not finite.

**Where it is declared and where it is written.** While the component is mounted its variable is declared with its first value in a rule of its own, `:root{--<prefix>-value-<id>:10%;}`, in the theme layer (`@layer <prefix>-theme`, or no layer without layers), in a style element of its own, `<style data-style="<prefix>-values">`, written with `insertRule`. The element carries the nonce of the cache. Under a `CacheProvider` the variable is named after the provider's prefix and declared in its cache's document (an iframe's: tested in Chromium too). The rule is removed when the component unmounts.

A change does not touch that rule. A styled component whose class reads the value attaches its element to it once it is mounted, and each set writes the variable on that element through the CSSOM (`element.style.setProperty`), from script: about 0.005 ms a write, whatever the size of the page, where a declaration changed in a rule on `:root` made the browser recheck every element (6.6 ms on a page of 12,000 elements; the numbers of both are printed by `packages/react/src/hooks/liveValueCost.browser.test.tsx`, GitHub #230 and #233). An element inherits the variable to what is inside it, so a `{ left }` read by a descendant works as before. The value counts as read by a styled component in its style prop, in a style function's result, in a sheet entry or a `css()` value given to `style`, and in a nested block; in the browser the variable is on the element only after the commit, and a server sends the class, with the first value as the fallback, and no attribute. The markup never has a `style` attribute: the variable is set from script, which a strict `style-src` allows (see [No inline styles](no-inline-styles.md#content-security-policy)). The tests are `packages/react/src/styled/liveValue.test.tsx` (React), `packages/vue/src/styled.liveValue.test.ts` (Vue) and, in Chromium, `packages/react/src/hooks/useStyleValue.browser.test.tsx`.

A value that is read where the engine cannot see the element keeps its rule on `:root` in step on each set, as it did before, and is as slow as it was: a `css()` class given to a plain element, `apply()` or `useStyle` on a plain element, a global style, or keyframes (`packages/react/src/hooks/useStyleValue.browser.test.tsx` checks the computed value of a plain element). A styled component that renders another component (`styled(Base)`) is given the ref as a tag is, and writes the value on the element that ref reaches when that element is a DOM element with a class of the styled component: `Base` must hand its `ref` (in React 19 a prop; in Vue the root element of the component) to the element that gets the `className`. If `Base` drops the ref, gives it to another element, or gives an instance (a class component), the value keeps its rule on `:root` in step, set after the commit in React, and is as slow as it was (`packages/react/src/styled/liveValue.test.tsx`, `packages/vue/src/styled.liveValue.test.ts`, and in Chromium `packages/react/src/hooks/useStyleValue.browser.test.tsx`). The class is checked when the ref is given, not again.

**A server render.** The reference carries the first value as its fallback, so the class that a server sends with the page shows it with no rule and no script: `{left:var(--ss-value-..., 25%);}` (`packages/react/src/hooks/useStyleValue.ssr.test.tsx`). The variable is named from `useId`, so the browser makes the same class, and hydration writes nothing again; the rule is declared once the component is mounted. In the server components build `useStyleValue` gives a value whose reference is its first value, and its setter changes only `get()`, with a warning in development: a server component does not run in the browser.

**Vue.** `useStyleValue(initial, unit?)` in `setup` gives the value in the shape of a ref: `{ left }` or `${left}` in a style, `left.value = 40` (or `left.value = '40%'` for a value made from a percentage) to change it with no render, `left.value` and `left.get()` to read it (`packages/vue/src/useStyleValue.test.ts`). It has no setter function: the ref is the setter.

### On React Native

`useStyleValue(initial)` returns the shared value of react-native-reanimated and its setter, through the animated entry. With no animated entry it does not throw: it gives a plain value that renders the component that called the hook once per set (a driver animates with no render), with `get()` and the same setter. `{ left }` puts the shared value in the style, and the library applies it to the view on the UI thread. The extras are the library's: `left.value`, a setter that takes an animation such as `withTiming(...)`, and arithmetic through `useDerivedValue`. The two platforms differ:

|                               | Web (React)                                                                                                        | React Native                                                                                                   |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| What `value` is               | An object whose reference is `var(--<prefix>-value-<id>, 10%)`; `{ left }` or a template string puts it in a style | The library's own shared value, put in `style` as it is; arithmetic is `useDerivedValue`                       |
| The unit                      | A percentage as the first value (`useStyleValue('10%')`), or the second argument: `useStyleValue(10, '%')`         | None: a number, or a percentage as the first argument (`useStyleValue('10%')`)                                 |
| The setter                    | A value or a function of the previous one; a percentage value also takes a number                                  | The library's `set`: a value, a function, or an animation such as `withTiming(...)`                            |
| What it needs                 | Nothing                                                                                                            | Nothing: with the animated entry the library's value, without it a plain value that renders the caller per set |
| Where it lives                | A rule of its own in the style sheet, declared while the component is mounted                                      | The shared value, applied on the UI thread; no rule, no class                                                  |
| The helpers (`multiply`, ...) | Take it as an operand                                                                                              | Throw for it                                                                                                   |
| Server render                 | The first value is the fallback of the reference                                                                   | None: there is no server render                                                                                |
| Where the style goes          | Any `style` of a styled component                                                                                  | The `style` prop only; a render that holds one renders the animated form of the component                      |

The page [React Native](react-native.md#a-value-that-changes-without-a-render) has the example and its limits.

Use a plain object in `style` for a value that changes now and then (a size from a prop, a measured width): it is the default, and costs a class per value. Use `useStyleValue` for one that changes on every frame. Measured on 0.8.0 by `packages/react/bench/values-setter.bench.ts` in jsdom (50 changes, then one macrotask; `pnpm bench react values-setter --rounds 3`, the median of three rounds): 1.23 ms through the setter, 6.66 ms through a render with a plain object in `style`.

## Limits

- A value that a styled component reads under a selector that reaches outside its element (`'& + &'`, `'& ~ span'`, `':has(&)'`) also keeps its rule on `:root` in step, because the variable of an element does not reach a sibling or an ancestor (`packages/react/src/hooks/useStyleValue.browser.test.tsx`). Selectors for the element, its pseudo-elements, its descendants and at-rules (`& span`, `&:hover`, `&::before`, `@media`) are written on the element only.
- A value (`useStyleValue`, `styleValue`) that is read by a plain element, by `apply()` or `useStyle`, in a global style or in keyframes keeps its rule on `:root` in step, which is the slower write (6.6 ms on a page of 12,000 elements, against 0.005 ms for a value that only styled components read). A reference that you write yourself outside the engine, in a `style` attribute or a style sheet of your own, is not seen by it: it reads the rule on `:root`, which follows each set while no element is attached to the value. If a styled component holds the same value, that reader shows the number from when an element attached.
- The result of `mapProps` is type-checked only where it is annotated with the props it gives (`(props: ErrorTextProps): TextProps => ...`). The style functions are typed with the props the component declares, not the mapped ones: a prop that `mapProps` adds and a style function reads is typed by the declared props only.
- A parameter that is not annotated is caught only when its destructuring names a prop that is optional in the component: the names are required and `any` in the shape the check reads, so one that names only required props compiles. Annotate the parameter in every case.
- What the template form does not read: an at-rule that is a statement (`@import`, `@charset`) is an error; `/*` inside an unquoted `url(...)` starts a comment (quote the URL); an interpolation is a statement of its own only when it stands alone on its line, so `${card} color: red;` reads `${card} color` as a property name; a value is text, so a number without a unit (`padding: 8`) is written as `8`, where the object `{ padding: 8 }` writes `8px`; a nested selector without `&` (`a:hover { }`) is a descendant of the element.
- The template form is not offered by `styled` on React Native in this release; `css` and `keyframes` take it there.
- The parser of the template form is loaded by code that never writes a template: about 1.6 kB gzipped of the core (see [Template strings](#template-strings) for how it was measured). It is not split into a module of its own that loads on first use.
- A styled component is a selector only by its `target` or, without a function style, by its class. A component that wraps it has its own class, so `${Button}` does not match the elements of `styled(Button)(...)`, except where the wrapper's styles start with a function that reads props (see [Wrapping a styled component](#wrapping-a-styled-component)); a `target` is kept by every wrapper.
- A wrapper writes the base of the wrapped component again under its own label, or none: one more rule of the same declarations for each such wrapper, unless the wrapped component has no label either, when they share the base.
- A class merged through `className` is one class for each distinct joined label: the same styles given to two roots (`Typography-Link`, `Button-Link`) are two rules of the same declarations, one for each pair that meets. A class named by a chain of `styled` components carries the label of the last one only; a class that came in through `className` adds its labels after it.
- A label that is a whole run of the `-`-separated parts of the labels before it is not written again: a component labelled `root` that wraps one labelled `button-root` adds nothing. Labels are not checked for this when they are given.
- The types of a React styled component do not type an inline handler where `as` may be one of several tags (`as={tag}` of type `'a' | 'div'`), or names a component whose props are `any`: its parameter is an implicit `any`. A function written to stand in for a styled component over a component with a required prop, with the same static members, is not assignable to `typeof` that component. The types also do not see `shouldForwardProp`: for a component that is given `as` as a prop, the props of what `as` names are accepted although the component may not render it. On React Native and `umber-style/react-hybrid`, only a component in `as` adds props (see [React Native](react-native.md#as)). Vue keeps the props of what the component was made from.
- `as` always replaces a string tag, also when a `shouldForwardProp` given for it returns `true` for `as`: there the one-line rule would forward `as` as an attribute and keep the tag.
- `as` of a component that is not made by `styled` is that component's prop, unless the filter keeps it off: the styled component does not check it, and a component that ignores it renders what it always renders. A filter is asked about `as` once, when the styled component is made. React Native keeps its own rule: there `styled` takes components only, and `as` replaces the component (see [React Native](react-native.md)). In Vue, `shouldForwardProp` is used for a string tag only, so `as` always reaches such a component. With `hasLayers: false`, an element that is given something in `style` or an engine class in `className` has one merged class and not the component's class: use a `target`.
- Only a width block with one condition is ordered: a lower or an upper bound, in `px`, `em` or `rem` (`em` and `rem` as 16 pixels, whatever the root font size). A query with two conditions, a range (`600px <= width < 840px`), `height`, `orientation`, a `calc()` or `var()` length, any other unit, or a media type other than `screen` or `all` is not ordered: it keeps its place, and so wins or loses by where you wrote it.
- With the strict style types, a key built at run time (a media query made from a breakpoint, for example) written directly in a web style object is a type error: write it with `at(key, style)`. The default types take it directly. See [Typed styles](typed-styles.md).
- A state key and a selector key for the same state in one style are two keys: both rules are written, for the same selector, and the later one wins in the cascade. Write one of them.
- On the web `focused` is keyboard focus (`:focus-visible`) and on React Native any focus: one name, two meanings. `hovered` does nothing on a phone build of React Native, which reports no hover.
- The default filter knows the attributes of HTML and SVG under their React names. A lowercase or hyphenated spelling (`tabindex`, `stroke-width`) and an attribute that is not in the specifications (a vendor attribute, a new one) do not reach the element unless `shouldForwardProp` lets them, and a prop of your own that has the name of an attribute (`color`, `size`, `label`, `width`) does reach it.
- The shorthands are typed for the tags of React's JSX types (React) and Vue's (Vue). At run time any name that starts with a lowercase letter is made into a tag, except `then`.
- A function style that reads props runs on every render of its component, unless the component has turned the input memo on (see [The input memo](#the-input-memo)). Keep it cheap. One that reads only `theme` runs once for each theme object.
- The argument of a style function is frozen in development only. In production a function that changes it is not stopped, and the functions after it on the same element see the change. A frozen object throws on a write in strict mode code (every module) only: a function in sloppy mode code changes nothing and gets no error. The render that first works out the base of a component for a theme gives the functions of the base one argument and those of the props part another.
- Style functions must be pure: the base keeps the first result of a function that read no prop, for a theme. A function that reads a prop only inside something it returns (a callback) is not seen reading it.
- The input memo caches nothing for a function that reads all its props (a rest spread, `Object.keys`, `for...in`), and its tracking then costs a little: it is off by default. With it on, a function that reads something besides its props and the theme (a module variable, a clock, a store, a prop that is changed in place) keeps its old class in production, where nothing checks it; only the development checks (which also stop the memo from answering) warn about it. It keeps 8 inputs for each component, and holds the primitive values of the props it read; an input of more variants than that is called again, and after 16 calls in a row that nothing kept answered, the memo of the component stops. On React Native it keeps what the functions returned, and the conversion to native styles runs on each render as before.
- A `label` is not checked: a space or a character that a class name cannot hold is written into the class name as it is.
- Only the tags of React's JSX types are own members of `styled` (in Vue too, which shares the list). `Object.assign` does not copy another name that a shorthand would make on access, such as a custom element: write `styled('my-element')` for it.
- A value that a function style returns that is not a style is checked in development only, where `process.env.NODE_ENV` is `development`. A key whose value is `undefined`, `null` or `false` cannot be used to remove an earlier declaration: give the property another value, such as `initial` or `auto`.
- `useStyleValue` is on React Native too, with the same names and a different thing behind them (see the table above). `umber-style/react-hybrid` has the common form only: a number or a percentage, `{ left }`, `get()` and the setter, with no unit, no helper, no `.value` and no animation; on React Native it works with no animated entry too, as a plain value that costs one render of the calling component per set.
- The value of `useStyleValue` is placed in a style as a property value (`{ left }`), through a template string or through a helper. The helpers take it as an operand; their factor is still a number (`multiply(left, 2)`), so a unit is given to the value, not to `multiply`. In the steps of `keyframes` a value given as it is is a `TypeError` (a step is flat, and the value is not text there): write the reference, `${left}`.
- Each component that calls `useStyleValue` has a variable of its own, so each has a class of its own for the style that reads it. The variable is named from `useId`: two React roots of one page with the same `identifierPrefix` could give two components the same name.
- The cache of a value is the one above the component when it first rendered: a `CacheProvider` that changes its `value` later does not move it.
- The rule of a value is declared in an effect (an insertion effect in React, `onMounted` in Vue): until then, and on a page with no script, the fallback (the first number) is in effect. `extractPageStyles` does not send the rule: there is none on a server.
- The benchmark runs in jsdom, which computes no layout and paints nothing: what a browser does after the change is in neither case. The frame times of a real slider (the Definition of Done of the issue) were not measured here.
