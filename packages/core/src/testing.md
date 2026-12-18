# testing.ts

## What it does

The `@umber-style/core/testing` entry: `resetForTests()`, which forgets the options `configure` was given and
unbinds every default style, so that the next `configure` and the next use start from nothing.

## Why it exists

`configure` is once per program, and its options live in the registry that every copy of the packages shares
(`./engine/configuration.md`). A test file that configures its own theme, or a suite that makes several default styles,
would meet the options of the test before it. The bindings re-export this entry as `/testing`, so a test
imports it from the binding it tests.

## The logic

```mermaid
flowchart TD
  run["resetForTests()"] --> prod{"NODE_ENV is production?"}
  prod -->|yes| throw["throw"]
  prod -->|no| reset["resetConfiguration(): options = {}, not configured"]
  reset --> unbind["every default style that registered: replace() - it binds again at its next use"]
```

## What it guarantees

- After it, `configure` is accepted again, and a default style binds again at its first use with the options
  then held. A definition made before it (`styled(...)(...)`) is made again for the new binding.
- It forgets the names that the theme switches hold (`themeSwitch.clear()`), so a test does not meet the choice of the one before.
- It throws where `process.env.NODE_ENV` is `production`: it is not an API of an app.

## Decisions

- A separate entry, not an export of the root: a production bundle that never imports `/testing` holds none
  of it, and no app can call it by accident.
- The registry is not cleared (the copies list, the keyframes names, the caches): only the configuration is,
  which is what a test file needs to configure its own.

## Limits

- It does not clear a cache of rules: a test that needs an empty cache makes its own (`createCache`).
- It does not clear the page: a server stamp that a render left in `document` (`<meta name="css-options">`) still makes the next unconfigured engine throw, so remove it first.
