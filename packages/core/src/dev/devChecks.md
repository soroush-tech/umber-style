# devChecks.ts

## What it does

The development-time warning machinery. `isDevelopment()` and `isProduction()` read
`process.env.NODE_ENV`, `createWarner(prefix)` makes a function that warns once for each key, `createUnreadReporter(prefix)` one that reports with `console.error`, once for each property of each rule, a marked value that no plugin reads and that has no handler writing it, and
`createPageCheck(prefix, delay, page, interval)` makes the check of a page that schedules a run after the rules have
stopped arriving, at most once for each `interval`, looking at what changed and taking its time in slices; each call gives the rules just written and the reader of the labels of their classes, so
the caches of one prefix that write into one page can share it (`joinPageCheck` of `../cache/cacheRegistry.ts`).
`createDevChecker(prefix, delay, page, readLabel)` makes a check of its own, for one reader. `warnRenamedOption(prefix, options)` warns, in development, about an
options object that still has `hasRuleText`, the name of `speedy` before 0.3.0.

## Why it exists

The engine writes rules into a page while it renders, and some mistakes only show in the result: a class
used in the markup that has no rule in the sheet (`findMissingStyles`), and a declaration the browser does
not support (`findUnsupportedDeclarations`). Checking at each insertion would be noisy and slow, so the
checker waits for a burst to end, runs once, and never warns twice about one problem. A development check
must never make a page unusable (#224): on a large page whose components write a rule on almost every
frame, a check that re-armed after each burst and scanned the whole page each time took about 690 ms a
run, 5.5 s of an 8.6 s trace. So the check is incremental, throttled and sliced (below). The checks are for
development only. `../cache/cacheState.ts` builds the checker and the warner, `../engine/engineChecks.ts` builds its own warner,
`../state/sharedState.ts` and the React server files read `isDevelopment`, and `index.ts` exports `isDevelopment`.

## The logic

```mermaid
flowchart TD
  invoked["check(rules?, readLabel)"] --> sup{"browser can answer CSS.supports?"}
  sup -->|yes| keep["keep the rules written since the last run, with the rules of the same reader"]
  sup -->|no| skip["rules are not kept"]
  keep --> classes["note the classes of the prefix in the rules (inserted); the first call starts the MutationObserver, if there is one"]
  skip --> classes
  classes --> busy{"a run is going on?"}
  busy -->|yes| later["remember the call: one more run is armed when this one ends"]
  busy -->|no| timer{"a timer is waiting?"}
  timer -->|yes| nothing["do nothing, the run is already scheduled"]
  timer -->|no| set["setTimeout(run, max(delay, last start + interval - now))"]
  set --> run["run: take the rules kept, the changes, and empty them"]
  run --> first{"the first run, or no MutationObserver?"}
  first -->|yes| whole["scan the whole page"]
  first -->|no| part["scan the changed elements, what is under them, the elements of the classes inserted, html and body"]
  whole --> slice
  part --> slice["scanMissingStyles, element by element, in idle slices: warn each problem by its key"]
  slice --> more{"elements left?"}
  more -->|yes| idle["requestIdleCallback (setTimeout where there is none), go on there"]
  idle --> slice
  more -->|no| ask{"supports available?"}
  ask -->|no| done["end"]
  ask -->|yes| unsup["for each reader: findUnsupportedDeclarations(its rules, readLabel): warn each by 'declaration:message'"]
  unsup --> done
  warn["warn(key, message)"] --> seen{"key seen before?"}
  seen -->|yes| drop["nothing"]
  seen -->|no| log["console.warn('[prefix] message')"]
```

The timer is not restarted by later calls: the first call of a burst sets the delay (250 ms by default),
and the run takes every rule written until then.

### Incremental, throttled, sliced

- **Incremental.** The first run scans the whole page. The first call also starts a `MutationObserver` on
  `<html>` (child lists, subtree, `class` attributes only; one for each check, never disconnected, as
  nothing tells the check that no one asks any more). It keeps the elements that were added or whose
  class changed. A later run looks at those and what is under each of them (a variable is declared on a
  theme class and below it, so what is under a changed element can lose a value), at the elements that
  carry a class whose rule was just written (`inserted`, read from the text of the rules with
  `readClassNames`, so a rule that arrives for an element that is already there is checked against it),
  and at `<html>` and `<body>` (the global rules). An element that left the page is skipped.
  `takeRecords()` at the start of the run delivers what the observer holds, so a run never waits for a
  microtask. Where there is no `MutationObserver`, every run scans the whole page.
- **Throttled.** A run is armed `delay` after the first call of a burst, and no sooner than `interval`
  (2000 ms) after the start of the last run: a page that writes a rule on every frame gets one run
  for each interval. A call that comes while a run goes on is remembered and arms one more run when it
  ends.
- **Sliced.** `scanMissingStyles` is a generator that yields after each unit of work: a set-up step
  (a style sheet listed, 200 rules read) and then each element. A slice asks for its time before every
  unit (`while (hasTime())`, never a loop that runs once first): the idle deadline (`timeRemaining() > 1`)
  or, with no deadline (a timer, or a callback that came for its timeout), 8 ms. A slice that has no time
  left starts nothing and asks for the next one, so it exceeds its time by one unit at most (#250: the
  first slice used to read every rule and list every element, 605 ms, before it looked at the clock).
  It goes on in the next idle callback (a timer where `requestIdleCallback` does not exist; there the
  first slice runs in the timer that began the run). After a slice that had no time for a unit, each slice takes one unit whatever its
  deadline says, until one has time again (a deadline that is always out, as in a page with a fake clock, would stall the run
  otherwise), and the idle callback's timeout (1 s) gives the 8 ms budget, so a busy page still gets there. The unsupported declarations are checked when the elements
  are done, for the rules taken at the start of the run.
- The unsupported-declaration check was already incremental (the rules written since the last run).

`warnRenamedOption` warns once for each options object (a `WeakSet` of the objects warned about), so an
object that one function hands to another as it is gets one warning. Its message says what to write for the
value given (`hasRuleText: false` is `speedy: true`) and that the value is not read. Nothing is warned about
outside development, nor for `hasRuleText: undefined`.

```mermaid
flowchart TD
  renamed["warnRenamedOption(prefix, options)"] --> given{"hasRuleText given, object not warned, development?"}
  given -->|no| quiet["nothing"]
  given -->|yes| once["add the object to the set; console.warn with what to write instead"]
```

## What it guarantees

- A warning is written once for each key for the life of the warner, and always starts with `[prefix] `.
  The warner of a check shared by the caches of a page lives as long as the document, so a problem is told
  once on that page, whichever cache found it.
- The rules of a reader are asked about with that reader: the class of each cache is named with its label.
- Rules are kept only when `CSS.supports` can be asked; otherwise nothing accumulates.
- `isDevelopment()` is false and `isProduction()` is true where `process` does not exist.
- At module top level nothing touches a browser global (`document` appears only as the default of a
  parameter, read when the checker is made).

## Decisions

- Missing-style problems are deduplicated by `problem.key`; unsupported declarations by their message with
  a `declaration:` prefix, so the two kinds cannot collide.
- `process` is declared locally, so the core needs no type package for it (the comment in the code).
- A warning that only development gives is written in a branch whose condition starts with what
  `isDevelopment()` reads, written out: `typeof process !== 'undefined' && process.env != null &&
  process.env.NODE_ENV !== 'production' && isDevelopment()`. A bundler that writes `"production"` in place
  of `process.env.NODE_ENV` folds that to false and leaves out the branch, and the text and functions only
  it uses; a call of `isDevelopment()` alone is a call it cannot see into. The condition is true exactly
  when `isDevelopment()` is, and throws nowhere it would not (no `process`, no `env`). It is used by
  `warnRenamedOption` here, `registerCopy` of `../state/sharedState.ts`, `state()` of `../style/state.ts` and the default
  style of the React binding. Not done for the development checks (`hasDevChecks`, the engine's checks of
  results): `hasDevChecks: true` turns them on in any build, a production one too, so they are reachable
  there. Folding them the same way would leave about 4 KB gzipped out of a small React app, and would turn
  off what `hasDevChecks: true` asks for in a production build; that is a change of behaviour, not made.
- The unknown-environment answer differs by question: not development, and production.

## Limits

- The run takes the page at the time the checker was made, not at the time of the run.
- After the first run, a change that brings a problem to an element that did not change is not seen
  until it changes: a rule with no class of the engine (for a tag, say) that matches an old element and
  uses a variable it lacks. A theme class removed from an ancestor is seen, as what is under a changed
  element is looked at.
- A problem is told up to `interval` plus a few slices after it happens; an element that is added and
  removed between two runs is never looked at.
- The observer is never disconnected.
- Where the browser cannot be asked (no `CSS.supports`, or jsdom) unsupported declarations are not checked.
