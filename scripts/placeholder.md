# placeholder.mjs

## What it does

`pnpm placeholder <name...> [--otp <code>] [--dry-run]` publishes the `0.0.0` placeholder of each
name that is free on npm. The logic is in `placeholder-lib.mjs` (so the tests can load it without
running a publish); `placeholder.mjs` reads the command line, calls it and sets the exit code.

## Why it exists

A package's first version on npm becomes `latest` whatever its tag, and the release workflow refuses
a prerelease for a package with no release on `latest` (`docs/releasing.md`). A new name needs a
real `0.0.0` first, published by hand; this script builds it the same way every time and keeps a
name that someone else owns from being touched.

## The logic

```mermaid
flowchart TD
  args["command line"] --> valid{"names given, each a valid npm name, code of 6-8 digits?"}
  valid -->|no| usage["print why, exit 1"]
  valid -->|yes| view["npm view name version"]
  view --> state{"answer"}
  state -->|"exit 0"| taken["skipped: taken, at that version"]
  state -->|"E404"| free["free: build temp folder"]
  state -->|"other error"| unknown["failed: could not check"]
  free --> dry{"--dry-run?"}
  dry -->|yes| pack["npm pack --dry-run folder"]
  dry -->|no| publish["npm publish folder --access public, with --otp"]
  pack --> clean["remove the folder"]
  publish --> clean
  clean --> summary["summary; exit 1 if any failed"]
  taken --> summary
  unknown --> summary
```

## What it guarantees

- Only a name that matches `NAME` and a code that matches `OTP` reach the shell.
- A taken name is never published to; the script names the version that holds it.
- A failed check (network, login) is a failure, not "taken": the name is not known to be free or not.
- The temporary folder is removed whether the publish worked or not.
- `--dry-run` runs no `npm publish`.
- The exit code is 1 when any name failed or the command line was unusable, otherwise 0.

## Decisions

- Every call to npm goes through an injected `run`, so the tests stub it, as `npm-deprecate.mjs`
  runs npm through the shell.
- The `LICENSE` is the one at the repository root: one copy for every placeholder.
- After a real publish of `@umber-style/*` names the script prints the trusted-publisher setup
  (organization, repository, workflow, environment): npm offers it only after the first publish and
  the release workflow cannot publish without it.

## Limits

- One code is used for every name; it lasts about 30 seconds, so a long list can need a second run
  (names already published are skipped as taken).
- It does not set up the trusted publisher.
- npm stages the first version of a new name and shows `0.0.0-stage` until it is approved, by itself or with
  `npm stage approve`. The script looks once after each publish and says `sent` where `0.0.0` is not there
  yet; it does not wait for it.
