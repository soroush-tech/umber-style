# resetEpoch.ts

## What it does

Keeps one counter, in the state every copy of the core shares, of how many times `resetForTests` ran.
`markReset()` adds one; `readResetCount()` reads it.

## Why it exists

A test can hold a cache across `resetForTests()` (it made the cache itself and gives it to `configure` again).
That cache holds the root theme that a provider of an earlier test declared, and the next test's page would
carry it. The registry of caches is a weak map by document, which cannot be walked, and a list of every cache
would keep each one alive. A counter needs neither: each cache remembers the count it last saw, and when it
differs it forgets its root state before it uses it (`forgetRoots` in `writeRules.ts`).

```mermaid
flowchart TD
  reset["resetForTests()"] --> mark["markReset(): count + 1"]
  use["a cache is asked to insert a root, mark a variable or extract a page"] --> same{"count is the one it saw?"}
  same -->|yes| go["go on"]
  same -->|no| forget["forgetRoots(): root, theme sets, their rules"] --> go
```

## Decisions

- Lazy, not pushed: a cache that nobody uses after the reset does nothing, and no cache is kept alive by this file.
- Only the root state is forgotten (see `writeRules.md`).
