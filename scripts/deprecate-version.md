# deprecate-version.mjs

## What it does

`pnpm deprecate-version <version> "<message>"` deprecates that one version in every publishable package
that has it, with the same message, through `runDeprecations` of `npm-deprecate.mjs` (the listing,
npm's one-time code, `npm deprecate`). A package without that version, or whose copy is deprecated
already, is left alone and listed. `--dry-run` lists and stops.

## Why it exists

`deprecate-alpha.mjs` deprecates alphas once their release is out, and nothing else. A prerelease that
a later one supersedes, such as `0.9.1-rc.0` (its `Register` gave a union theme that a library's build
loses, replaced before 0.9.1), or a release with a known defect, needs one version deprecated in every
package of the family at once. Every publishable package carries the same version
(`pnpm check:versions`), so one version names one release of the whole family.

## The logic

```mermaid
flowchart TD
  input["version and message from the command line"] --> valid{"version is X.Y.Z or X.Y.Z-channel.N, message given?"}
  valid -->|no| usage["print the usage, exit 1"]
  valid -->|yes| safe{"message has no quote, backslash, dollar or backtick?"}
  safe -->|no| refuse["exit 1"]
  safe -->|yes| names["publishable names"]
  names --> fetch["fetch each packument"]
  fetch --> has{"has the version?"}
  has -->|no| absent["left alone: not on npm"]
  has -->|yes| already{"deprecated already?"}
  already -->|yes| skip["left alone: deprecated already"]
  already -->|no| todo["to deprecate"]
  todo --> run["runDeprecations: list, then one code, npm deprecate one at a time"]
```

## What it guarantees

- Only a version that matches `VERSION`, a message that `isSafeMessage` accepts, a name that matches
  `NAME` and a code that matches `OTP` reach the shell.
- A second run picks up what the first left: a deprecated copy is skipped.
- With `--dry-run` nothing is changed and no prompt is made.

## Decisions

- One version for the whole family, not one package: the packages are released together.
- The message is the caller's: it says why and what to use instead.

## Limits

- It cannot undeprecate: `npm deprecate <spec> ""` by hand does.
- It has no test file; it needs the network and an npm login.
