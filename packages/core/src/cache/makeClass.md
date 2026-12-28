# makeClass.ts

## What it does

`createClassMaker(state, writer)` makes what turns the values given to `css`, `cssIn` and `cssWith`
into a class: it sorts the values (`classValues.ts`), merges the styles, compiles them for `&`, names the
class from the layer, the label and the rules (`nameClass`), registers it and has its rules written once
(`registerClass`, over `insertClass` of `writeRules.ts`). It keeps two memos: the merges of class names alone
(`findMerge`, `rememberMerge`), and, with `hasStyleMemo`, the class of a merged style by its contents
(`cssContents`, `cssWithMemo`). `prepareClass` and `compileClass` serve the held classes and the entries.

## Why it exists

This is the hot path of the engine: a styled component asks for its class on every render. Every step that
can be skipped for a call seen before is skipped, and the order of the steps is the order of the diagram.

## The logic

```mermaid
flowchart TD
  invoked["css, cssIn, cssWith(values)"] --> memoOn{"the memo of the cache on now, no development checks?"}
  memoOn -->|no| entry
  memoOn -->|yes| objects{"every value a style object?"}
  objects -->|no| entry
  objects -->|yes| contents["cssContents: merge, find the class by contents (contentMemo.ts), else compile, name, remember"]
  contents --> reg
  entry["cssWith"] --> names{"no development checks, and every value a class string?"}
  names -->|yes| memo{"a merge of these names remembered, each name with the same style, its class written?"}
  memo -->|yes| again["registerClass; return what it returned"]
  memo -->|no| sort
  names -->|no| sort["sortClassValues (classValues.ts): styles, raw class names, entries; a handle is a TypeError"]
  sort --> sole{"one entry only, and no 'after'?"}
  sole -->|yes| use["entry.use(layer): its class, written if new"]
  sole -->|no| prep["prepareClass: merge styles, compile to rules for '&', name = prefix-label-hash"]
  prep -.->|"a composing value in the merged style"| fin["with carries, what it carries is merged in front (carryStyles.ts); finishStyle(merged) is compiled; its mark and values go into the hash; merged is registered"]
  prep --> empty{"no rules?"}
  empty -->|yes| raw["return the raw class names"]
  empty -->|no| reg["registerClass: registered.set(name, merged)"]
  reg --> seen{"name already in insertedIds, and no development checks?"}
  seen -->|yes| ret["return raw names and name"]
  seen -->|no| comp["compileClass: development value checks, then rules for '.name'"]
  comp --> once["insertClass: the animations it uses, then its rules once, in the layer"]
  once --> ret
```

## The data

- `merges` (on `WrittenAs`): the merges of class names alone, keyed by layer, label, `after` and the names
  joined; each entry holds the names, the style each had in `registered` then, the merged style, the class and
  what `cssWith` returned. It is checked by identity: a name whose style was set again (a hit, a held class
  written again) or removed makes the entry stale, and it is made again. At most `MERGE_LIMIT` (1000) entries;
  the oldest leaves first. Measured: about 450 KB for 1000 entries, the same after 10,000 distinct merges of
  10,000 classes (measured with `--expose-gc` on the build, for issue 10).
- Class name: `prefix-label-hash` with the suffix after it, or `prefix-hash` with no label (the prefix is never
  empty), joined as one string with no list made for the parts; the hash is of the rules, plus the layer when it is
  `overrides` and layers are on, plus `after`, plus the mark and values of the composing values of the merged style
  (`../style/composing.md`). The label is `toLabelPart(readLabel(merged))` (`../text/cssName.ts`):
  `a-z`, `A-Z`, `0-9`, `_` and `-` are kept, white space at its ends is trimmed and every other code point
  becomes `-`, so a class name never needs an escape (a space would split the class attribute, a `.` or `:`
  would change the selector). `nameClass` is the one place every class name passes; with the development
  checks a label that is written differently is warned about once, with the label as the user wrote it.

## What it guarantees

- The same style gives the same class; a class made in two layers or after two classes is two classes.
- A remembered merge gives what merging again would give: the same names, each with the same style object,
  merge to the same class, and nothing is remembered with the development checks on.
- A handle of a sheet made from a function of the theme among the values is a `TypeError`: no theme is known
  there (`../sheet/themedEntry.md`).
- The class name is made from rules compiled without vendor prefixes (`naming`), so the name is the same with
  or without them.

## Decisions

