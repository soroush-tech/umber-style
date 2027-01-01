# Right to left on the web

One page that shows what `rtl()`, `keep()`, `dir()` and `Direction` do to every style that has a side, on a
page that is left to right and on one that is right to left. React 19.3 - Vite 8, TypeScript, no hand-written
`style` attribute. The same on a phone: [React Native](../react-native-direction/README.md).

## Run

It installs the published `@umber-style/*` packages from npm, as an app does: it is not part of the
pnpm workspace of this repository. In this folder:

```sh
npm install
npm run dev
```

`npm run typecheck` checks the types. A production build: `npm run build`, then `npm run preview`.

## What to do

- **Direction** goes from no `Direction` to right to left, to left to right, and around.
- **Force page to right to left** sets `dir` of `<html>`.
- **Move** and **Jump** change the live values, in steps of a frame and at once.
- Every blue shape and every word must end inside its red ring. UmberStyle places the shape; an SVG draws the
  ring. The top of the page says how many are wrong, and the title of each that is wrong is red.
- The pairs at the end are not measured: both of a pair must look the same.

With `keep()` or `dir()` a box may be outside its grey track: `translateX(30px)` in `keep()` moves to the right
in both directions, and in right to left the box starts at the right edge.

## Layout

`src/App.tsx` (the buttons), `src/Area.tsx` (an area in one direction, and a test with its ring), `src/cases.ts`
(every style and its place in each direction), `src/EveryStyle.tsx`, `src/LiveTests.tsx` and `src/Looks.tsx`
(what is on the page), `src/measure.ts` (the measuring), `src/page.css` (the page and the models of the
pairs, in plain CSS), `src/setup.ts` (`configure` with `rtl()`).

See [Right to left](https://github.com/soroush-tech/umber-style/blob/main/docs/right-to-left.md).
