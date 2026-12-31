# isPropValid for React Native

Whether a name is a prop that the element takes, given as `shouldForwardProp`. How to set it up is in [Prop filters](../../../docs/prop-filters.md#react-native).

## API

```text
import isPropValid from '@umber-style/is-prop-valid/react-native'
import { isPropValid } from '@umber-style/is-prop-valid/react-native' // the same function

isPropValid(prop: string): boolean
```

It takes one name, with no options and no default. It returns `true` or `false`, and throws nothing.

`@umber-style/is-prop-valid/react-native` is true for the props of React Native's built-in components: `View`, `Text`, `Image`, `ImageBackground`, `TextInput`, `ScrollView`, `FlatList`, `SectionList`, `VirtualizedList`, `Pressable`, `Button`, `Switch`, `Modal`, `ActivityIndicator`, `KeyboardAvoidingView`, `SafeAreaView`, `RefreshControl`, `StatusBar`, `TouchableOpacity`, `TouchableHighlight` and `TouchableWithoutFeedback`. That is the union of their props: `testID`, `nativeID`, `hitSlop`, `pointerEvents`, `numberOfLines`, `source`, `keyboardType`, `renderItem`, and the rest; with `aria-*`, `accessibility` followed by an upper-case letter (`accessibilityLabel`), handlers (`onPress`, `onLayout`), `style`, `children`, `ref` and `key`; and with `layout`, which the animated components take and [`useLayoutTransition()`](../../../docs/motion.md) returns; and with `dataSet`, which the web build of a React Native app writes as `data-*` attributes on the element and a native view ignores (it is not a prop of React Native's own built-in components). It is false for the attributes of the web: `className`, `htmlFor`, `data-*`.

## Examples

Names it takes and names it does not:

```ts
import isPropValid from '@umber-style/is-prop-valid/react-native'

isPropValid('testID') // true
isPropValid('accessibilityLabel') // true
isPropValid('onPress') // true
isPropValid('className') // false
```

## Limits

- `/react-native` knows only the built-in components that [React Native](#api) lists. `TouchableNativeFeedback` and `InputAccessoryView` are not in it (their own props, such as `background` and `useForeground`, are false), and a native component that is not built in (from a library or your own native module) takes the props it declares, which the entry does not know: give that component a filter of its own.
- `/react-native` is the union of the props of every built-in component: a prop of one (`numberOfLines` of `Text`) is true for all of them (`View`).

- The lists are read from type definitions of one version: a newer attribute is `false` until the list is updated ([Limits](../../../docs/prop-filters.md#limits)).
- The entry does not know which element a prop goes to.