- A class that is written already is not compiled for its selector again: those rules are made only to be
  written, and `insertClass` writes nothing for a written class. With the development checks they still are,
  because `compileClass` checks the values first (a class a server sent is checked there too). This took a hit
  of a small style from 1.64 to 1.30 us and of the large one from 21.4 to 13.5 us (host, one process; with the
  serializer's changes 0.93 and 7.7 us).
- The merges of class names alone are remembered (`merges`), because a merge redid the merge, both compiles
  and the hash on every call: two classes went from 3.5 to 0.4 us, five from 6.8 to 0.6 us. Only class
  strings are remembered, never a style object, which code may change between two calls; and an entry is
  trusted only while each name still has the very style object it had, so a name made again, removed or
  registered for the first time makes the merge again. Rejected: a memo by the identity of a style object (a
  hit in 0.03 us instead of 0.9): it would keep the class of an object that was changed after its first use,
  which today gives a new class; that is a change of behaviour, not made.
- With `hasStyleMemo` (off by default) a call of style objects alone finds its class by the contents of the
  merged style and is not compiled or hashed; it is merged and registered as every call is, so the class, the
  rules, `registered` and the sheet are what the full path leaves (`contentMemo.md`, with the cases it guards
  against). The compilers choose `cssWithMemo` or `cssWith` at each call, by the setting of the cache
  (`setStyleMemo`, `cache.md`): with it off the path is the one before the memo, after that one check.
- `registered` is set again on every call, also on a hit: two styles with the same rules can differ in what
  writes no rule (an empty nested object, a function value), and a later merge of the class name reads the
  style of the last call. Keeping the first one would be faster and is not done.

## Limits

- Only class strings are remembered as merges: a call with a style object or a sheet entry among its values
  takes the full path each time (or the memo of contents, with `hasStyleMemo`, for style objects alone).

---

# Held classes (inside `createClassMaker`)

### What it does

The same factory makes `cssHeld`, the class of a plain style object that a
component is given from outside. The class is written now, as `cssWith` writes it, and the elements that use
it count themselves through `hold`; when the count falls to zero the class is removed after one macrotask,
so a value that changes leaves no class behind.

### Why it exists

A style object given in `style` that changes on every render (an animated value) would write a class for each
value and keep them all. A held class lives only while elements use it. The removal is the part that needs
the sheet's places of rules, the page's rules and a timer, so it has a file of its own.

### The logic

```mermaid
stateDiagram-v2
  [*] --> Written: writeHeld, rules inserted
  Written --> Waiting: scheduleRelease, setTimeout 0
  Waiting --> Held: hold() counts an element
  Held --> Waiting: last release, count 0
  Waiting --> Removed: flushReleases and count is 0
  Removed --> [*]: rules deleted, class forgotten
  Written --> Permanent: cssWith or an entry makes it later
```

`cssHeld` returns a permanent class, with no `hold`, when the values are one sheet entry given alone or the
sheet cannot remove; otherwise it prepares the class (`prepareClass` of `makeClass.ts`) and writes it with
`writeHeld`, or finds its entry in `held`.

### The data

`HeldEntry` (`cacheState.ts`): `count`, `indexes` (where each rule this cache wrote is in the sheet), `pageRules`
(how many rules a server render left for the class, when it did) and `hold`, the same function while the class
lives, so that a binding can compare it. `releasing` is the set of classes waiting for removal.

### What it guarantees

- A class that a server render left on the page is taken over: it is not removed before it was held, and at
  the last release its rules are deleted from the page, unless they cannot all be found there (then they
  stay).
- A class that is registered and not held is permanent, and so is every class when the sheet has no `remove`.
- A class that `cssWith` or an entry makes later becomes permanent: it leaves `held`.
- `hold` writes the class again when it was removed before an element held it.

### Decisions

- A held class is removed after one macrotask, so a class let go and held again in the same task (a commit, a
  value that comes straight back) stays.
- The sheet decides removal: without `remove` every class is permanent.

### Limits

- Rules of the page that cannot all be found (the browser kept another number of rules than the text holds)
  stay, and the class is permanent.

---

# Entries (inside `createClassMaker`)

### What it does

The same factory makes `createEntry` and `adoptEntry`. `createEntry(style, written)`
makes the entry of a style: the class it has for each role (`components`, `overrides`) is worked out now, from
the merged style, and its rule is written when the entry is first used. `adoptEntry(entry, written)` gives
this cache's entry for one that another cache made: the entry itself when this cache made it, or when no
cache did (it is only a name), else an entry of this cache for the same style, made once for each entry.

### Why it exists

A sheet is made of entries that exist before any element renders, so nothing may be written when an entry is
made. And an entry may be given to a cache that did not make it (a sheet under a cache provider), where the
rule has to be written in that cache and not in the one that made the entry.

### The logic

```mermaid
flowchart TD
  create["createEntry(style, written)"] --> merge["merge, compile for '&' as the name is made"]
  merge --> make["createSheetEntry(class of the components role, source)"]
  make --> remember["entries.set(class, entry): findEntry"]
  use["entry.use(role)"] --> name["the class of the role, made once"]
  name --> need{"a name, not registered?"}
  need -->|yes| write["registered.set; insertClass(compileClass(...))"]
  need -->|no| ret["the name"]
  write --> ret
  adopt["adoptEntry(entry, written)"] --> own{"no source, or this cache made it?"}
  own -->|yes| same["the entry"]
  own -->|no| known{"adopted before?"}
  known -->|yes| done["that entry"]
  known -->|no| mk["createEntry(source.style); remembered by the source"]
```

### The data

`adopted`: a `WeakMap` from the `EntrySource` that a cache gave its entry to the entry of this cache. The
source holds the style, the cache that made it, `use(role)` and `readStyles()`.

### What it guarantees

- Nothing is written when an entry is made, only when it is used.
- The class of an entry is permanent, also when the same style was held: using it takes the name out of `held`.
- `readStyles()` is the text of the style with the prefixed forms the class writes (the name was made without
  them).
- `source.cache` is the cache itself, also for a view made by `withStyleOptions`.

### Decisions

- The entry of another cache is made again here, from its style, rather than shared: the rule must be written
  in this cache's sheet, with this cache's prefix and layers.

### Limits

- An entry that no cache made (`createSheetEntry` with no source) has no style and cannot be adopted or merged.

## Live values

`registerClass` (every call, also a hit of the memos), `cssHeld` and the `use` of an entry give the style they
register to `rootLiveStyle` (`../theme/liveClass.ts`): every live value in it is recorded as read where the
engine cannot see the element, unless the call runs inside a styled component's read (`readAsAttached`, which
`engineStyler.ts` puts around its calls), whose element attaches to its values. It is one comparison until a
live value is made. The style is registered for every call, written or not, because a class first made by a
styled component and later used by a plain element has to root its values on that later call.
