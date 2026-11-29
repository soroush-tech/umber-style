# npm-deprecate.mjs

## What it does

What `deprecate-alpha.mjs` and `deprecate-version.mjs` share:

- `readPublishableNames()`: the names of the packages under `packages/` that are not private.
- `fetchPackument(name)`: a package's registry document, `null` when it was never published.
- `isSafeMessage(message)`: whether a message can go to the shell as one argument.
- `runDeprecations(items, isDryRun)`: lists `{ spec, message }` items, then deprecates them one after
  another with npm's one-time code, asking for a new code when npm refuses one; exits the process.

## Why it exists

Both scripts read the same packages from the same registry and run `npm deprecate` the same way; they
differ only in which versions they pick and what they say. One copy of the shared part keeps the
validation of what reaches the shell in one place.

## The logic

```mermaid
flowchart TD
  items["runDeprecations(items, isDryRun)"] --> any{"any item?"}
  any -->|no| nothing["print 'Nothing to deprecate', exit 0"]
  any -->|yes| list["list each spec and message"]
  list --> dry{"isDryRun?"}
  dry -->|yes| stop["exit 0"]
  dry -->|no| ask["ask for a one-time code"]
  ask --> code{"6 to 8 digits, or empty?"}
  code -->|neither| ask
  code -->|empty| stopped["stop"]
  code -->|digits| run["npm deprecate the next item"]
  run --> accepted{"npm accepted?"}
  accepted -->|yes| more{"items left?"}
  more -->|yes| run
  more -->|no| fin["print the count, exit 0"]
  accepted -->|no| ask
  stopped --> exit1["fewer than all: exit 1, run it again"]
```

## What it guarantees

- Only a name that matches `NAME`, a message that matches `MESSAGE` (checked by the caller with
  `isSafeMessage`) and a code that matches `OTP` (6 to 8 digits) reach the shell.
- A package never published (404) has nothing to do; any other registry error throws.
- The process exits 0 when every item was deprecated or there was nothing to do, 1 when it stopped.

## Decisions

- The command goes through a shell so npm is found on every platform; the values are validated first.
- A code lasts about 30 seconds, so a refusal asks for a new one instead of failing.

## Limits

- A refusal for any reason other than an expired code is reported as such ("the code may have expired").
- It has no test file; it needs the network and an npm login.
