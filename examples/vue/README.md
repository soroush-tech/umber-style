# UmberStyle with Vue

One page on `@umber-style/vue`: Vue 3.5, Vite 8, TypeScript, single-file components, no CSS files and
no hand-written `style` attribute.

## Run

It installs the published `@umber-style/*` packages from npm, as an app does: it is not part of the
pnpm workspace of this repository. In this folder:

```sh
npm install
npm run dev
```

`npm run typecheck` checks the types (`vue-tsc --noEmit`, `skipLibCheck` off), `npm run build` checks
them and builds, and `npm run preview` serves the build.

## Layout

`index.html` (the `themeScript()` text), `src/setup.ts` (`configure`), `src/theme.ts` (the themes,
registered once with `Register`), `src/styles.ts` (the styled components and the sheet), `src/App.vue`,
`src/ThemePicker.vue` and `src/LiveValue.vue`.

## Shows

Styled components from an object and from a function of the theme; variants from attributes; extending
and `as`; `StyleSheet` with `useStyle`; themes (light, dark, system) with a switch; `useStyleValue`;
`keyframes` and hover.

## Not shown

- Server rendering (`ThemeScript`, `extractPageStyles`): needs a server.
- Motion, right to left and the other packages: see the [showcase](../showcase).
