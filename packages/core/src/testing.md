# testing.ts

## What it does

The `@umber-style/core/testing` entry: `resetForTests()`, which forgets the options `configure` was given and
unbinds every default style, and has every cache forget its root theme, so that the next `configure` and the next use start from nothing.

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
  unbind --> switch["themeSwitch.clear()"]
  switch --> epoch["markReset(): every cache forgets its root theme and theme sets at its next use (cache/resetEpoch.md)"]
```

## What it guarantees

- After it, `configure` is accepted again, and a default style binds again at its first use with the options
  then held. A definition made before it (`styled(...)(...)`) is made again for the new binding.
- The record beside the options goes with them (`readConfigurationUse`), so `useLayoutTransition` finds no
  animation driver afterwards, from `configure` or from an earlier `createStyle`, until one is given again.
- It forgets the names that the theme switches hold (`themeSwitch.clear()`), so a test does not meet the choice of the one before.
- A cache that the test holds across it (made with `createCache` and given to `configure` again) has no root theme or theme set afterwards, in its page and, where its sheet can remove a rule, in its sheet: a page rendered after the reset with no root provider holds no `:root` rule of the test before. The cache forgets them lazily, the next time it inserts a root, marks a variable or extracts a page.
- It throws where `process.env.NODE_ENV` is `production`: it is not an API of an app.

## Decisions

- A separate entry, not an export of the root: a production bundle that never imports `/testing` holds none
  of it, and no app can call it by accident.
- The registry is not cleared (the copies list, the keyframes names, the caches): the configuration is, and the root state of the caches (a counter that each cache compares, not a list of caches, which would keep them alive).
- Classes, global rules, held classes and theme classes are not cleared: a class is named by its content, so one a test left is the same rule the next test would write.

## Limits

- It does not clear the classes or global rules of a cache: a test that needs an empty cache makes its own (`createCache`).
- It does not clear the page: a server stamp that a render left in `document` (`<meta name="css-options">`) still makes the next unconfigured engine throw, so remove it first.
