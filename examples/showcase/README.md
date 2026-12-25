# UmberStyle showcase

One page with every web scenario of the `styled` and motion docs of UmberStyle 0.23.0. React 19.3 - Vite 8,
TypeScript, no CSS files, no hand-written `style` attribute.

## Run

It installs the published `@umber-style/*` 0.23.0 packages from npm, as an app does: it is not part of the
pnpm workspace of this repository. In this folder:

```sh
npm install
npm run dev
```

`npm run typecheck` checks the types (`tsc --noEmit`, strict, the published declarations included:
`skipLibCheck` is off). A production build: `npm run build` (the type check first), then `npm run preview`.

## Layout

`index.html` (the `themeScript()` text and one unlayered rule), `src/setup.ts` (`configure`), `src/theme.ts` (the themes,
registered once with `Register`, which types `theme` in every style function), `src/ui.tsx`, `src/App.tsx`, and one file per group in `src/sections/`.

## Sections

Styled: basics; variants and `shouldForwardProp`; extending and `as`; selectors, queries and states;
`StyleSheet` and the `style` prop; `css`, `cx` and templates; `Global` and `keyframes`; themes; tokens and
units; live values; right to left; cascade layers.

Motion: easings and the JavaScript maths; `animation()`; `transition()` and `on()`; `on('enter')` and
`stagger()`; scroll-driven; reduced motion; live motion and drivers; listeners and effects; push sidebar and
collapse; sequences, `scrollTo` and `smoothScroll`.

## Not shown, and why

- Server rendering (`ThemeScript`, `extractPageStyles`, server components, hydration): needs a server.
  `index.html` carries the text of `themeScript()` instead.
- React Native and `react-hybrid` (`useLayoutTransition`, `useScrollProgress`, `useTimelineProgress`): native
  platforms only, or no effect on the web.
- Vue bindings and composables: needs Vue.
- A second engine or cache (`createStyle`, `CacheProvider`): this page uses the default style.
- `observeInView` (for an iframe or shadow root of your own) and `startManualClock` (for tests).

## Notes

- `[style]` attributes on the page are only the engine's live values (`--show-value-*` variables).
- In development React logs "Encountered a script tag while rendering React component". It comes from the
  themed panel with a `switchKey`: the provider renders its inline theme script, which a client render does not
  run. The panel still restores its stored choice after mount.
- Scroll-driven sections and `on('enter')` were run in Chromium only.
- With "reduce motion" set on the system, animations land on their end state.
