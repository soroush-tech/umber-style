# `fixtures/easing.json`

The easing port's oracle: what `packages/studio-core/src/easing` computed, recorded while it was
still the only implementation.

## What is in it

Seventy-five cases - all 36 curve presets, 10 springs, 6 bounces, 7 wiggles and 5 overshoots, plus
the 11 hand-written CSS easings `packages/studio-agent/src/easing.e2e.ts` covers - each with:

- the `Easing` itself, as JSON, which is also what pins the **wire shape** these types deserialise
  from;
- the CSS `toCss` wrote for it, compared as text;
- its progress at 101 evenly spaced times.

`crates/animate/src/easing_spec.rs` asserts all three.

## Why it exists

The TypeScript easing is being deleted, and the Rust replacing it is a transcription rather than a
reimplementation. A port that is merely _close_ would silently change every curve in every document
already authored - a spring that settles a frame sooner, a bezier off in the third decimal. Nothing
in the system would report it.

So the values were recorded **before** anything was deleted, and the Rust is pinned to them to
1e-9. The two implementations evaluate the same closed forms in the same order, so that is not a
tolerance so much as slack for the last bit.

## How it was generated

By a throwaway vitest case importing `evaluate`, `toCss`, `fromCss` and the five preset arrays from
`packages/studio-core/src/easing`, on `feat/animate`, before any of them were touched.

**It is not regenerable once that TypeScript is gone**, which is the point - regenerating it from
the Rust would make it agree with itself. Treat it as a recorded measurement, not as build output.

## What it does not cover

Chrome. The fixture proves the Rust matches the TypeScript; `easing.e2e.ts` proves the result
matches what Chrome actually animates, to 0.5% over ten sample times. Both are needed: this one
would happily pin a shared mistake.
