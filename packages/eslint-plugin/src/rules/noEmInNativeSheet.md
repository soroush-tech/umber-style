# noEmInNativeSheet.ts

## What it does

`no-em-in-native-sheet` reports a length in `em` (`em()`, or `'<n>em'` as text) that ends up in a style
sheet of React Native or of the hybrid entry: `StyleSheet.create`, `css()` (and its template), `useStyle`,
`apply()`. In `recommended` and `strict`, and in the oxlint preset. No fix.

## Why it exists

The engine reads an em against the font size of the element, in a styled component. A sheet is made before
any element, so the value is left out with a development warning. React Native's own types cannot refuse
text under every key (sizes, margins, paddings, gaps, radii, translations, colors), so the lint rule is the
guard there.

```mermaid
flowchart TD
  em["em(), em text, or a css template declaration in em"] --> up["climb to the parents"]
  up --> web{"under a web part?"}
  web -->|yes| keep["left alone"]
  web -->|no| sheet{"argument of a sheet call from a React Native or hybrid module?"}
  sheet -->|yes| report["report"]
  sheet -->|no| const{"the value of a const, written there?"}
  const -->|yes| refs["climb from each use of the const"]
  const -->|no| keep
  refs --> web
```

## Decisions

- **The module's name says the platform.** A source that ends in `react-native` or `react-hybrid`, or is `react-native-umber` or `react-hybrid-umber`, is native:
  the two entries of UmberStyle, and a module of the `sources` setting named the same way. A listed module
  of another name is read as the web, so that a web re-export is never reported.
- **A `const` is followed** when it holds the em itself, or styles written there (an object, a list, a
  function, a choice). A `const` that holds another call (`styled(...)`, `createStyle(...)`) is not.
- **Same file only.** A theme token is not read (the rule has no types), and `StyleSheet` of a `createStyle`
  result is not an import, so neither is followed.
- **A template is read by declaration** (`: -0.05em` up to `;`, `}` or the end of its text), so a media
  query in `em` is left alone.
