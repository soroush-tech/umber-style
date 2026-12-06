# fixtures

The oracles the easing and timing code of this package is pinned to. They are not shipped (`files` is
`["dist"]`) and are copied unchanged: a failing case means the port differs from the reference, and
the port is what gets fixed, never the fixture.

| File              | What it is                                                                                              | Where it comes from                                                                                           |
| ----------------- | ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `easing.json`     | 75 easings, each with its CSS and its progress at 101 times (`easing.md` says how it was recorded)      | `crates/animate/fixtures/` of the design studio repository, commit `ac5292a2487a3a2d98096f3ec9cf59bb783a834b` |
| `easing.md`       | How `easing.json` was recorded                                                                          | the same folder and commit                                                                                    |
| `timing.json`     | What Chrome's `getComputedTiming()` reported for 20 timings at 20 local times each                      | the same folder and commit                                                                                    |
| `timing.md`       | How `timing.json` was read                                                                              | the same folder and commit                                                                                    |
| `linear-css.json` | 126 cases of `{ name, easing, css }`: the studio's `toCss` output, byte for byte                        | made by `gen.mjs` from the studio's built crate (`design-studio` at `feat/bootstrap`, commit `06616080`)      |
| `gen.mjs`         | The script that made `linear-css.json`; it needs the studio's wasm build, so it is a record, not a step | the same                                                                                                      |

`gen.mjs` is the one file not byte for byte: it was only run through the formatter of this repository.

## The rule

The code matches these files exactly. If a case fails, find the difference with the reference
implementation (the Rust crate `crates/animate` of the studio); do not change the code or the fixture
to fit a wrong result. If the reference and a fixture disagree, stop and report the case.
