# useStyleValue.ts

Build: client (the server components build has `useStyleValue.server.ts`).

## What it does

`createUseStyleValue(readCache)` makes the hook `useStyleValue(initial, unit?)` of a style, where `initial`
is a number or a percentage as text (`'10%'`, the unit then read from it; see the core's `liveValue.md`): it returns
`[value, setValue]`, as `useState` does. `value` is a value of `packages/core/src/theme/liveValue.ts` of the core (in a style, the
reference to a CSS variable of the component's own); `setValue(next)` and `setValue((previous) => next)`
write that variable (on each styled element that reads it, see below) and render nothing; for a value made from a percentage they
also take `'40%'`, and a number keeps the unit. The value goes straight into a style (`{ left }`), which the
serializer writes as the reference, as `${left}` is. `../style/createStyle.ts` gives each style one,
over the engine's cache.

## Why it exists

A number that changes on every frame, given as a plain object in `style`, makes a class for each number and
a render for each change. The hook writes the class once (it reads the variable) and turns each change into
one declaration set in the style sheet. The value, the rule and the unit are the core's; this file is the
React lifecycle around them.

## The logic

```mermaid
flowchart TD
  hook["useStyleValue(initial, unit)"] --> id["useId: the name of the variable, hashed"]
  id --> pick{"a CacheProvider above?"}
  pick -->|yes| provided["its cache: its prefix names the variable"]
  pick -->|no| own["the engine's cache"]
  provided --> made
  own --> made["useState, made once: the value, the setter, mount"]
  made --> effect["useInsertionEffect(mount)"]
  effect --> declare["declareLiveValue with the number held now"]
  declare --> cleanup["on unmount: remove the rule, forget it"]
  setter["setValue(next or function)"] --> number["writeLiveValue: the new number"]
  number --> mounted{"a rule declared?"}
  mounted -->|yes| inPlace["rule.set(text): the variable on each attached element, and the rule on :root only if the value is rooted; no render"]
  mounted -->|no| later["nothing more: the next mount declares this number"]
```

## The data

`ValueState`: `value` (the core's value), `set` (the setter) and `mount` (declares the rule, and returns
what removes it), made once for the component by `useState`, so the setter is the same function for the
life of the component. The variable is `--<prefix>-value-<hash of the useId>`.

## What it guarantees

- The setter never calls a state setter: the component renders once for any number of calls
  (`useStyleValue.test.tsx`, and in Chromium `useStyleValue.browser.test.tsx`).
- The class that reads the value does not change when the number does: the reference is fixed.
- The rule exists while the component is mounted, with the number it holds then; it is removed on unmount.
  Under strict mode the second mount declares it again with the number set in between.
- A server render and the browser give the variable the same name (`useId`), so hydration keeps the class.
- Under a `CacheProvider` the variable is named after its cache's prefix and declared in its cache's
  document.

## Where the variable is written

`rule.set(text)` writes the variable on the elements that the value is attached to, through the CSSOM
(`element.style.setProperty`): a styled component whose class reads the value attaches its element to it with a ref
(`../styled/liveRef.ts`), after the commit that declared the rule (an insertion effect, so the rule is declared
before any ref is set). The rule on `:root` keeps the number it was declared with unless the value is read by
something the engine cannot see (a `css()` class on a plain element, `apply`, a global style); see the core's
`liveValue.md`. The hook itself does not know which: it declares the rule and sets.

## Decisions

- `useInsertionEffect`: the rule is there before layout effects and the browser's paint of the commit.
- The rule is declared at mount, not at the first call of the setter, so that a call never writes a rule.
- The first number is the fallback of the reference: a server render shows it, and needs no rule
  (`packages/core/src/theme/liveValue.md`).

## Limits

- The cache is read once, at the first render: a `CacheProvider` whose `value` changes later is not
  followed.
- Two roots of one page with the same `identifierPrefix` could name two variables alike.
- What renders from `value.get()` does not render again when the number changes: the value is not state.
