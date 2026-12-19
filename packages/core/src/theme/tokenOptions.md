# tokenOptions.ts

## What it does

Reads the deprecated `rawKeys`, `lengthKeys` and `timeKeys` options of the engine in one place each, and puts
`rawKeys` back into options that are passed on. `readUnitKeys(options)` returns `{ lengthKeys, timeKeys }`
through `LegacyUnitKeys`, a type without the `@deprecated` tag (the public `TokenOptions` and `EngineOptions`
keep it, so users still see it). `readAsIsKeys(options)` returns the top-level keys that stay real values; `toLegacyKeys(keys)` is
the object to spread into options that go on to another engine. `isSameTokenOptions(first, second)` tells whether
two sets of token options are the same objects (compared member by member with `===`, `timeKeys` included), which
lets the engines of one family share the tokens of a theme.

## Why it exists

`rawKeys` is deprecated (the same as the mode `asIs`) but works until 1.0. A read of a deprecated member
anywhere in the engine is a warning of the checker, so the engine reads it here only, through
`LegacyTokenOptions`, a type that describes the incoming options without the `@deprecated` tag. Everything
else uses the result, named `asIsKeys`. The file is its own module so that `index.ts`, which re-exports
`tokens.ts` whole, does not make the two functions public.

## The logic

```mermaid
flowchart TD
  opts["options given to an engine or to createTokens"] --> read["readAsIsKeys: options as LegacyTokenOptions, .rawKeys"]
  read --> use["asIsKeys: createTokens (default breakpoints, components), the token signature, isSameTokenOptions (which lives in this file)"]
  read --> back["toLegacyKeys(asIsKeys): spread into the token options and the options of withCache"]
```

## Decisions

- It is not folded into `modes` as a `asIs` entry: an exact entry beats a `*` pattern of one length, so a
  `modes` pattern `*` would stop winning over `rawKeys` on a top-level key, which it always did.

## Limits

- The key list is passed on by identity, not copied: `isSameTokenOptions` compares it with `===`.
