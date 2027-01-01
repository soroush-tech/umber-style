# Right to left on React Native

Two pages that show what `rtl()`, `keep()`, `dir()` and `Direction` do to every style that has a side and to every kind of animation,
in an app that is left to right and in one that is right to left. Expo SDK 58, TypeScript.

## Run

It installs the published `@umber-style/*` packages from npm, as an app does: it is not part of the
pnpm workspace of this repository. In this folder:

```sh
npm install
npm start
```

Scan the QR code with Expo Go (the same network). In a second terminal, for the same app right to left as
a whole:

```sh
npm run start:rtl
```

Then "Force app to right to left" opens that one. Expo Go sets the direction of an app from its
configuration each time it opens it, so a call of `I18nManager.forceRTL` does not last there; `app.config.js`
writes it for each of the two. `npm run typecheck` checks the types.

## What to do

- **Direction** goes from no `Direction` to right to left, to left to right, and around.
- **Move** and **Jump** change the live values, with an animation and without.
- Every blue shape and every word must end inside its red ring. UmberStyle places the shape; plain React
  Native draws the ring.
- The pairs at the end cannot be measured: both of a pair must look the same.
- At the top is what the app measured by itself: each box, in each way to give a style, in each direction.

**Animations** opens the second page, and **Styles** goes back. There, **Play** starts the animations again and
moves what has a transition to its other end. Each must end inside its ring, in each direction. With reduced
motion on in the settings of the phone they end at once.

With `keep()` or `dir()` a box may be outside its grey track: `translateX: keep(30)` moves to the right in
both directions, and in right to left the box starts at the right edge.

## Layout

`App.tsx` (the screen and the buttons), `Area.tsx` (an area in one direction, and a test with its ring),
`cases.ts` (every style and its place in each direction), `elements.tsx` (the components of the cases),
`EveryStyle.tsx`, `LiveTests.tsx` and `Looks.tsx` (what is on the screen), `StyleCheck.tsx` (the measuring),
`Animations.tsx` (the second page) and `motionElements.tsx` (its components), `setup.ts` (`configure` with `rtl()` and the driver of live values).

See [Right to left](https://github.com/soroush-tech/umber-style/blob/main/docs/right-to-left.md).
