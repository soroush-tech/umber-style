# cacheState.ts

## What it does

Declares the types of what the parts of a cache share: `CacheState` (the sheet the cache writes to, the maps
and sets that say what is written and what the page has, the pieces that change, the development checks,
the style options of the cache itself), and the entries it holds (`ThemeEntry`, `RootEntry`, `GlobalEntry`,
`HeldEntry`, `MergeMemo`, `WrittenAs`). It also holds the layer list `RULE_LAYERS` and `VARIABLE_START`.
`createCache` builds the state; this file makes none.

## Why it exists

`createCache` was one closure of over a thousand lines in which every function read the variables of the
others. Splitting it by what each part does needed those variables in one place that every part is given.
The state is a plain object: the parts destructure the maps they use once, when they are made, and read the
four fields that are assigned later (`state.root`, `state.pageRoots`, `state.propertyRules`,
`state.readArrived`) at the time of the call.

## The logic

The state is built in `createCache` (`cache.md`) in this order, which the diagram shows:

```mermaid
flowchart TD
  settings["the options as createCache read them"] --> warn{"hasDevChecks?"}
  warn -->|yes| warner["warnValue = createWarner(prefix)"]
  warn -->|no| nowarn["no warner"]
  warner --> sheet
  nowarn --> sheet["sheet: the one given, else createOwnSheet"]
  sheet --> check{"checks on, and a page?"}
  check -->|yes| later["checkLater: the check the caches of one prefix share, or one of its own"]
  check -->|no| nolater["no check"]
  settings --> repair["value repair: tokenValues, pendingValues, repairMemo, repairingMemos"]
  repair --> written["toWrittenAs: naming, plain and reported contexts, adopt, merges, contents"]
  written --> own["own = toWrittenAs(the cache style options)"]
  later --> state["CacheState"]
  nolater --> state
  own --> state
```

## The data

- `insertedIds`: what is written or found on the page (class names, the layer order, `@property` rules).
  `insertedRules`: id -> the rules written for it. `registered`: class name -> merged `StyleObject`.
  `animations`: class -> the animation names it uses. `afters`: props class -> its base class.
  `used` and `pinned`: the variables rules refer to, and those marked from outside the engine's own rules.
- `ThemeEntry`, `RootEntry`, `GlobalEntry` and `HeldEntry` keep, for each theme class, root theme, set of
  global rules and held class, what was written, where the rule sits in the sheet (so a rule can be replaced
  or removed), and counts.
- `WrittenAs`: the style options of one set (`hasColorFallbacks`, `hasValueRepair`, `hasVendorPrefixes`)
  with what the compiler is given for them, made once: `naming` (no prefixed form, so a class name is the
  same with or without them), `plain` (text nothing writes), `reported` (rules that are written: what value
  repair leaves is reported), `adopt`, `merges` and `contents`.
- `merges` (one for each set of style options): the merges of class names alone (`css(a, b)`, `cx`), keyed
  by layer, label, `after` and the names joined; at most `MERGE_LIMIT` (1000, in `makeClass.ts`) entries
  (`makeClass.md`). `contents` (one for each set, made only when the memo of the cache is on,
  `hasStyleMemo` or `setStyleMemo`, and without the development checks): the class of each merged style made of style objects alone (`contentMemo.md`). Those of the sets
  with value repair are in `repairingMemos`, and `registerValues` empties each of them: a class they hold
  was made with the declared values of then. Without value repair they keep their classes across
  `registerValues`. Both kinds of memo, of every set, are in `classMemos`, and `registerThemeSet` empties
  them when the set differs from the one before: the conditions of a class read it.
- `repairMemo` (one for the cache, shared by every set of style options through `plain`): the repaired text
  of each value that value repair was given, by the value, read and written only when nothing is told
  (`../style/repairValue.md`). `registerValues`, the one way the declared values of the tokens change, empties it. At
  most `REPAIR_MEMO_LIMIT` (10,000) values, then emptied.
- Layers: `theme`, `global`, `components`, `overrides`, from lowest to highest, named `<prefix>-<layer>`.

## What it guarantees

- The declared values of the tokens are read when value repair first needs one: a cache that repairs
  nothing never reads them.
- The memo of contents of a set of style options with value repair holds no class made before the last
  `registerValues`.

## Decisions

- With value repair the memo of contents is used too (it was not, up to 0.7.0), and is emptied, all of it, by
  `registerValues`: a repaired value reads the declared values of the tokens, which reach the cache only
  there, so a class remembered before was made with the values of then. The engine calls it once for each base
  theme, so the memo of a page that keeps its theme stays full. Rejected: keeping the declared values a class
  read with each entry, to empty only what changed; a change of base theme is rare, and the memo fills again
  from the next calls.
- `own` is made before the parts, with `adopt` calling the maker that is made after it, so that an entry can
  be adopted for any set of style options.

## Limits

- The state is shared by a cache and its views (`withStyleOptions`), never by two caches.

## Root sets

`RootTheme` is `{ blocks }`: one `RootBlock` per rule (selector, the at-rules it sits in, its declarations, its
color-scheme text). A root theme alone is one block, `:where(:root)`. `roots` holds every root theme and every
theme set given, by id; `root` is the one in the sheet; `sets` holds the theme sets of nested providers that
are in the sheet. A `RootEntry` keeps the places (`indexes`) of all its rules, and `isRendered`: whether only a
render declared it (never the app). The page that rendered a root theme has its style element in its markup,
so the CSS of a page holds a rendered root only when its markup carries it; a root the app declared is in every
page (`extractPage.md`).
