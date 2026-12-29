# nativeEasing.ts

## What it does

Gives the UI thread of React Native the easing curves of the web. `sampleEasing(easing)` runs `evaluate`
(the one the web's tests and `animate` use) at 257 equal steps of time, on the JavaScript thread, and
`createEasingWorklet(easing)` makes the function a timing animation takes, `(t) => progress`, which reads
that table. `createLayoutEasing(easing)` makes the one of a layout transition (`nativeLayout.ts`).

## Why a table

The animation library runs its animations on the UI thread, and a function it runs there must be a worklet
that the Babel plugin of the library has compiled. `evaluate` is not one: it reaches `fromCss`, the
physics curves and half the package, and marking all of that would put a directive in every file of the
engine and make the engine depend on a plugin that no web build has. The table keeps `evaluate` as the one
source of the maths (a spring, a bounce, a bezier and `steps()` all come from it, so they are the curves of
the web) and puts only a few lines on the UI thread: `readEasingTable` is the only worklet, a clamp and a
straight line between two samples.

## What it costs and what it loses

- **The table is made when the animation starts**, 257 calls of `evaluate` (a physics curve is solved on
  each call): fine for one animation, and `useAnimate` makes one table for each `animate` call. A hot
  loop of animations would cache by easing text; nothing asks for that yet.
- **A line between samples is not the curve.** For a bezier, a spring or a bounce the error is below
  0.001 of the progress (the tests hold it under 0.01 for a spring that overshoots). A `steps()` easing
  ramps over one table step (1/256 of the duration) where it should jump; a duration of a few hundred
  milliseconds makes that one frame or less.
- **Overshoot is kept.** `readEasingTable` clamps the time, not the answer, as `evaluate` does.

## A layout transition on the web build

The web build of a React Native app has no UI thread to run the function on for a layout transition: the
library writes a CSS animation, and reads the easing as data (#353). Its web path takes a value that has
`factory` and `bezier` (`[x1, y1, x2, y2]`) and writes `cubic-bezier()`. So for a cubic bezier (a
description, `cubic-bezier()` text or a CSS keyword of one) `createLayoutEasing` adds both to the function,
with x clamped to 0..1 as `toCss` clamps it. Both are set as the function is made, because
`react-native-worklets` closes a worklet to new properties once it has copied it in development.

- **It stays a function.** A timing animation calls `factory` only on an easing that is an object, so a
  phone runs the sampled curve as before, and the copy of a worklet on the UI thread has neither property.
- **The names are the library's own,** read by its web path and not its documented API: checked in 4.9.0.
- **One check is skipped.** In development the library does not test that an easing with `factory` is a
  worklet. This one is compiled by the library's Babel plugin, as `createEasingWorklet`'s is.
- **Every other easing** has no form there: `steps()`, `linear()` stops and the physics curves are handed
  over as they are, and run linear on the web build.

```mermaid
flowchart LR
  easing["easing: description or CSS text"] --> js["sampleEasing: evaluate at 257 steps (JS thread)"]
  js --> table["table of numbers, copied to the UI thread with the worklet"]
  table --> read["readEasingTable(table, t): clamp t, straight line between two samples (UI thread)"]
  read --> timing["withTiming easing: (t) => progress"]
  timing --> layout{"for a layout transition, a cubic bezier?"}
  layout -->|"yes"| carried["the same function with bezier and factory: the web path writes cubic-bezier()"]
  layout -->|"no"| plain["the function alone: linear on the web build"]
```
