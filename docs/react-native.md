# React Native

After this page you can use the React Native binding: styled native components, sheets, the real theme values, and the parts of the API that work differently because there are no classes.

`@umber-style/react-native` needs `react` `^19.0.0` and `react-native` `>=0.76.0`; its animated entry needs react-native-reanimated 4.7, 4.8 or 4.9, which need React Native 0.86 to 0.88 (4.7) and 0.87 to 0.89 (4.8 and 4.9) (see [Animations](#animations)). It has the same names as the React binding, over the real theme values. React Native has no CSS, so there are no variables, no classes, no cascade layers and no style element: a style is an object of the platform's own keys, and a theme value in a style function is the value itself.

## An example

```tsx
import { Pressable, Text, View } from 'react-native'
import { createStyle, multiply } from '@umber-style/react-native'

const theme = {
  palette: { primary: '#1b5fd1', onPrimary: '#ffffff' },
  space: [0, 4, 8, 16],
}

const { styled, ThemeProvider, StyleSheet, useStyle } = createStyle(theme)

const Button = styled(Pressable)(({ theme }) => ({
  backgroundColor: theme.palette.primary,
  padding: multiply(theme.space[2], 2),
  borderRadius: 8,
}))
const Label = styled(Text)(({ theme }) => ({ color: theme.palette.onPrimary }))

const sheet = StyleSheet.create((theme) => ({
  row: { flexDirection: 'row', gap: theme.space[2] },
}))

function Row() {
  const styles = useStyle(sheet)
  return (
    <View style={styles.row}>
      <Button>
        <Label>Save</Label>
      </Button>
    </View>
  )
}

const App = () => (
  <ThemeProvider theme={theme}>
    <Row />
  </ThemeProvider>
)
```

The components receive these `style` props:

| Component   | `style`                                                          |
| ----------- | ---------------------------------------------------------------- |
| `View`      | `{ flexDirection: 'row', gap: 8 }`                               |
| `Pressable` | `[{ backgroundColor: '#1b5fd1', padding: 16, borderRadius: 8 }]` |
| `Text`      | `[{ color: '#ffffff' }]`                                         |

`styled` gives the component an array (its styles, then the `style` you pass); `useStyle` gives the object itself.

## What is different

| Area                             | React Native                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `styled(tag)`                    | Needs a component. A string such as `'div'` throws a `TypeError`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `styled` options                 | `shouldForwardProp` is used (`@umber-style/is-prop-valid/react-native` is a filter of the props of the built-in components, opt-in: see [Prop filters](prop-filters.md#react-native)), and `name` names the component in the development warnings. `slot` is accepted and ignored: there are no class names                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Forwarded props                  | Every prop but `theme` and `style`, and `as` where it replaces the component (see [`as`](#as)). `style` is rebuilt: the styles, then yours. Where the styles or the `style` prop name a `state()` key, `pressed`, `hovered` and `focused` are read and not forwarded, unless `shouldForwardProp` returns true for them: see [Interaction states](#interaction-states)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Style functions                  | Receive the real theme, with its lengths as numbers: `theme.space[2]` is `8`, also when the theme says `'8px'`. They run on each render                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Object styles                    | Registered once with the platform `StyleSheet`, when the component is made; one with media query keys, once for each set of matching queries                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `StyleSheet`                     | The platform's `StyleSheet`, with a `create` that resolves a function of the theme and registers the styles                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `StyleSheet.create(object)`      | The registered styles themselves, usable at once, with no hook and no theme. Registered with the platform once, when the first key is read. A `when()`, `whenScheme()`, `state()` or `@media` key is not in the registered style: it applies where the entry is given to the `style` of a styled component (see [The `style` prop](#the-style-prop)). For a `useStyle` value that follows the providers and the window, use a function                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `useStyleValue(initial)`         | `[value, setValue]`: the library's shared value for a number or a percentage, and its setter, which renders nothing. With no animated entry it is a plain value that renders the calling component once per set. See [A value that changes without a render](#a-value-that-changes-without-a-render)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `useStyle(sheet)`                | Returns style objects. Sheets made from a function are registered once for each theme object and each set of matching media queries; an object sheet is returned as it is                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Styles before the first function | Each plain object of `styled` is registered once with the platform when the component is made, and the functions run on each render: the split that the web makes into a base class already holds here, so there is nothing to change                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `apply(...entries)`              | Returns `{ style: [...] }`: the entries that are not falsy                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `css(...styles)`                 | Returns one native style: each style turned into a native style as a sheet entry is (lengths in `px` and `rem` are numbers, web-only keys dropped), merged in order. As a tag, the template is read as CSS text and turned the same way: `padding-top: 8px` is `{ paddingTop: 8 }`; a shorthand with several values stays a string and is warned about. `styled` does not take a template here yet                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `ThemeProvider`                  | Takes `theme` (an object, or a function of the theme above), `colorScheme` and `children`; or `themes` and `defaultTheme` (the outermost provider may leave it out: `'system'` when `system` is given, else the first name; required on a provider with a `switchKey`; a nested provider with neither takes the default of the provider above; `theme` as a name, `switchKey`, `colorSchemes` and `system` too), for several named themes: with no attribute there, the provider shows its `theme` name if given, else the name chosen with `useSwitchTheme` (the outermost provider is the switch of the page, a nested one with a `switchKey` has its own, kept in memory, nothing stored), else `defaultTheme` (a named one is also what `useSwitchTheme` reports while nothing is chosen; for `'system'`, the name that the platform's colour scheme picks, only while nothing else is chosen, rendering again as soon as the scheme changes; `useSwitchTheme` then reports `'system'`, `setTheme('system')` returns to it, where the provider follows the device (`system`, or `defaultTheme="system"`), and `useSelectTheme` gives `[current, setTheme, themes]` for a [picker](root-theme.md#a-theme-picker)); a nested provider with no `switchKey` shows the name of the provider above (see [The root theme and switching](root-theme.md#several-themes-themes)). `className` and `isRoot` are accepted and ignored. It renders no element, outermost or nested: the theme reaches styles as real values through context, and a theme change renders the subtree again |
| `ThemeScope`                     | Renders its children. A modal stays inside the React tree, so its content already reads the theme of the provider above it                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `useThemeClass()`                | Always `undefined`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `ThemeContext`                   | The React context of the real theme, as on the web; `undefined` with no provider above                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `themeClass(...)`                | Always `''`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `when`, `whenScheme`             | Matched at render against the nearest provider: see [Theme conditions](theme-conditions.md)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `state`                          | Matched at render against what the component is doing: see [Interaction states](#interaction-states)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `withTheme`, `withStyle`         | As on the web: `useTheme()` and `useStyle(sheet)` as props, for a class component; `withStyle` follows the window and the color scheme as `useStyle` does. See [Class components](#class-components-withtheme-and-withstyle)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `useTheme()`                     | The real theme values, merged over the providers above, with the lengths as numbers. With no provider, the base theme, or an empty object when there is none: a style function then gets an empty theme                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `createStyle` options            | Accepted so that one call runs on both platforms. `remBase` and `lengthKeys` (deprecated, removed in 1.0; development warning) are used (see [Values with CSS units](#values-with-css-units)), `animated` (see [Animations](#animations)) and `hasInputMemo` (off by default; with it on, a styled component does not call its function styles again for the same props and theme, see [The input memo](writing-styles.md#the-input-memo)); the others are not, and in development one warning names each of them that was given                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `configure`                      | `serverTheme` (its older name `theme`), `remBase`, `lengthKeys` (deprecated, removed in 1.0; `configure` warns when it is given, in development, once) and `animated` are used. Once for the program, as on the web, and shared with every other binding in it: a second call with the same options does nothing, with other options it throws after first use (in development it replaces them, with a warning). `resetForTests()` of `@umber-style/react-native/testing` clears it for a test                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Engine                           | There is none: no `getEngine`, `engine` or `cache`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |

The base theme is the one you give with `configure({ serverTheme })` (the theme of anything with no provider above it; the name is the web binding's, so one setup module runs on both, and `theme` still works, as a pure alias) or `createStyle(theme)`. A module may define `styled(Component)(...)`, `StyleSheet.create` and `css` before `configure` runs: a definition binds nothing, and a string tag still throws at once; a provider never sets it, so a tree with no provider above has that theme, or an empty object, also after a provider unmounted. A merge keeps the helper functions of a raw key (`breakpoints.up`), as on the web. The names of the web that have no meaning here (`ThemeScope`, `useThemeClass`) exist so that one source with a nested provider and portal or modal content compiles for both: see [Themes](themes.md).

The default style types `theme` with the `Theme` of this binding, which extends the core's: declare a theme that every binding shares with `declare module '@umber-style/core' { interface Theme extends AppTheme {} }`, or one for React Native alone with `declare module '@umber-style/react-native'`. A member declared in the core's `Theme` cannot have another type on one binding. See [Typed styles](typed-styles.md#react-native) and [Themes](themes.md).

## `as`

The `as` prop renders another component in place of the one the styled component was made from, with the same styles. The rule is the web's (see [`as`](writing-styles.md#as)), with the built-in components of the platform standing for the string tags:

```ts
rendered = (isReplaced && props.as) || base
isReplaced = isBuiltIn(base) || (shouldForwardProp !== undefined && !shouldForwardProp('as'))
```

`base` is what the component was made from, at the end of the chain for a styled component made from a styled one. `isBuiltIn` is true for the built-in components of React Native, the set that `@umber-style/is-prop-valid/react-native` covers: `View`, `Text`, `Image`, `ImageBackground`, `TextInput`, `ScrollView`, `FlatList`, `SectionList`, `VirtualizedList`, `Pressable`, `Button`, `Switch`, `Modal`, `ActivityIndicator`, `KeyboardAvoidingView`, `RefreshControl`, `StatusBar`, `TouchableOpacity`, `TouchableHighlight` and `TouchableWithoutFeedback`. `SafeAreaView` is left out: React Native deprecates it, and reading it prints a warning, so a component made from it counts as one of the app (`as` is forwarded to it unless its filter rejects `as`).

| Made from                                             | `as`                                                                                                                        |
| ----------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| A built-in component: `styled(View)`                  | Replaces it, whatever the filter. It is not forwarded                                                                       |
| Any other component: `styled(Card)`                   | Is forwarded to it as a prop, so a component that takes `as` decides what to render                                         |
| Any other component, with a `shouldForwardProp`       | The filter decides: false for `as` and `as` replaces the component, true and it is forwarded                                |
| A tag name in `as`, where `as` replaces the component | A `TypeError`, in every build: `Box: "as" needs a component on React Native, not the tag "section".` It names the component |
| A tag name in `as`, where `as` is forwarded           | Forwarded as it is: the component that takes it reads it                                                                    |

A `Pressable` given as `as` makes the styled component follow the press, so `pressed` parts of its styles apply.

A styled component made from a styled component is one component, as on the web: the inner styles first, then the outer ones, over the base at the end of the chain. The outer `shouldForwardProp` replaces the inner one (the inner one stays when the outer gives none), and the `mapProps` of the two are composed, the outer first. So `as` on a wrapper keeps the styles of the component it wraps, the styles of the inner component are given the props the outer one received (before any filter), and the tree has one element where it used to have two. A styled `Pressable` wrapped by another keeps its press: the `pressed` parts of the wrapper follow it as those of the inner component do. The default style's `styled`, which makes its component when it first renders, flattens in the same way.

The types of a styled component accept, with a component in `as`, the props of that component with those of its own type argument, and type a handler and `ref` by it, on React Native and through `umber-style/react-hybrid`. From `packages/react-native/src/styled/asProps.types.test.tsx`:

```tsx
const Box = styled(View)({ margin: 1 })

const box = <Box as={Route} to="/box" />
```

The props of the component it was made from stay accepted with `as`, also next to props of the new one, and an inline handler that only the original declares is typed by the original; a prop that both declare has the type of the component in `as`, and a prop that the original requires stays required. A literal that a generic call gives to a prop that only the component in `as` declares is widened to `string` and refused: give the call its type argument. A tag name in `as` type-checks, also where it throws the `TypeError` above. In the types, a component whose props are `any` adds no props, a component that declares a narrower `as` of its own keeps the form without them, and `shouldForwardProp` is not seen: the props of the component in `as` are accepted also where `as` is forwarded. On the web, `umber-style/react-hybrid` forwards `as` of `View`, `Text` or `Pressable` to it as a prop, as of any component: a `shouldForwardProp` that is false for `as` makes it replace the component there too.

## Direction

`<Direction dir="rtl">` renders its children in a `View` whose style is `{ direction: 'rtl' }` (or `'ltr'`): the platform lays that subtree out in that direction at once, with no `I18nManager` and no reload. `dir` is `'ltr'` or `'rtl'`. A `Direction` inside another sets its own subtree. It also gives the direction to the styled components and `useStyle` below it: they read it when a plugin of `configure` has `native` (`rtl()` of `@umber-style/rtl` does) or when their styles hold a `dir()` or `keep()` value of `@umber-style/rtl`, and a component whose styles hold none reads no context. The context that carries it is the binding's own and is not exported (`packages/react-native/src/styled/Direction.test.tsx`). Without the plugin the layout follows the direction and `dir()` takes the side of it; with it, transforms, shadow offsets and `textAlign` flip as well: see [Right to left](right-to-left.md#react-native), with the example and the table of what `Direction` does with and without the plugin.

## Text inheritance

On the web a text takes its colour and font from the element around it. On React Native a `Text` takes them only from a `Text` around it, never from a `View`. So that one source gives one result, a styled `Text` takes them from the styled components around it: a styled component that names a text key (`color`, `fontFamily`, `fontSize`, `fontStyle`, `fontWeight`, `fontVariant`, `letterSpacing`, `lineHeight`, `textAlign`, `textTransform`), or has a function style, gives them to what it holds, and a styled `Text` shows them first, so its own styles and its `style` prop win. A nearer component overrides one key and keeps the others. It needs nothing from you: there is no component to write and no name to import.

```tsx
const Card = styled(View)({ color: '#1b5fd1', fontSize: 18, padding: 8 })
const Words = styled(Text)({ fontWeight: 'bold' })

// The Text shows the blue, the 18 and the bold.
const App = () => (
  <Card>
    <Words>Hello</Words>
  </Card>
)
```

`color: 'inherit'` under a text key means the same on both platforms: on the web it is the CSS value, and here it is dropped, so that what the scope gives shows. A `TextInput` does not read the scope, as a form control on the web does not take the font of its parent. A component that names no text key and has no function style renders what it did.

Only a styled component made over React Native's own `Text` reads the scope. A design system usually wraps `Text` in a component of its own, and `styled` cannot see inside it. Say that the component renders a `Text` with the static property `readsTextScope: true`, and a styled component made over it reads the scope as a styled `Text` does and gives it to what it holds, in the same order (the scope first, then its own styles, then `style`). It is decided once, when the styled component is made, and it holds through a styled component made from another. There is no new name to import, and the web ignores the property.

```tsx
const PhoneText = Object.assign((props: TextProps) => <Text {...props} />, {
  readsTextScope: true,
})
const Title = styled(PhoneText)({ fontWeight: 'bold' })

// Title shows the blue and the 18 of the Card above it, and the bold.
const App = () => (
  <Card>
    <Title>Hello</Title>
  </Card>
)
```

What it changes from before: a styled `Text` inside a styled container shows the container's colour and font, where it showed the platform's; a component with a function style renders one element more (the provider of the scope); and `'inherit'` is no longer passed to the platform.

## Style objects

A style is a `NativeStyleObject`. When the binding turns a style into a native style it:

- drops the keys that only the web has, each whole: `label`, selectors (a key with `&` or one that starts with `:`), at-rules other than `@media`, and custom properties;
- keeps objects and arrays under any other key (`shadowOffset`, `transform`);
- merges the `native` part of a shared style over the rest and drops the `web` part;
- merges the parts of `when()` and `whenScheme()` keys that match, the blocks of `@media` keys that match the window (see [Media queries](#media-queries)), and the parts of `state()` keys whose state holds (see [Interaction states](#interaction-states));
- turns a length or a number written as text into a number (`padding: '8px'` is `8`): see [Values with CSS units](#values-with-css-units).

In development it warns about what it drops by mistake and about values it cannot convert: see [Development warnings](#development-warnings) and [Typed styles](typed-styles.md).

### Precedence

React Native follows the web: the later key wins, and a shorthand covers its longhands. React Native itself lets `marginLeft` beat a `margin` whatever the order they are written in; the binding does not leave that to the platform. A key that is covered by a key written after it is not passed on, so `{ marginLeft: 8 }` followed by `{ margin: 0 }` gives a left margin of `0`, and `{ margin: 0 }` followed by `{ marginLeft: 8 }` gives `8`, on both platforms.

The shorthands are `margin`, `padding`, `inset`, `borderWidth`, `borderColor`, `borderRadius` and `gap`, with their axes and logical forms: `marginHorizontal` covers `marginLeft`, `marginRight`, `marginStart` and `marginEnd`; `margin` covers the axes and every side; `borderRadius` covers the corners, physical and logical; `gap` covers `rowGap` and `columnGap`. `flex` is not one: React Native's `flex` is not the CSS one.

It holds wherever styles meet: the keys of one object, the parts of one style (`native`, `when()`, `state()` and `@media` blocks, which are written after the plain keys), the styles of a component (base, function styles, then the `style` prop last), and `css()`. Among the styles of a component, a block that applies also wins over a plain value written after it ([The order](#the-order)). In the list that `styled` passes, an earlier entry that holds a covered key is copied without it; when nothing conflicts nothing is copied. `apply()` does the same for its entries. `useStyle` gives the entries as they are, so a plain `View` given `[styles.a, styles.b]` is left to the platform: put the entries in `style` of a styled component, or in `apply()` or `css()`.

`marginLeft` against `marginStart` (and the other physical and logical pairs) is left to the platform: which of them wins needs the direction. See [Style sheets](style-sheets.md#precedence).

## Values with CSS units

A theme written for the web holds its lengths as text (`'8px'`, `'1rem'`, `'0'`), and so do styles. React Native takes numbers, so the binding converts them: in the theme, once, and in a style, when it is resolved.

```tsx
import { View } from 'react-native'
import { createStyle } from '@umber-style/react-native'

const theme = {
  palette: { primary: '#1b5fd1' },
  space: ['0px', '4px', '8px'],
  radii: { sm: '2px', round: '50%' },
  borderWidths: { thin: '1px' as const },
  sizes: { full: '100%', fit: 'auto' },
  fontSizes: { body: '1rem' as const },
}

const { styled, useTheme } = createStyle(theme)

const Box = styled(View)(({ theme }) => ({
  padding: theme.space[2],
  borderRadius: theme.radii.sm,
  borderWidth: theme.borderWidths.thin,
  width: theme.sizes.full,
  height: theme.sizes.fit,
  fontSize: theme.fontSizes.body,
  backgroundColor: theme.palette.primary,
}))
```

`Box` passes `[{ padding: 8, borderRadius: 2, borderWidth: 1, width: '100%', height: 'auto', fontSize: 16, backgroundColor: '#1b5fd1' }]`, and `useTheme().space` is `[0, 4, 8]`.

### The rule

What a string becomes depends on the key it is under. The keys come from the platform's own style types: a key whose value type takes any number, apart from the colours (a colour takes a number too), is converted. Of those, the unitless ones are numbers; the rest are lengths.

| Value                                    | Under a length key                    | Under a number key       | Under any other key      |
| ---------------------------------------- | ------------------------------------- | ------------------------ | ------------------------ |
| `'8px'`, `'-8px'`, `'1.5px'`, `'8PX'`    | `8`, `-8`, `1.5`, `8`                 | as it is, with a warning | as it is, with a warning |
| `'8'`, `'0'`, `'-8'`, `'1.5'`            | `8`, `0`, `-8`, `1.5`                 | `8`, `0`, `-8`, `1.5`    | as it is                 |
| `'1rem'`, `'0.5rem'`                     | `16`, `8` (times `remBase`)           | as it is, with a warning | as it is, with a warning |
| `'50%'`, `'auto'`                        | as it is                              | as it is                 | as it is                 |
| `'1em'`                                  | [points](#em), once the size is known | as it is, with a warning | as it is, with a warning |
| `'100vh'`, `'calc(...)'`, `currentColor` | as it is, with a warning              | as it is, with a warning | as it is, with a warning |
| a colour, any other text                 | as it is                              | as it is                 | as it is                 |

White space around the value is cut first, as the arithmetic helpers do. A value that is not a string costs one type check. `fontWeight: '700'`, `fontFamily`, `fontVariant`, `transform`, `boxShadow` and the colours are never converted: their text is meaningful. A number `fontWeight` is: one that is not a multiple of 100 between 100 and 900 is rounded to the nearest hundred and held in that range (`450` becomes `500`, `1000` becomes `900`, `50` becomes `100`), and stays a number; `700` is unchanged.

- **Length keys:** `width`, `height`, `minWidth`, `maxWidth`, `minHeight`, `maxHeight`, `top`, `right`, `bottom`, `left`, `start`, `end`, `inset` and its `Block` and `Inline` forms, `margin` and `padding` with every side and axis (`marginTop`, `paddingHorizontal`, `marginBlockStart`, ...), `gap`, `rowGap`, `columnGap`, `flexBasis`, `borderWidth` and every side of it, `borderRadius` and every corner of it, `outlineOffset`, `outlineWidth`, `shadowRadius`, `textShadowRadius`, `elevation`, `fontSize`, `letterSpacing` and `lineHeight`. Also `borderBlockWidth` and `borderInlineWidth`, each also with `Start` and `End`: the animation library 4.9 animates them ([Animations](#what-is-translated)), and the platform's style types do not have them yet.
- **Number keys:** `opacity`, `shadowOpacity`, `zIndex`, `flex`, `flexGrow`, `flexShrink` and `aspectRatio`.

The lists are `LENGTH_KEYS` and `NUMBER_KEYS` in `packages/react-native/src/native/units.ts` (the six logical border widths are a list of their own there); a type test checks the first two against the platform's view, text and image style types, so a key the platform adds or changes fails `pnpm typecheck`.

### In the theme

The theme is converted where the provider merges it, once for each theme object, and remembered for that object: `useTheme()`, a style function and a sheet made from a function all get numbers, and a render that keeps the same theme object converts nothing. The base theme with no provider is converted once too.

A theme has any shape, so a value says its unit where it is written: every string that is a whole `'<number>px'` or `'<number>rem'` becomes a number, at any depth and under any key (`letterSpacings: { tight: px(-0.5) }`, `icon: { size: '16px' }`), `rem` times the `remBase`. Under the length keys of the theme, `space`, `sizes`, `radii`, `fontSizes` and `borderWidths`, or the `lengthKeys` option when it is given (deprecated, removed in 1.0; a list replaces the default), a string with no unit is a number too. A percentage, `auto`, a function, a unitless string elsewhere and the other members of an array (`space.small`) are kept: the palette, `lineHeights` (a unitless line height is a factor on the web). `breakpoints` keep their helper functions, and a breakpoint written `'640px'` is `640`, which a media query reads as pixels (a test reads `(min-width: 640)` from it).

`px()`, `rem()` and `ms()` write these values: on React Native `px(4)` is `4`, `rem(1.5)` is `1.5` times the `remBase`, and `ms(200)` is `200`, the milliseconds that the animated entry reads. `s(0.2)` is the same duration, `200`; `deg(45)` is `'45deg'` and `turn(0.25)` is `'90deg'`, the text that a rotation in `transform` takes (`transform: [{ rotate: deg(45) }]`). Several values are an array in order: `px(0, 4, 8)` is `[0, 4, 8]`. On the web the same calls give `'4px'`, `'1.5rem'` and `'200ms'`, so one theme runs on both platforms. A theme module that calls `rem()` before `configure` sets another `remBase` has written lengths in the old base: in development one warning says so (`rem() ran with 16 before configure set remBase 20; configure before your theme loads`), and the fix is to configure before the theme loads.

A function given to the `theme` prop of a provider receives the theme above as it was given, not converted, so that one source does the same on both platforms; what it returns is converted with the rest.

### The base of `rem`

`'1rem'` is `16` unless `remBase` is set, on `createStyle(theme, { remBase: 10 })` or `configure({ theme, remBase: 10 })`. It applies to the theme and to styles.

### `em`

`em(-0.05)`, or `'-0.05em'` written by hand, is a length relative to a font size, as on the web. A theme keeps it as text, and a styled component turns it into points as the last step of its render, over all of its styles (its own, the ones of its function styles and the entries of its `style` prop), when it knows the size:

1. An `em` in `fontSize` is relative to the inherited text size: `fontSize: em(1.5)` under `16` is `24`.
2. Any other `em` is relative to the element's own final `fontSize`, whichever style gives it and in whatever order the keys are written: `{ letterSpacing: em(-0.05), fontSize: 20 }` has a `letterSpacing` of `-1`.
3. With no `fontSize` of its own, it is relative to the inherited text size, the one of [Text inheritance](#text-inheritance). Every styled component reads it when its styles hold an `em`, not only a `Text`.
4. With none above either, `remBase` stands for the size (16 unless it is set), and in development one warning for each component and value says so: `Title: "letterSpacing: -0.05em" has no fontSize on its element or above it, so it is read against the base size 16 (remBase). Give the text a fontSize.`

What is passed down is the number, so a child inherits a length, as on the web: a `fontSize` of `em(1.5)` inside one of `em(1.5)` under `16` is `36`, and an inherited `letterSpacing` stays what it was on the parent. A negative `em` is worked out on its absolute value and the sign put back after. It is read wherever a length is taken: the [length keys](#the-rule) (`lineHeight` and `letterSpacing` among them), `width` and `height` of `shadowOffset` and `textShadowOffset`, and the items of a `transform` list (`translateX: em(1)`).

A style sheet does not take an `em`: the entries of `StyleSheet.create`, `css()` and `useStyle` (through `umber-style/react-hybrid` too) are made before any element exists. The value is left out, and in development a warning names the entry and the property. Write it in a styled component, or write a number. A step of an animation has no element either: an `em` in it is relative to the step's own `fontSize`, else `remBase`, with the warning.

With the same `font-size`, the web computes the pixels that React Native gets as points (`packages/react/src/styled/em.browser.test.tsx` and `packages/react-native/src/styled/em.test.tsx` assert the same numbers for one style).

### The arithmetic helpers

`rem(n)` is `n` times the `remBase` of `configure` (16 when it is not set), as a number: `rem(14)` is `224`, and `280` with `remBase: 20`. The web binding has a `rem` of the same name that gives the text `'14rem'`, so `width: rem(14)` in a shared style means the same length on both platforms; it throws for a value that is not a finite number. `add`, `subtract`, `multiply`, `divide` and `negate` read a string the way a style value is read: a number with `px`, `rem` or no unit, or a percentage. A `rem` operand is its number times the `remBase` of `configure` (16 when it is not set), the base `useMediaQuery` reads, so `multiply('1.25rem', 2)` is `40` and `add('1rem', '4px')` is `20`. A token under a length key is a number already; `rem` text reaches a helper from a token outside the length keys, the raw theme or a literal. A percentage cannot be mixed with `rem` or any other number, as before: that throws.

### Types

What reads the theme (`useTheme()`, the `theme` of a style function, a sheet made from a function, `ThemeContext`) is typed `NativeTheme<T>`: under the default length keys, every step of a scale typed as a length literal (`` `${number}px` ``, `` `${number}rem` ``, `` `${number}` ``) or as a plain `string` is `number`, a literal that is no length (`'auto'`) and a step that is an object stay, and everything else is `T` itself. A key that takes only a number (`borderWidth`, `fontSize`) takes such a token, or a number, and in a styled component an [`em`](#em). `NativeTheme<T>` is the `SharedTheme<T>` of `@umber-style/core` under the name of this binding, which is also the theme of a style function in `umber-style/react-hybrid`. What takes a theme (`ThemeProvider`, `when`) takes `T`.

The styles of a styled component and its `style` prop are typed `NativeElementStyle`: `NativeStyleObject` with an [`em`](#em) (`em()`, or `'1.5em'`) also taken where it is a length, so `letterSpacing: theme.letterSpacings.tight` needs no cast, and `opacity`, `flex` or `zIndex` with an `em` is an error. `StyleSheet.create`, `css()` and `apply()` take `NativeStyleObject`.

## Media queries

A key that starts with `@media` is evaluated by the binding against the window and the system settings, the way the style props of `@soroush.tech/styled-system` and a hand-written responsive style write it. The block of a query that matches is merged into the style; the block of one that does not is left out.

```tsx
import { Text, View } from 'react-native'
import { createStyle, useMediaQuery } from '@umber-style/react-native'

const theme = { space: [0, 4, 8, 16] }
const { styled } = createStyle(theme)
const tablet = `@media (width >= ${600}px)`

const Row = styled(View)(({ theme }) => ({
  flexDirection: 'column',
  gap: theme.space[1],
  [tablet]: { flexDirection: 'row', gap: theme.space[3] },
}))

function Toolbar() {
  const isWide = useMediaQuery('(min-width: 600px)')
  return <Row>{isWide ? <Text>Save and close</Text> : <Text>Save</Text>}</Row>
}
```

In a window 400 wide, `Row` passes `[{ flexDirection: 'column', gap: 4 }]` and the text is `Save`; at 700 it passes `[{ flexDirection: 'row', gap: 16 }]` and the text is `Save and close`.

The native style type has no literal at-rule key, so the key is computed (a template literal, as a key from a breakpoint is), as the key of `when()` is.

### What is evaluated

| Part of a query                                   | Evaluated                                                                                                                                                        |
| ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `min-width`, `max-width`, `width`                 | Against the width of the window. `width` is an exact match                                                                                                       |
| `min-height`, `max-height`, `height`              | Against the height of the window                                                                                                                                 |
| The range form                                    | `width >= 600px`, `width > 600px`, `<=`, `<`, `=`, the length on either side (`600px <= width`), and both ends (`400px <= width < 800px`); the same for `height` |
| `orientation: portrait \| landscape`              | Portrait when the height is at least the width, as on the web                                                                                                    |
| `prefers-color-scheme: light \| dark`             | Against the system color scheme (`Appearance`); no scheme reported counts as light                                                                               |
| `prefers-reduced-motion: reduce \| no-preference` | Against the system setting (`AccessibilityInfo`); see the first render below                                                                                     |
| `and`, a comma list                               | `and` joins features; a comma list matches when one of its queries does                                                                                          |
| `not`, `only`, `screen`, `all`                    | `not` in front negates its query; `only`, `screen` and `all` are accepted and change nothing                                                                     |
| Lengths                                           | `px` or no unit (one pixel is one density-independent pixel); `rem` and `em` are `remBase` times their number                                                    |

Anything else never matches and is warned about in development, with a message that names it: another feature (`hover`, `pointer`, `resolution`), another media type (`print`), another unit (`vw`, `%`), a feature with no value (`(hover)`), and text that is not a query (`or`, nested parentheses). `@container` and `@supports` keys are dropped as other at-rules are.

A query is read once for each text and remembered, wherever it is written.

### The order

The styles of a component are ordered as the web orders the class it writes for them, whether they are keys of one object, several styles (`styled(Box)(a, b)`), function styles or components over each other (`styled(styled(Box)(a))(b)`). Where two declarations of one key both apply:

1. the one under more `state()` and `&[data-name]` keys wins;
2. else the one under a theme condition (`when()`, or `whenScheme()` where a provider gives the color scheme) wins over one under none;
3. else the one whose block comes later wins: plain keys first, then each block where its key first came.

So a plain value wins over no block that applies, even one written after it, in a later style or in a component over this one. From `packages/react-native/src/styled/ownStyles.test.tsx`:

```tsx
const Inner = styled(Pressable)({ ...at(state('pressed'), { opacity: 0.5 }) })

// opacity 1, and 0.5 while pressed, on the web and on React Native
const Button = styled(Inner)({ opacity: 1 })
```

The [`style` prop](#the-style-prop) comes after all of them and wins over them. The width blocks are first put in the order the web writes them, which makes the widest match win whatever order they were named in: those with one lower bound (`min-width`, `width >= `) in ascending order of their width, those with one upper bound (`max-width`, `width <= `) in descending order, each within the places those blocks already hold, so every other key keeps its place (the rule is in [Writing styles](writing-styles.md#object-styles-and-function-styles), and `packages/react-native/src/media.test.tsx` runs it).

```tsx
const style = {
  padding: 1,
  '@media (min-width: 600px)': { padding: 2, margin: 2 },
  margin: 1,
  '@media (min-width: 500px)': { margin: 3, opacity: 0.5 },
  opacity: 1,
}
```

This style resolves to `{ padding: 1, margin: 1, opacity: 1 }` at a width of 400, to `{ padding: 1, margin: 3, opacity: 0.5 }` at 550, and to `{ padding: 2, margin: 2, opacity: 0.5 }` at 700: the 500px block is put before the 600px one, so the wider block wins.

A block in the `native` part of a shared style, a block inside another block, and a block inside a `when()` block are evaluated too. The values inside a block are converted as any value is (`'8px'` is `8`), with the same warnings. Each style given to `styled` is its own entry of the style array, so a later plain value wins over an earlier one and a later block over an earlier block of the same kind. Where that would differ from the order above, the entries are what the web's order makes of them, and may be one for each block.

### What is cached and what renders again

- **Object styles of `styled`** with media keys and no condition key: their queries are read when the component is made, and the style is resolved and registered with the platform once for each set of matching queries, then reused.
- **A function style** runs on each render, as before; its media keys are evaluated against the window of that render. Its queries are read once for each text.
- **`StyleSheet.create(function)`**: once for each theme object and each set of matching queries. An entry that has a `when()` or `whenScheme()` key is resolved on each render, against the providers and the window.
- **`StyleSheet.create(object)`** has no hook to read the window: its media blocks are not in the registered entry, as its `when()` blocks are not. They apply where the entry is in the `style` of a styled component ([The `style` prop](#the-style-prop)); elsewhere use a function.

The binding listens to the platform once, for every component: the window size (`Dimensions`), the color scheme (`Appearance`) and reduced motion (`AccessibilityInfo`), while at least one component listens. A component renders again when the set of its matching queries changes, not on every change of the width: a component with a `min-width: 600px` block renders again when the width crosses 600, and not while it moves from 400 to 599. A component whose styles and `style` prop have no media key (and no `whenScheme()` key that the system decides) subscribes to nothing.

`whenScheme()` with no provider that has a `colorScheme` above, and `prefers-color-scheme`, both read the system color scheme, and a change of the system setting renders again the components that use either. Below a provider with a `colorScheme`, `whenScheme()` follows the provider and does not render again; `prefers-color-scheme` follows the system there too, as on the web, where the media query reads the system and `whenScheme()` reads the theme.

### Reduced motion on the first render

The platform answers `isReduceMotionEnabled()` asynchronously. Until it answers, `prefers-reduced-motion` is `no-preference`, the platform's default and what a system with no setting reports; the answer is asked for when the first component that listens mounts, and when it is `reduce` those components render again. Later mounts read the last answer at once.

### `useMediaQuery`

```tsx
const isWide = useMediaQuery('(min-width: 600px)', { defaultMatches: false })
```

`useMediaQuery(query, options?)` is for what a style cannot do: render one structure or another. It takes the query as `matchMedia` does, with or without `@media`, uses the same parser and the same subscription as the styles, and renders again only when its answer changes. A query it cannot evaluate is `false`, with a development warning. A `rem` length in it is the `remBase` of `configure` (default 16). `defaultMatches` (default `false`) is the answer of a render to a string; there is no server on React Native, and the option is there so that one call runs on both platforms.

The React binding has the same hook, `useMediaQuery(query, { defaultMatches })`, on `window.matchMedia`. On the server, and in the first render of a hydration, it is `defaultMatches`, so that the HTML of the server and the hydration agree; the browser's answer follows at once. It uses a hook, so it is a client export only: the server-components build does not have it.

## Interaction states

A `state()` key ([Writing styles](writing-styles.md#interaction-states)) is a condition here, evaluated on each render of the component against what it is doing. Its part is merged over the plain keys, it wins over a `when()` part and a media block that sets the same key ([The order](#the-order)), and it nests in them, and they in it.

```tsx
import { Pressable } from 'react-native'
import { at, createStyle, state } from '@umber-style/react-native'

const { styled } = createStyle({ palette: { primary: '#0000ff' } })

const Button = styled(Pressable)({
  opacity: 1,
  ...at(state('pressed'), { opacity: 0.7 }),
  ...at(state('disabled'), { opacity: 0.4 }),
})
```

`<Button />` gives `Pressable` a `style` function. The platform calls it with `{ pressed }`: it returns `[{ opacity: 1 }]`, `[{ opacity: 0.7 }]` while a finger is down, and `[{ opacity: 0.4 }]` for `<Button disabled />`, which the platform never presses (`packages/react-native/src/states.test.tsx`).

### How each state is learned

| State      | Learned from                                                                                                                                                                                                                                                         |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pressed`  | A `Pressable`: its own state. The binding gives it `style` as a function, `({ pressed }) => styles`, and the platform calls it. Any other component: the `pressed` prop                                                                                              |
| `disabled` | The props: `disabled`, `aria-disabled` or `accessibilityState.disabled` is `true`, or `editable` is `false`. They are still forwarded. `editable={false}` is how a `TextInput` takes no input, and it does not set the accessibility state, so it is read on its own |
| `hovered`  | `onHoverIn` and `onHoverOut`, kept as state by the binding, for a component whose object styles or `style` prop name `hovered`; and the `hovered` prop                                                                                                               |
| `focused`  | `onFocus` and `onBlur`, kept the same way, for a component whose object styles or `style` prop name `focused`; and the `focused` prop. It is any focus: the focus event says nothing of how focus arrived                                                            |

**`pressed` on a `Pressable`.** `Pressable` renders again on a press only when its `style` or its `children` is a function (`Pressable.js`, `shouldUpdatePressed`), so the binding passes a function only to a `Pressable` whose styles or `style` prop name `pressed` (once the `style` prop named it, that component keeps getting one, so that no press stays as it was). One that names no state, or only `disabled`, keeps getting an array, and a press does not render it: in the tests a pressable with a state key renders 3 times for mount, press in and press out, and one without renders once. A `style` prop of yours that is a function is called with the same `{ pressed }`, and its result comes after the styles.

**Which component is a `Pressable`.** The platform's `Pressable` itself, given to `styled` or as `as`, and nothing else: the binding compares the component with it. A component that cannot read a function `style` is never given one. A component of your own that wraps `Pressable`, and `styled` of a styled `Pressable`, are not recognized: style the `Pressable` itself, or pass `pressed`.

**A component that reports no state** (a `View`, a touchable, your own) is told it by its props:

```tsx
const Card = styled(View)({
  opacity: 1,
  ...at(state('pressed'), { opacity: 0.7 }),
  ...at(state('focused'), { borderWidth: 2 }),
})

// <Card />          [{ opacity: 1 }]
// <Card pressed />  [{ opacity: 0.7 }]
// <Card focused />  [{ opacity: 1, borderWidth: 2 }]
```

Where the styles or the `style` prop name a state, `pressed`, `hovered` and `focused` are the binding's: they do not reach the component, unless `shouldForwardProp` returns `true` for the name (a component that takes `pressed` itself). Where neither names a state they are forwarded as any prop. The props are typed on every styled component (`StateProps`). On the web the props are not read: the selectors decide.

**Hover and focus kept as state.** A component whose object styles or `style` prop name `hovered` or `focused` gives its component `onHoverIn` and `onHoverOut`, or `onFocus` and `onBlur`, for the states they name, and keeps what they tell; your own handlers of those names are still called, with the event. A component that names neither adds no handler, unless a state it listened for is still true, which it listens for until it ends.

**A state in a function style.** The binding decides which events a component listens for from the keys of its object styles and of its `style` prop; a key that a function style returns is known only after the function ran. `pressed` and `disabled` need no event, so they work in a function style, also one that names a state on one render and not the next. `hovered` and `focused` need the events above: name the key in an object style of the component as well, an empty part is enough (`{ ...at(state('focused'), {}) }`). Without it, a function style's `hovered` or `focused` follows the prop of that name alone, with a development warning.

### The timing of `pressed`

`pressed` is what `Pressable` reports, and it differs from the web's `:active` in two ways:

- `Pressable` keeps `pressed` for at least 130 milliseconds after a press in, so a quick tap shows the pressed look for that long (`Pressability.js`, `DEFAULT_MIN_PRESS_DURATION`).
- `pressed` turns false when the finger leaves the press area (the view and its `pressRetentionOffset`) while it is still down; the web's `:active` holds until the button of the pointer is let go.

### What it costs

`packages/react-native/bench/states-pressables.bench.ts` renders 48 pressables of one look (every fourth disabled) with no state key, with the state keys, and with the same look written by hand as a `style` function on the platform `Pressable`, and calls the `style` function as a press does.

| Case                                                                | Average  | Allocated |
| ------------------------------------------------------------------- | -------- | --------- |
| 48 pressables, no state key (a style array)                         | 48.15 us | 125.18 KB |
| 48 pressables, state keys (a `style` function)                      | 61.57 us | 164 B     |
| 48 pressables, the same look as an own `style` function, no binding | 13.39 us | 105 B     |
| One press, state keys                                               | 466 ns   | 113 B     |
| One press, the own `style` function                                 | 2 ns     | 0 B       |

Measured on 0.8.0 with `pnpm bench react-native states --rounds 3` in the soroush-bench Docker sandbox (the median of three rounds): read the ratios, not the times, and an allocation under about 1 KB as noise. A pressable with state keys costs about 1.3 times one without on a render: its state parts are resolved once for each combination of the theme, the color scheme of the provider, the matching queries and the states, and the same object is given again after (resolved on each render, as they were first written, it was 2.5 times); a press looks up the style resolved for its states (466 ns), where a hand-written function over registered entries only picks one. The binding's cost against no binding at all (the third row) is that of `styled` itself, with or without state keys.

## Animations

The `animation*` and `transition*` keys of a style run on React Native through react-native-reanimated, from an entry of their own: `@umber-style/react-native/animated` (`umber-style/react-native/animated`). Without that entry they are dropped, as they always were, with a development warning, and the app loads nothing of it.

The typed builders of `@umber-style/motion` (`animation()`, `transition()`, `on()`, `stagger()` and the easings, `linear()` springs included) produce these keys. What of them runs on React Native, and what is web only, is on its page: [Motion](motion.md#react-native).

### Installing the library

```sh
npx expo install react-native-reanimated react-native-worklets   # in an Expo app
npm install react-native-reanimated@~4.9.0 react-native-worklets@~0.15.0   # elsewhere (or ~4.8.0 and ~0.14.0, or ~4.7.0 and ~0.13.0)
```

The library and its worklets runtime are optional peer dependencies of `@umber-style/react-native`: `react-native-reanimated` `~4.7.0 || ~4.8.0 || ~4.9.0` and `react-native-worklets` `~0.13.0 || ~0.14.0 || ~0.15.0`. Each release of the library goes with one minor of the runtime and three minors of React Native, from its own `package.json`:

| react-native-reanimated | react-native-worklets  | React Native |
| ----------------------- | ---------------------- | ------------ |
| 4.7.x (4.7.1 tested)    | 0.13.x (0.13.0 tested) | 0.86 to 0.88 |
| 4.8.x (4.8.1 tested)    | 0.14.x (0.14.1 tested) | 0.87 to 0.89 |
| 4.9.x (4.9.0 tested)    | 0.15.x (0.15.0 tested) | 0.87 to 0.89 |

The binding without the entry keeps its own range, `react-native` `>=0.76.0`. Set up the library as its documentation says (the Babel plugin of the worklets runtime; Expo's preset adds it). Expo Go for SDK 58 carries 4.7.1 and 0.13.0, which is what `npx expo install` chooses there, inside the range. The whole test set of the binding passed against 4.7.1 and 0.13.0 as it does against 4.8.1 and 0.14.1; the repository's tests run against 4.9.0 and 0.15.0.

### Turning it on

The entry exports one value, `animated`. Give it to `createStyle` or to `configure`:

```tsx
import { createStyle } from '@umber-style/react-native'
import { animated } from '@umber-style/react-native/animated'

const { styled, keyframes } = createStyle(theme, { animated })
// or, for the default style, before it is used: configure({ theme, animated })
```

It is a value given to a call, never an import done for its side effect: a bundler drops an import whose value is not used from a package marked `"sideEffects": false`.

One style module for both platforms passes it through a file the bundler picks for each platform. The shared `createStyle` and `configure` of `umber-style/react-hybrid` take `animated`, and the web accepts it and ignores it, so the module type-checks once. From the example app this was checked in (`host.native.tsx` is Metro's pick on iOS and Android, `host.tsx` on the web):

```tsx
// host.native.tsx
import { animated } from 'umber-style/react-native/animated'
export const styleOptions = { animated }

// host.tsx
export const styleOptions = { prefix: 'umber' }

// style.ts
import { createStyle } from 'umber-style/react-hybrid'
import { styleOptions } from './host'
export const { styled, ThemeProvider, keyframes } = createStyle(lightTheme, styleOptions)
```

The web bundle of that app holds no module of the library or of the entry.

### An example

From the repository's test of one source on both platforms (`sharedAnimation.test.tsx`):

```tsx
const pulse = keyframes({ '0%, 100%': { opacity: 1 }, '50%': { opacity: 0.4 } }, { label: 'pulse' })
const skeleton: SharedStyleObject = {
  opacity: 1,
  animation: `${pulse} 1.5s ease-in-out infinite`,
}
```

A styled `View` with `skeleton`: on the web its class is `{opacity:1;animation:pulse-... 1.5s ease-in-out infinite;}` with its `@keyframes` rule. On React Native, with the entry, `View` is rendered as the library's animated form of it, and gets:

```ts
[
  {
    opacity: 1,
    animationName: /* the rule of css.keyframes for { '0%': { opacity: 1 }, '100%': { opacity: 1 }, '50%': { opacity: 0.4 } } */,
    animationDuration: 1500,
    animationTimingFunction: 'ease-in-out',
    animationDelay: 0,
    animationIterationCount: 'infinite',
    animationDirection: 'normal',
    animationFillMode: 'none',
    animationPlayState: 'running',
  },
]
```

The animation and transition keys are in `NativeStyleObject` and so in the shared style types: write them in the shared part of a style. The `web` part is still read on the web only.

### What is translated

The library takes the words of CSS in forms of its own. The entry turns what a style for the web writes into them, read in the source of 4.7.1 and of 4.8.0, which agree on every row but the transform:

| A style writes                                                                                                                        | 4.7.1 and 4.8.0 take                                                                                                                                                                                       | The entry gives                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `animationName: pulse` (a name of `keyframes`)                                                                                        | the steps object, or a rule of `css.keyframes`; a string is left out without a word                                                                                                                        | the rule of `css.keyframes` for the steps of the name, the same object each time the name is used. `none` stops the animation; a name `keyframes` did not return runs nothing, with a warning                                                                                                                                                                                                                                                                                                                                      |
| `'1.5s'`, `'300ms'`, a number                                                                                                         | the three, text only in lower case and without an exponent                                                                                                                                                 | a number of milliseconds: `1500`, `300`; `'.5S'` and `'1e3ms'` are read too. A negative duration is dropped                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `'ease-in-out'` and the six other named easings                                                                                       | the same seven names                                                                                                                                                                                       | the name                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `'cubic-bezier(0.25, -0.5, 0.75, 1.5)'`, `'steps(4, jump-start)'`, `'linear(0, 0.5 30%, 1)'`                                          | throws for the text in a longhand                                                                                                                                                                          | the library's `cubicBezier(...)`, `steps(...)` and `linear(...)`: the outputs and inputs of `linear()` as it takes them, so a spring or a bounce of `@umber-style/motion`, which is sampled into `linear()`, plays. Text CSS rejects (an x outside 0 to 1, a count that is not a whole number of 1 or more, `jump-none` with one step, a `linear()` with one stop), and a `linear()` input outside 0% to 100%, which the library throws for, is dropped, with a warning, and the library's default, `ease`, applies, as on the web |
| `animationIterationCount: 'infinite'` or `'2'`, `animationDirection`, `animationFillMode`, `animationPlayState`, `transitionBehavior` | the keywords of CSS; another value throws                                                                                                                                                                  | the keyword in lower case, the count as a number; another value is dropped, with a warning                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `transitionProperty: 'background-color, opacity'`                                                                                     | the names of style keys                                                                                                                                                                                    | `['backgroundColor', 'opacity']`; `all` and `none` (alone) as they are                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| a list (`'1s, 2s'`)                                                                                                                   | a list                                                                                                                                                                                                     | a list, item by item                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `transform: 'translateX(-8px) rotate(45deg)'` in a step                                                                               | text, each number read with `parseFloat`, so `px` is taken off by the library; an angle needs `deg` or `rad`. Text it cannot read throws in 4.7 and is ignored with a warning in 4.8; `none` throws in 4.7 | the text as it is when the library reads every function of it; `none` as no transform (`[]`); other text dropped from the step, with a warning                                                                                                                                                                                                                                                                                                                                                                                     |
| a block of the array form (`{ offset: 0.5, easing, ...step }`)                                                                        | a native style keyed by offset; one step for an offset, and no composition                                                                                                                                 | its `offset` as a percentage and its `easing` as the easing of a step; two blocks of one offset become one step, the later winning a property; `composition` is ignored with a warning                                                                                                                                                                                                                                                                                                                                             |
| a step                                                                                                                                | a native style keyed by offset                                                                                                                                                                             | `from` and `to` as `0%` and `100%`, a comma list split, each step turned into a native style as a style is (`'1rem'` is `16`), a key the library does not animate dropped with a warning                                                                                                                                                                                                                                                                                                                                           |

A value that is not valid is dropped where it is written, so the value of an earlier key, or of the level below a state or media part, stays: the web keeps an earlier rule when a later declaration is not valid. Each text is read once for each component and remembered.

### The shorthands

`animation` and `transition` are expanded into their longhands as CSS expands them: every longhand is set, the parts not given to their initial values (`0s`, `ease`, `1`, `normal`, `none`, `running`; for `transition`, `all`), and a later key of the same style wins over an earlier one, shorthand or longhand. In one item, the first time is the duration and the second the delay; a name that `keyframes` returned is the name; a keyword of a part already set is read as the name, as CSS reads it. A part that cannot be read (`pulse 1s 2s 3s`, `opacity color 1s`, `none` among several transitions) drops the whole shorthand, with a warning, as the web drops it.

### Transitions and state keys

A transition runs when a style changes: a state key, a theme, a prop. From the tests (`packages/react-native/src/animated.test.tsx`):

```tsx
const { styled } = createStyle(theme, { animated })
const Button = styled(Pressable)({
  opacity: 1,
  transitionProperty: 'opacity',
  transitionDuration: '150ms',
  ...at(state('pressed'), { opacity: 0.7 }),
})
```

`<Button testID="save" />` gives the animated `Pressable` `[{ opacity: 1, transitionProperty: 'opacity', transitionDuration: 150 }]`; while a finger is down, `[{ opacity: 0.7, transitionProperty: 'opacity', transitionDuration: 150 }]`, and the library animates the opacity between them. The animated component reads its style as a list and cannot call a function `style`, so a component whose object styles animate and name `pressed`, or an animated one whose `style` prop names it, keeps the press itself, from `onPressIn` and `onPressOut` (your own handlers of those names are still called), instead of the function `style` that a `Pressable` gets without the entry.

### Which components are wrapped

A styled component is rendered as the library's animated form of its component (`createAnimatedComponent`, made once for each component, `as` included) only when its styles or its `style` prop animate:

- **An object style** with an animation or transition key, at any depth but the `web` part: from the start.
- **A function style** that returns one: each instance from the first of its own renders in which it does, and the instances mounted after that from their mount. An instance that never returns one is left as it is, also when another one starts to animate. An instance that was mounted without motion mounts again once when it starts, because its element changes, and a development warning says so. Name an animation or transition key in an object style as well (`transitionProperty` is enough) to wrap it from the start. A wrapped instance whose function style stops animating stays wrapped, and the library stops the animation.
- **The `style` prop** with an animation or transition key, in an object, a list, a sheet entry or a [handle](#handles-of-a-sheet-of-the-theme), also inside a state, media or condition part that does not apply at the time: that instance, from the first render that has it, and no other. Motion that first appears later mounts the instance again once, and it stays wrapped after the motion is gone. An animated component of the library (`styled(Animated.View)`) is not wrapped again for it. What a function `style` of a `Pressable` returns is not read.

[`useLayoutTransition()`](motion.md#one-source-for-the-web-and-react-native) takes its layout transition from the `animated` value given to `configure`, else from the one given to `createStyle`, and returns no props without one. A styled component given its `layout`, or its value [under another name](motion.md#a-component-with-its-own-layout-prop), renders the animated form too, whatever its styles, and passes `layout` to it; an animated component of the library (`styled(Animated.View)`) is not wrapped again for it. An instance keeps the animated form once it was given one, so a transition given for some props only mounts its element once more and not each time. A `Pressable` given it gets a list `style` and does not track the press; in the renders after that give it none, the binding follows the press itself where the styles name `pressed`.

A component whose styles never animate, and that is given no motion in `style`, no such `layout` and no shared value, is the component it is without the entry: the same hooks, the same element, no wrapper. The hooks of a component do not change between renders either way.

### What a render does to an animation

An animation starts over when its view is mounted again, and when its keyframes are given to the library as a new rule. The binding makes one rule for each name of `keyframes`, and react-native-reanimated (4.9.0) tells one rule from another by the rule's name and reads the settings by value, so an equal style in a new object starts nothing. A transition runs only for a property whose value changed.

The view stays and the animation keeps running through a render with the same or other props, a render of the parent and a change of the theme by a provider, when the motion is written as:

- an object style, also of a styled component that wraps another, and with `as`;
- an entry of `StyleSheet.create` or `useStyle`, or an object in the `style` prop (the same one or a new equal one), given from the first render;
- a function style that returns the motion in every render;
- a function style that returns it for some props, when an object style of the component names an animation or transition key too;
- [`useLayoutTransition()`](motion.md#one-source-for-the-web-and-react-native): the same transition while its options are the same. Given for some props only, the first time it is given mounts the view once (see below), and never after that.

The view is mounted again, and what runs on it starts over:

- once, for an instance of a component with a function style that returns motion for some props and has no motion key in an object style: on its first render that returns one. The other instances are left as they are;
- once, for an instance of a component with no motion of its own whose `style` prop holds motion after a render without any. The other instances are left as they are;
- once, for an instance that is given the `layout` of `useLayoutTransition()` after a render without it (not on a component that animates already, nor on an animated one of the library). Give it from the first render to mount nothing again.

In CSS, and so here, an animation that a style takes away and gives again starts over, without a new view. These are counted in `packages/react-native/src/styled/motionRenders.test.tsx` ([Limits](#limits)).

### Reduced motion

The library's CSS path does not ask the system for reduced motion. The entry does, through the binding's own state (`AccessibilityInfo`, as for `prefers-reduced-motion` in a media query): a component that animates renders again when the setting changes, and while the user asks for less motion:

- **no animation starts**: the view shows its own style. An infinite animation stays at the style without the animation. A finite animation whose `animationFillMode` is `forwards` or `both` shows the step it would end on (the last step, or the first for a reversed or evenly alternating one), so that an entrance whose own style is the start (`opacity: 0`) is not left there; with `none` or `backwards` the view shows its own style;
- **no transition runs**: a change of style jumps to its end.

The setting is read asynchronously, so a component may render once with motion before the platform answers (see [Reduced motion on the first render](#reduced-motion-on-the-first-render)). To see it on a device: on iOS, Settings, Accessibility, Motion, Reduce Motion; on Android, Settings, Accessibility, Remove animations (the name varies by maker: Color and motion, Visibility enhancements).

### What runs on both platforms

With the entry, these run on the web and on React Native from one style: opacity, transforms (`translate`, `scale`, `rotate`, `skew`, `matrix`, `perspective`, in `px`, unitless, `deg` or `rad`), colours, sizes, margins and paddings, positions, borders and their widths, radii, shadows (`shadowColor`, `shadowOffset`, `shadowOpacity` and `shadowRadius` on iOS, `elevation` on Android, `boxShadow`), with keyframes, easing (the named easings, `cubic-bezier()`, `steps()`, `linear()`), duration, delay, direction, iteration count, fill mode and play state, and transitions of those properties.

What stays web-only: `animation-timeline` and `animation-range` as style keys (a `scroll()` or `view()` timeline runs as a value, see [Triggers: toggle and enter](#triggers-toggle-and-enter) and [Motion](motion.md#react-native)), the named timelines (`viewTimelineName`, `scrollTimelineName`, `timelineScope`), and a selector key other than `&[data-name]`; `animation-composition` (also as the `composition` of a block, or in a step), a step or a transition of a property the platform does not have or the library does not animate (`background`, `boxSizing`), lengths in `em` or a viewport unit, `rotate(1turn)` and other units the library's transform parser does not read, and the global CSS of `Global`. A discrete property (`display`, `flexDirection`) changes at once rather than in between, as the library's documentation says.

In the web build of an app, an object style, or a sheet entry, with an animation or transition key is not given to the platform's `StyleSheet.create`, which refuses `animationName` there and deletes it. The library gets the style whole, as it gets the result of a function style. The same holds on a phone.

### What it costs

`packages/react-native/bench/animations.bench.ts` renders 48 views of one look to a string, over a stand-in of the library whose `createAnimatedComponent` returns the component itself (as the library's mock does), so what the library does on a device is not in it.

| Case                                                     | Average   | Allocated |
| -------------------------------------------------------- | --------- | --------- |
| 48 views, no animation                                   | 39.21 us  | 110.01 KB |
| 48 views, no animation, with the entry                   | 38.95 us  | 117 B     |
| 48 views, a skeleton animation, no entry (keys dropped)  | 38.27 us  | 118 B     |
| 48 views, a skeleton animation, with the entry           | 40.23 us  | 116.61 KB |
| 48 views, a function style that animates, no entry       | 95.33 us  | 186.96 KB |
| 48 views, a function style that animates, with the entry | 149.22 us | 284.90 KB |

Measured on 0.8.0 with `pnpm bench react-native animations --rounds 3` in the soroush-bench Docker sandbox (the median of three rounds): read the ratios, not the times. The allocation is an estimate from the heap: the first row allocated 110 B in the run this table showed before and 110.01 KB in this one, so read the first four rows of that column as noise. A component that does not animate costs the same with the entry as without it. One whose object style animates costs about as much as one that does not, its style translated once when the component is made; it watches reduced motion with the hook of the media keys. A function style that animates is resolved and translated on each render, about 1.6 times the same function style without the entry.

### Development warnings of the entry

Once for each distinct message, with the component's name, in development only:

- a value that is not valid: `Pulse: "animationDuration: -1s" is not valid: it is dropped, as the web drops it. Write a time of 0 or more, such as 1.5s or 300ms.`;
- a shorthand with a part it cannot read: `Pulse: "animation" cannot read "3s": the whole animation is dropped, as the web drops it.`;
- a name that `keyframes` did not return: `Pulse: "animationName: spin" is not a name that keyframes returned, so no animation runs for it. Give the name keyframes returns.`;
- a key the library does not run: `Pulse: "animationComposition" is not run by the animation library on React Native; it is dropped.`; a timeline or range: `Pulse: "animationTimeline" runs on the web only: React Native has scroll() and view() with useTimelineProgress of @umber-style/motion/react-native; it is dropped.` (`viewTimelineName`, `scrollTimelineName` and `timelineScope` are warned about when they are dropped, with or without the entry; `animationTimeline: auto` and `animationRange*: normal`, which `animation()` writes in every style, and `animationTrigger` and `timelineTrigger`, which `on('enter')` writes for the web, are dropped without a warning);
- two blocks of one offset with different easings: `Pulse: the steps at "50%" have different easings; the animation library runs one step for an offset, so the later easing applies to all of its properties.`;
- a property in a step that the library does not animate: `Pulse: "boxSizing" in the step "100%" is not animated by the animation library on React Native; it is dropped from the step.`, and an animation key other than `animationTimingFunction` in a step (`animationComposition` too, for it has no composition there: `Pulse: "animationComposition" in the step "50%" is ignored: ...`);
- a function style that starts an animation in a mounted instance of a component whose object styles name none (see [Which components are wrapped](#which-components-are-wrapped)).

### The driver interface

`configure({ animated })` and `createStyle(theme, { animated })` take an `AnimatedDriver`. The `animated` of the entry is one, and an app needs nothing below: this is for a driver written by hand, such as a stand-in in tests. The types `AnimatedDriver`, `LayoutDriver`, `LayoutTransitionTiming`, `Motion`, `MotionContext` and `NativeStyleValue` are exported by `@umber-style/react-native`.

The driver has two members:

| `AnimatedDriver` member    | What it does                                                                                                                                                                                                                                                                                                                         |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `bind(context)`            | Makes the `Motion` of one styling. `context.remBase` is what `1rem` is, and `context.readTheme()` gives the base theme.                                                                                                                                                                                                              |
| `layoutTransition(timing)` | Makes the layout transition for [`useLayoutTransition()`](motion.md#one-source-for-the-web-and-react-native): `timing` is `{ duration, easing, delay }`, times in milliseconds and `easing` a worklet from the time passed (0 to 1) to the progress. It gives a new object each call, since the hook marks it. It is `LayoutDriver`. |

The `Motion` that `bind` makes has six:

| `Motion` member          | What it does                                                                                                                                       |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `translate(style, name)` | Changes, in place, the animation and transition keys of one level of a style into what the library takes; `name` is the component's, for warnings. |
| `reduce(style)`          | Gives the style for a user who asked for less motion.                                                                                              |
| `wrap(component)`        | Gives the animated form of a component, the same one each time for the same component.                                                             |
| `isAnimated(component)`  | Whether the component is animated already and takes a `layout` prop as it is, so that it is not wrapped for a layout transition alone.             |
| `useValue(initial)`      | A hook: a shared value (`NativeStyleValue`) that starts at `initial`, a number or a percentage, made once for the component.                       |
| `isValue(value)`         | Whether `value` is a shared value of the library, told without reading its number.                                                                 |

## A value that changes without a render

A value that changes many times a second (a slider's thumb, a progress bar, a scroll position) is a shared value of react-native-reanimated: the library applies it to the view on the UI thread, and nothing renders. `useStyleValue` is the name the web bindings have for this, in the same form: `const [left, setLeft] = useStyleValue('10%')`, `{ left }` in a style, `setLeft('40%')`, `left.get()` ([Writing styles](writing-styles.md#a-value-that-changes-without-a-render)), made over the library's own value. With the animated entry ([Turning it on](#turning-it-on)) it is the library's; without one (no driver configured) it still works, as a plain value that renders the component that called the hook once per set, and a shared component that holds geometry in a value needs no library (see the limits below). From `packages/react-native/src/styleValue.types.test.tsx`:

```tsx
const style = createStyle({}, { animated })
const Thumb = style.styled(Pressable)({ position: 'absolute', width: 24, height: 24 })

function Slider() {
  const [left, setLeft] = style.useStyleValue(10)
  // Arithmetic is the library's: a derived value follows `left` on the UI thread.
  const top = useDerivedValue(() => left.value * 2)
  return (
    <Thumb
      testID="thumb"
      onPressIn={() => setLeft(withTiming(40))}
      onPressOut={() => setLeft((previous) => previous + 5)}
      style={{ left, top, transform: [{ translateX: left }] }}
    />
  )
}
```

`useStyleValue(initial)` takes a finite number or a percentage (`useStyleValue('50%')`) and returns `[value, setValue]`. There is no unit argument. Anything else is a `TypeError`.

- `value` is the library's shared value (the type `NativeStyleValue<number>` has its shape, so that `SharedValue<number>` and it are assignable both ways). Put it in the `style` prop of a styled component, at a top-level key or as a value in an item of `transform`.
- `setValue` is that value's own `set`, the same function in every render. It takes a value, a function of the previous value, or an animation: `setLeft(withTiming(40))`. Calling it renders nothing; the test sets it 300 times and the component renders once.

A styled component whose `style` prop holds a shared value renders the animated form of its component, for that render. The check is made on each render, not when the component is made: it looks through lists, the top-level keys of an object and the items of `transform`, and finds a shared value by its flag, never by reading its number. A component given a value in one render and none in the next mounts its element again when it switches. A `Pressable` given one gets a list `style`, as one that animates does.

### Differences from `useState`

- The setter renders nothing. What reads the number in JavaScript reads `left.get()` or `left.value`, in an event handler or a worklet, never while rendering (the library warns about a read during a render); nothing that rendered from it renders again.
- `left` is not a number. `left + 1` is a type error, and the helpers `add`, `subtract`, `multiply`, `divide` and `negate` throw for it. Arithmetic on a shared value is the library's `useDerivedValue`, whose result goes in `style` as the example shows.

### Limits

- Numbers and percentages only: a colour is not a case.
- Only the `style` prop is looked through: a function `style` (a `Pressable`'s) and a sheet entry (`StyleSheet.create`, `useStyle`) that hold a shared value are not seen, and the component is not wrapped for them.
- The result of the library's `useAnimatedStyle` is not detected as a value. Give a value derived with `useDerivedValue`, or use `styled(Animated.View)`.
- A `Pressable` whose styles name `pressed` and that is given a shared value does not track the press: its `style` is a list for that render.
- Without the animated entry, a shared value of the library in `style` is left as it is, with no warning and no wrapping: it is the library's own, so give the style to a component the library animates.
- Without the animated entry, `useStyleValue` gives a plain value instead of throwing: `get()` and `.value` read it, the setter takes a value or a function of the previous one and keeps the kind (a number stays a number, a percentage a percentage, anything else is a `TypeError`), and the styled component swaps it in `style` for its number (at a top-level key, in a list or in an item of `transform`). It costs one render of the component that called the hook per set (sets of one batch render it once), where a driver animates with no render. `addListener`, `removeListener` and `modify`, which only the library has, throw the message that says how to turn the entry on, and a withTiming animation is not a value it takes. An app that never uses it pays nothing for it.
- `umber-style/react-hybrid` has `useStyleValue` in its common form only (a number or a percentage, `{ left }`, `get()` and the setter): see [Typed styles](typed-styles.md#web-and-mobile-umber-stylereact-hybrid). The extras here (`.value`, `withTiming`, `useDerivedValue`) are for `umber-style/react-native` and `@umber-style/react-native`. Through `umber-style/react-hybrid` it works with no animated entry too, as the plain value above (`packages/react-hybrid/src/sharedStyleValue.test.tsx` runs one source on both platforms).
- Run against the library's official mock, in a test; a device did not run it.

## Triggers: toggle and enter

The triggers of `@umber-style/motion` that the web writes as a selector run here too, through the same state machinery as `state('pressed')`.

**An attribute key is a state.** A key `&[data-name]` in a style is a part that applies while the prop `data-name` is set: any value but `false`, `null` and `undefined`, so `data-name=""`, which is how the web sets an attribute, is on. The prop is read by the binding and not forwarded, unless `shouldForwardProp` returns true for it. It nests in media, condition and state parts and they in it, and its transition runs through the `animated` entry as any state's does (a change of style is what the library animates). Only the exact form `&[data-name]` is read; any other selector is still dropped with a warning.

- **`on('toggle', values, options)`** writes `&[data-on]`: give the component the props of `useToggle()` from `@umber-style/motion/react-native`, which are `data-on` while it is on.
- **`on('enter', effect, { repeat })`** writes a `native` part (dropped on the web) with the animation paused and held at its first keyframe until the prop `data-umber-in-view` is set, then running; with `repeat` there is no animation until then, so each entry starts it again (it does not play backwards when the element leaves, as the native trigger of the web does). `useInView({ scroll })` sets the prop: it measures the element against the scroll view when it lays out and follows the scroll offset, so it needs the scroll view's `ref` and `onScroll` from `useScrollProgress()`.
- **`scroll()` and `view()` timelines and ranges** are not style keys here: `useTimelineProgress(timeline, scroll, range)` gives the progress as a shared value, with the ranges of the web (`cover`, `contain`, `entry`, `exit` and percentages), and a style takes it as it takes any shared value. What is read and what is not is on the page of [Motion](motion.md#react-native).

## The `style` prop

A styled component resolves what its `style` prop holds as it resolves its own styles: `state()` keys and `&[data-name]` keys against what the component is doing, `@media` keys against the window, and `when()` and `whenScheme()` keys against the nearest provider. From `packages/react-native/src/styled/styleProp.test.tsx`:

```tsx
const sheet = StyleSheet.create({
  card: { padding: 1, ...at(state('pressed'), { opacity: 0.6 }) },
})
const Button = styled(Pressable)({ opacity: 1 })

// opacity 1, and 0.6 while pressed
const Screen = () => <Button testID="card" style={sheet.card} />
```

It holds for an object, a list, an entry of `StyleSheet.create` or `useStyle`, and a [handle](#handles-of-a-sheet-of-the-theme). The `style` prop comes after the styles of the component, so it wins over them, their states included.

Inside the `style` prop, a list is one style, ordered as the web orders the class it writes for it, not item by item. Where two declarations of one key both apply:

1. the one under more `state()` and `&[data-name]` keys wins;
2. else the one under a theme condition (`when()`, or `whenScheme()` where a provider gives the color scheme) wins over one under none;
3. else the one whose block comes later wins: plain keys first, then each block where its key first came, the width blocks in [their order](#the-order).

So a later plain value does not undo a state, a condition or a media block:

```tsx
// opacity 0.5 while pressed, on the web and on React Native
<Button style={[{ ...at(state('pressed'), { opacity: 0.5 }) }, { opacity: 0.75 }]} />
```

- A sheet entry is the registered style without these parts, which is what a plain `View` takes; a styled component applies them from what the entry keeps. A copy you make of an entry (`{ ...entry }`, the platform's `flatten` and `compose`) and the result of `css()` keep none; an entry that `apply()` copies keeps them.
- An object with such a key is turned into a native style whole, as a style of the component is: lengths become numbers, web-only keys are dropped, and animation and transition keys are translated (with the animated entry) or dropped with a warning (without it).
- With the animated entry, an object with an animation or transition key is turned into a native style in the same way, and the instance renders [the animated form](#which-components-are-wrapped), so the motion runs. Any other object is passed as it is.
- The keys come and go without mounting the component again, but for the first animation or transition key of an instance.

## Handles of a sheet of the theme

A styled component takes a handle of a sheet made from a function of the theme in `style`, as on the web ([Style sheets](style-sheets.md#a-sheet-of-the-theme-without-a-hook)). From `packages/react-native/src/theme/themedStyle.test.tsx`:

```tsx
const wide: string = '@media (min-width: 600px)'

const sheet = StyleSheet.create((theme) => ({
  card: { padding: theme.space[1], [wide]: { padding: theme.space[2] } },
}))

const Card = styled(View)()

const Screen = () => <Card style={sheet.card} />
```

The component replaces the handle by the entry its sheet registered for the theme it renders under, and resolves what the entry depends on as any entry in [the `style` prop](#the-style-prop). A static component given `style={sheet.card}` therefore follows a rotation: in the test, `padding` is `4` at 400 by 800, `8` after a resize to 800 by 400, and `4` again after the window turns back. A handle that comes or goes does not mount the component again. A component given no handle reads no theme for it.

A plain `View` cannot resolve a handle: it is a type error, and the `TypeError` of a plain element when the platform reads the keys of its `style`. `apply`, `css()` and the styles of `styled` throw for one too; read the entry with `useStyle(sheet)` there. `JSON.stringify(sheet.card)` throws the same error.

For a component that types its `style` as entries only, `SheetStyleProp<S>` takes the entries of the binding and handles, and rejects a plain object and a style of the platform's own `StyleSheet.create` ([Typed styles](typed-styles.md#sheet-entries-only)). The entries of the binding carry a mark for the compiler, `NativeSheetEntry`, which does not exist at run time.

## Class components: `withTheme` and `withStyle`

`withTheme(Component)` renders `Component` with `theme` set to `useTheme()`, and `withStyle(sheet)(Component)` with `styles` set to `useStyle(sheet)`, as on the web ([React](react.md#class-components-withtheme-and-withstyle)): the wrapper is a function component that calls the hook, so a class component gets what a hook gives. From `packages/react-native/src/wrappers.types.test.tsx`, which compiles it and renders it:

```tsx
import { Component } from 'react'
import { Text, View } from 'react-native'
import { createStyle, type NativeSheetEntry, type NativeTheme } from '@umber-style/react-native'

const lightTheme = { palette: { primary: '#1b5fd1', surface: '#ffffff' }, space: [0, 4, 8, 16] }

const { StyleSheet, withStyle, withTheme } = createStyle(lightTheme)

const sheet = StyleSheet.create((theme) => ({
  card: { padding: theme.space[3], backgroundColor: theme.palette.surface },
  title: { color: theme.palette.primary },
}))

interface CardProps {
  title: string
  theme: NativeTheme<typeof lightTheme>
  styles: { card: NativeSheetEntry; title: NativeSheetEntry }
}

class Card extends Component<CardProps> {
  static variant = 'outlined'

  render() {
    const { title, theme, styles } = this.props
    return (
      <View style={styles.card}>
        <Text style={[styles.title, { borderColor: theme.palette.primary }]}>{title}</Text>
      </View>
    )
  }
}

// The props of Card without theme and styles, its ref, and its statics.
export const ThemedCard = withTheme(withStyle(sheet)(Card))
```

- `theme` is the real theme of the nearest provider, with the lengths as numbers (`NativeTheme<T>`), as `useTheme()` gives it.
- `styles` holds the registered style objects that `useStyle(sheet)` gives, the same objects. Since the wrapper calls `useStyle`, it follows what the hook follows: the providers for a `when()` key, the window for a media key and the system color scheme for a `whenScheme()` key. In `packages/react-native/src/style/createWrappers.test.tsx` a class component given `withStyle` of a sheet with a media key, a `when()` key and a `whenScheme()` key gets `{ padding: 2 }` under the dark provider at 400 by 800, `{ padding: 4 }` after a resize to 800 by 400, and the margin of its `whenScheme('dark')` key once the system turns dark.
- The wrapper takes the props of the component without `theme` (or `styles`), forwards `ref` (React 19: a prop), keeps the statics that are not React's own, and is named `withTheme(Card)` or `withStyle(Card)`. The types are those of the web: a `theme` or `styles` prop on the wrapper, a component whose `theme` is of another type, and a `styles` that names an entry the sheet does not have are type errors.

## Development warnings

In development, once for each distinct message, the binding warns with `console.warn`. A message starts with `@umber-style/react-native:` and the name of the component when it is known: the `name` option of `styled`, else the display name or function name of the wrapped component; for a sheet, `sheet entry "card"`. Nothing is warned in production, or where there is no `process`.

- **A key it drops by mistake:** a selector (`&:hover`, `:focus`), an at-rule (`@supports ...`), a media query with something the binding does not evaluate (the message names it: `React Native does not evaluate the media feature "hover"`), a custom property (`--accent`), written outside the `web` part of a style. Without the animated entry, an `animation*` or `transition*` key is dropped too, with a message that says how to turn the entry on: `Pulse: "animation" is dropped: the animated entry is not on, so animations and transitions do not run. With react-native-reanimated installed, import { animated } from '@umber-style/react-native/animated' and pass it: createStyle(theme, { animated }) or configure({ animated }).` For example `Named: "&:hover" is dropped: React Native has no selectors. A key for the web only goes in the web part of a shared style.`
- **A query `useMediaQuery` cannot evaluate:** `useMediaQuery("(hover: hover)") is false: React Native does not evaluate the media feature "hover".`
- **A state that a function style names and the component does not keep:** `Card: state('focused') is named in a function style only, so the component keeps no focused state and follows the focused prop alone. Name it in an object style of the component as well (an empty part is enough) for the binding to follow onFocus and onBlur.`
- **Never warned:** `label`, anything inside the `web` part, a `when()`, `whenScheme()`, `state()` or attribute (`&[data-on]`) key that does not match (a condition, not a web-only key), and a media query that is evaluated and does not match. A selector key for a state (`&:active`) is still warned about as a selector.
- **A value it cannot convert:** a shorthand with several values (`padding: '10px 20px'`), `em` under a key that takes no length, a viewport unit (`vh`, `vw`, `vmin`, `vmax` and their `s`, `l` and `d` forms), a `calc(...)`, `currentColor` in any case, and another CSS unit where no number is taken. The value is passed as it is.

## Arithmetic and `alpha`

The package exports `add`, `subtract`, `multiply`, `divide`, `negate`, `px`, `rem`, `em`, `ms`, `s`, `deg`, `turn` and `alpha`. Arithmetic returns real numbers, and a percentage, `em` and degrees keep their unit ([Arithmetic that keeps a unit](tokens.md#arithmetic-that-keeps-a-unit)); anything that cannot be computed throws. `alpha(color, opacity)` checks its arguments as the web `alpha` does, returns the colour for `1` and `'transparent'` for `0`, and between them `rgba(r, g, b, a)` for a colour it can read (`#rgb`, `#rgba`, `#rrggbb`, `#rrggbbaa`, `rgb()` and `rgba()` with numbers); any other colour is returned as it is. The package also exports `at`, for the `web` part of a shared style. See [Tokens](tokens.md).

## One source for both platforms

`umber-style/react-hybrid` is the same API, typed for both platforms, and resolves to this binding under the `react-native` export condition: see [Style sheets and the style prop](style-sheets.md).

`CacheProvider` exists so that one source compiles for both platforms: it renders its children, and its `value` is not read.

## What the binding exports

<!-- readme:react-native-api start -->

| Name                                                                                                    | What it is                                                                                                                                                                                                           |
| ------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `createStyle(theme, options?)`                                                                          | A new style for one theme, with its own engine: returns everything below                                                                                                                                             |
| `configure(options)`, `createDefaultStyle()`                                                            | The options, plugins and `serverTheme` of the default style, once for the program                                                                                                                                    |
| `styled`, `StyleSheet`, `useStyle`, `apply`, `css`                                                      | Styling a component, sheets and putting entries on a component                                                                                                                                                       |
| `useStyleValue`, `NativeStyleValue`                                                                     | A shared value for `style` and its setter, with no render; a plain value without the animated entry                                                                                                                  |
| `ThemeProvider`, `useTheme`, `ThemeScope`, `useThemeClass`                                              | The theme, with the real values                                                                                                                                                                                      |
| `withTheme`, `withStyle`, `useMediaQuery`                                                               | `useTheme()` and `useStyle(sheet)` as props for a class component, and a media query as a boolean                                                                                                                    |
| `Direction`, `CacheProvider`                                                                            | An area in one direction; `CacheProvider` renders its children, so one source compiles for both platforms                                                                                                            |
| `when`, `whenScheme`, `state`                                                                           | Keys for theme conditions and for interaction states                                                                                                                                                                 |
| `keyframes`, `globalStyles`, `Global`                                                                   | Compile and do nothing on React Native                                                                                                                                                                               |
| `add`, `alpha`, `deg`, `divide`, `em`, `multiply`, `negate`, `ms`, `px`, `rem`, `s`, `subtract`, `turn` | Arithmetic that returns numbers, `px`, `rem`, `ms` and `s` (a length or a duration as a number), `deg` and `turn` (an angle as text in degrees), `em` (its text, [resolved by a styled component](#em)), and `alpha` |
| `@umber-style/react-native/animated`                                                                    | The `animated` option, which turns on animations over react-native-reanimated                                                                                                                                        |
| `@umber-style/react-native/testing`                                                                     | `resetForTests`                                                                                                                                                                                                      |

<!-- readme:react-native-api end -->

## Limits

- No web build of an app was run in this repository. That an object style keeps its animation keys is tested against a stand-in `StyleSheet.create` that deletes `animationName`; that the animation then runs in a browser was not seen.
- From the source of the web build (0.21) and of react-native-reanimated 4.7: the web build translates `pointerEvents: 'box-none'` and `'box-only'` only in a style registered with its `StyleSheet.create` and in the `pointerEvents` prop. So a styled component also gives the element the value its merged style holds as that prop (a prop you give wins), and leaves the style as it is. What was tested is the props the element gets; the effect was not seen in a browser. The prop is not given where the style is a function of the press (a `Pressable` that does not animate and whose styles or `style` prop name `state('pressed')`, or whose `style` is a function), or for a style you give a plain `View` or an animated component yourself (a sheet entry with a motion key too): use the prop there. A component of the app that passes on only `style` does not get the value to its element in a style that is not registered.
- [Precedence](#precedence) is applied where the binding builds a style: `styled`, `css()` and `apply()`. A list that you give to a plain `View` yourself is left to the platform, which lets a longhand win over a shorthand written after it. A physical key against its logical one (`marginLeft` and `marginStart`) is left to the platform in every case. A list entry that is not a plain object (a number, an array, a shared value) is not read for its keys.
- The animation library keeps one step for an offset, so two blocks of one offset (the array form of `keyframes`) run as one step: the later wins a property, and the later easing applies to all of its properties, where the web keeps each block's easing for its own. A development warning is given when the easings differ. `composition` is ignored.
- `useStyleValue` is the library's shared value with the animated entry, and a plain value that renders the calling component once per set without it; its own limits are in [A value that changes without a render](#a-value-that-changes-without-a-render).
- The arithmetic helpers read the `remBase` of `configure`, not the one of a `createStyle(theme, { remBase })`: they are plain functions with no style to ask. With a `remBase` on `createStyle` only, a `rem` operand is computed with 16.

- `as` replaces a component by comparing it with the built-in components of the platform, by identity: a component of the app that wraps one (`memo(View)`, a function that renders a `View`) is not one, so it gets `as` as a prop unless its `shouldForwardProp` rejects it. The tag-name `TypeError` is thrown where `as` replaces the component, so a tag name given to a component that forwards it is not checked. Only components made by `styled` of this binding (and of its default style) are flattened; one made by another `createStyle` over this binding's is flattened too, one that is not styled by it is a plain component.
- Only a media block with one width condition is put in order (a lower or an upper bound, in `px`, `em` or `rem`, `em` and `rem` as 16 pixels whatever the `remBase`): a block with two conditions, a range, `height`, `orientation` or another unit keeps the place it was written in.

<!-- readme:react-native-limits start -->

- **The React Native binding has run in a real app on iOS only:** an Expo example on an iPhone in Expo Go (a theme switch and a nested theme changing what is drawn, `pressed` and `disabled`, the animated entry with reduced motion); Android has not been observed. The tests alias the one import of the platform (`react-native`) to a stand-in whose `StyleSheet.create` returns its input and whose `Appearance` is a stub, and they use plain host components that record their props. The styles were compiled against the real `react-native` types.
- Because of that, `StyleSheet.create` returning ids and the platform's own handling of an unknown key were not exercised. The events of `Dimensions`, `Appearance` and `AccessibilityInfo` were sent by stand-ins: a rotation and a window resize on a device were not observed.
- The color scheme of the platform is read when a component renders. A change of the system setting renders again the components that read it through `prefers-color-scheme` or a `whenScheme()` key that no provider decides; a style function that reads `Appearance` itself is not rendered again.

<!-- readme:react-native-limits end -->

- The text scope is read by a component whose base is the platform's `Text` when it is made: a `Text` wrapped in another component, or put in with `as`, does not read it. A component is a provider by what its own styles are when it is made: a text key that only its `style` prop names does not reach what it holds. The children of a `Pressable` follow the press only when they are a function; a `'inherit'` in a `when()`, state or media part does not undo a value the plain keys gave. A measurement of what the scope costs is written in `packages/react-native/bench` and was not run here (it needs Docker).

- That `withStyle` follows a rotation and the color scheme was checked with the stand-ins of `Dimensions` and `Appearance`, not on a device.
- A handle inside a function `style` (a `Pressable`) is not seen. That a handle follows a rotation was checked with the stand-in of `Dimensions`, not on a device.
- Sheets made from a function are registered once for each theme object, kept in a `WeakMap`, so they are released with the theme object. A theme object that is re-created on every render registers a new sheet every time.
- `alpha` cannot mix a colour it cannot read as a literal (a named colour, `hsl()`): it returns that colour unchanged, so `alpha('red', 0.5)` is `'red'` and its opacity is lost. Through `umber-style/react-hybrid` the native condition gives this function and the web gives the `color-mix()` one; the shared type says `string` for both, while the web value is an object whose `toString()` is the `color-mix()` text (`packages/react-hybrid/src/hybridAlpha.test.ts` shows both). Use a hex or `rgb()` colour where the opacity must hold on both.
- That a modal's content shows the theme of the nested provider above it was checked with a stand-in modal that renders its children in place, as React Native's does; the platform's `Modal` was not run.
- The conversion of values with CSS units and the development warnings were checked with the same stand-ins, not on a device: that the platform lays out the converted numbers as the web lays out the lengths was not observed.
- The viewport units are not converted, and a literal `calc(...)` is not computed: each is passed as it is, with a warning.
- The platform types the sizes, margins, paddings, `gap`, the radii and the translations loosely enough to take any text, so an `em` under one of them in a style sheet is not a type error; it is left out with the warning at run time. A color takes any text too, an `em` among it.
- An [`em`](#em) is read by a styled component and nowhere else: one in a style you give to a plain `View` or `Text`, also through `apply()` or from `useTheme()`, reaches the platform as text. One inside a `boxShadow`, a `transform` written as text or a `calc()` is not read, and in a sheet entry one that a value of `dir()` or `keep()` holds is not seen, so it is not left out.
- The inherited size of an `em` is the one the [text scope](#text-inheritance) carries, with its limits: a plain `Text` or `View` of the platform passes none down, and a `fontSize` given only in the `style` prop of a component that provides no scope is not passed to its children. A `fontSize` that is not a number (a shared value) is not read.
- An `em` is worked out from the `fontSize` of the styles. What the platform's own font scale does to the points was not observed on a device.
- A theme is converted once for each theme object: a `theme` object re-created on every render is converted every time. A bare string with no unit is converted under the keys of `lengthKeys` only (deprecated); `NativeTheme<T>` types the default ones and every `px()`, `rem()` and `ms()` value, so with another `lengthKeys` the types of this binding do not follow (the hybrid `createStyle` of `umber-style/react-hybrid` does: `SharedTheme<T, K>`).
- A unitless `lineHeight` is a factor on the web and a number of points on React Native; `lineHeight: '1.5'` becomes `1.5`, which is not what the web shows. In code shared with the web write the unit, `lineHeight: px(20)` or `lineHeight: rem(1.25)`: both draw 20 points here and `20px` or `1.25rem` there, and with the strict switch a bare number in a shared style is a type error (see [Typed styles](typed-styles.md#web-and-mobile-umber-stylereact-hybrid)). Without the switch the number compiles and nothing warns, since the shared source cannot tell a factor from points at run time.
- **The animated entry was seen on an iPhone only.** In the example app (Expo SDK 58, in Expo Go, with react-native-reanimated 4.7.1 and react-native-worklets 0.13.0), two skeleton bars with `keyframes` and an infinite `animation` pulsed; a button with `state('pressed')` and a transition on opacity faded while held and came back on release; with the system's reduced motion on, nothing animated. Android was bundled (`npx expo export`, exit code 0), not run on a device. The tests run the entry over the library's official mock (`react-native-reanimated/mock`), whose `createAnimatedComponent` returns the component itself and which runs no animation, so they check what the entry gives the library, not what the library draws.
- The repository's tests run against react-native-reanimated 4.9.0 and react-native-worklets 0.15.0; the run against 4.7.1 and 0.13.0 was made once, by installing them in place of the newer ones. 4.7 does not animate five properties that 4.8 does (`borderCurve`, `experimental_backgroundImage`, `verticalAlign`, `writingDirection`, `objectFit`): with 4.7 they are dropped from a step by the library without a warning.
- Steps given to `keyframes` as a function of the theme are resolved against the base theme of the styling, once: a provider does not change them, as the raw values of steps on the web come from the base theme.
- [What a render does to an animation](#what-a-render-does-to-an-animation) is counted with the library's mock, over a stand-in of the animated component: mounts, renders and the objects the view is given. What the library does with them is read from its source (4.9.0), and no frame was watched on a device.
- Only a styled component is wrapped and watches reduced motion. A sheet entry with animation keys (`useStyle`, `StyleSheet.create`) is translated, but on a plain `View` it animates only where the library animates that component, and reduced motion is not applied to it.
- Motion in what a function `style` prop returns (a `Pressable`'s) is not translated and does not make the instance animated.
- An instance that starts animating only through a function style after its first render mounts again once, when it starts, and what its element and the children in it keep (their state, the focus, a scroll position, a press in progress) starts over; the hover and focus the binding keeps for it stay. A `Pressable` that animates only through a function style, or that is given a function `style` prop while it animates, does not report its press to the binding (its `pressed` follows the prop); one that is animated because of its `style` prop, or of a layout transition it is not given now, follows the press itself where its styles name `pressed`.
- A `linear(...)` easing with an input below 0% or above 100% is not read (dropped with a warning). `animation-timeline` and `animation-range` are web-only as keys. `none` in a list of animation names is left out with its item of every other animation list; a later entry of a style list that gives only those lists is not cut to match.
- The list of properties the library animates (`ANIMATED_KEYS` in `packages/react-native/src/motion/motionSteps.ts`) is copied from 4.9.0; a property it adds later is dropped from a step until the list follows. It holds the nine logical border properties that 4.9 added: `borderInlineColor`, `borderInlineStartColor`, `borderInlineEndColor`, `borderBlockWidth`, `borderBlockStartWidth`, `borderBlockEndWidth`, `borderInlineWidth`, `borderInlineStartWidth` and `borderInlineEndWidth`. The library's source marks them as React Native 0.90, the platform's style types (0.89) do not have them, so TypeScript does not offer them in a native style, and none was seen on a device. With 4.7 and 4.8 the library drops them from a step without a warning.
- A transform written as text is checked in a step only: in the plain style of a component that animates it is passed as it is, and 4.7 throws for text it cannot read.
- **The state keys were seen on an iPhone for `pressed` and `disabled` only.** In the example app in Expo Go, a button built on `Pressable` faded while held and a disabled one stayed faint. The tests use a stand-in `Pressable` with the contract of `Pressable.js` of React Native 0.88.1 (its state, `shouldUpdatePressed`, the function `style`, `memo`), which does not model Pressability's timing (the 130 ms, the press area). Android, hover with the pointer-event flag on, focus with a hardware keyboard on Android, and full keyboard access on iOS were not observed.
- `hovered` does nothing on a default iOS or Android build: React Native does not call `onHoverIn` there (`Pressability.js`: the mouse handlers are `null` on both, and the pointer-event path is behind a flag that is off by default). It applies where the platform reports hover: a desktop or web target, or an app that turns the flag on.
- `focused` is any focus, keyboard or touch. A focus ring for keyboard users is the web's `outline`; on React Native there is no way to draw one for the keyboard only.
- A state part is resolved on each render, and on each call of the `style` function by the platform; it is not registered with the platform `StyleSheet`.
- A state key in a sheet entry (`StyleSheet.create`) applies only where the entry is given to the `style` of a styled component: on a plain `View` it is left out without a warning, where on the web the same entry's state rules apply. A state key in `css()` never applies.
- Hover and focus kept from events start false: a component focused before its first `onFocus` reaches the binding (`autoFocus`) is not seen as focused until the next event.
- A `style` prop that is a function is composed only on a component whose styles name a state; on another it is put in the style list as it is. What the function returns is not resolved: a state, media or theme-condition key in it does not apply.
- In [the `style` prop](#the-style-prop), a `hovered` or `focused` key that appears under a pointer or a focus that is already there applies from the next event, and an animated `Pressable` hears a press from its next one. A press that only the `style` prop names is not followed by the function children of a `Pressable`, and a text key that only it names does not reach what the component holds.
- A shared value, or a plain value of `useStyleValue`, inside a state, media or theme-condition part of the `style` prop is not seen.
- Where the styles of a component have to be put in [the order of the web](#the-order), each block is made a native style apart: a `'none'` in a list of animation names of one block is not cut from the other animation lists of another.
- In the styles of a component and in the `style` prop every theme condition that holds counts as equally near: under nested providers, where the web lets the nearer theme's rule win between a `when()` and a `whenScheme()` key, here the one that came later wins.
- The `style` prop was tested with the stand-ins of the platform only: it was not seen on a device or in a web build of an app.
- Media queries: only the subset in [What is evaluated](#what-is-evaluated); anything else never matches. A query with one part the binding does not evaluate is dropped whole, also when another query of its comma list would match on the web (`print, (min-width: 1px)`).
- `prefers-reduced-motion` is `no-preference` until the platform answers, so a component that reads it may render once with motion before it renders without.
- `em` in a query is `remBase` times its number, as `rem` is: on the web a media query's `em` is the browser's initial font size, which `remBase` stands for. A length with no unit is read as pixels; on the web a length with no unit other than `0` makes the query invalid.
- A media key in an object literal given to `styled` or `StyleSheet.create` must be computed: the native style type has no literal at-rule key.
- The parsers of `@soroush.tech/styled-system` write the range form, which is evaluated; their output was not run through the React Native binding in a test.
- A function style's results are not remembered: its blocks are resolved on each render, as the rest of it is. A sheet entry with a `when()` or `whenScheme()` key is resolved on each render too.
- The resolved styles are kept for each set of matching queries for the life of the component type or of the theme object, with no limit: a component with many queries whose answers change independently keeps one style for each combination it meets.
