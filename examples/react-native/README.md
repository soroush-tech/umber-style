# UmberStyle for React Native

One screen on `@umber-style/react-native` that runs on a device and, through react-native-web, in a
browser from the same source. Expo SDK 58, TypeScript.

## Run

It installs the published `@umber-style/*` packages from npm, as an app does: it is not part of the
pnpm workspace of this repository. In this folder:

```sh
npm install
npm run web
```

On a device: `npm start`, then scan the QR code with Expo Go (the same network). `npm run android` and
`npm run ios` open an emulator or a simulator. `npm run typecheck` checks the types (`tsc --noEmit`,
strict, the published declarations included: `skipLibCheck` is off).

## Layout

`App.tsx` (the screen, a sheet of the theme, the provider), `ui.tsx` (the styled components),
`theme.ts` (the light and dark themes, registered once with `Register`, which types `theme` in every
style function), `index.ts` (the entry).

## What it shows

- `styled` over `View`, `Text`, `Pressable` and `TextInput`: objects and functions of the theme.
- Variants and sizes from props, `shouldForwardProp`, and extending a styled component.
- `state('pressed')` and `state('disabled')`.
- A button gives its text color and font size to the `Text` inside it.
- `StyleSheet.create` with a function of the theme, and `useStyle`.
- A theme switch: light, dark, and the device's own (`useSelectTheme`).
- A text input whose number sets a width through a prop.

## Not shown

Animations (they need react-native-reanimated), media queries, right to left, and the web-only API
(`Global`, `keyframes`, selectors). See the
[documentation](https://github.com/soroush-tech/umber-style/blob/main/docs/react-native.md).
