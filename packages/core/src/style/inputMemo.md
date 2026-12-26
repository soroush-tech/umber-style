# inputMemo.ts

## What it does

`createInputMemo(options)` makes the memo of one styled component: a small list of calls, each with what
the call read (the props, by key and value), the theme it was made for, and what it gave. A binding asks
`recall(props, theme)` first; on a miss it runs the style functions through `record(props, theme, compute)`,
where `compute` receives `watch`, a wrapper that it puts around the argument of the functions. There is no
global memo: each component makes its own, and the engine's styler (`../engine/engineStyler.ts`, the web)
and React Native's `styled` (`packages/react-native/src/styled/styleMemo.ts`) are the two callers. It is
off unless the engine option `hasInputMemo` or the component's `inputMemo` turns it on (opt-in since 0.21.0: a function that reads all its props caches nothing, and the tracking then costs a little, #254). Its result type is
the caller's: on the web the class names of the render, on React Native what the functions returned.

## Why it exists

A style function is called on every render, and what it returns is merged, compiled and hashed to a class
name before the cache finds the class it already has. Nothing in the engine was keyed by the input of the
function. The content memo (`hasStyleMemo`, `../cache/contentMemo.ts`) is keyed by the output: it saves the
compile and the name, but the function, the merge and the walk of the result still run. This one is keyed by
what the function read, so for an input it has seen nothing runs at all. It is right only for a function of its props and the theme, which is why the development check below exists, and
why `inputMemo: false` is the way out for a function that is not (GitHub #254).

## The logic

```mermaid
flowchart TD
  stopped{"record: stopped?"} -->|"yes"| plain["compute with watch giving the argument back: nothing is read or kept"]
  start["recall(props, theme)"] --> dev{"onStale given? (development)"}
  dev -->|"yes"| miss["undefined: the caller runs record"]
  dev -->|"no"| find["the entry used last, else the first entry, with the same theme and the same value for every key it read (Object.is)"]
  find -->|"none"| miss
  find -->|"found"| valid{"isValid(result)?"}
  valid -->|"no"| drop["the entry leaves; undefined"]
  valid -->|"yes"| hit["the entry notes the new use count; its result"]
  miss --> record["record(props, theme, compute)"]
  record --> stopped
  stopped -->|"no"| run["compute(watch): the functions read the watched argument"]
  run --> reads{"what did they read?"}
  reads -->|"has, ownKeys or a descriptor: the props as a whole"| skip["the result is returned, nothing is kept"]
  reads -->|"a prop that is an object or a function"| skip
  reads -->|"props that are primitives, and the theme"| keep["an entry: keys, values, theme, result, use count; at the limit it takes the place of the one with the lowest count"]
  record --> verify{"onStale given and an entry matched?"}
  verify -->|"the result is not the same as the kept one"| stale["the first time only: onStale(names of the props this call read) - the function read something besides its props and the theme"]
  verify -->|"same"| keep
```

## The data

- An entry is `{ keys, values, theme, result, usedAt }`: the keys read, the values they had (primitives only), the
  theme as the caller gave it (compared by identity, so a theme view is part of the input), the result,
  and the count of its last use.
- `watch(argument)` is a `Proxy` over the argument of the functions. Its `get` notes each key once, with the
  value it returned; the key `theme` is not noted, because the theme is compared as given. Its `has`,
  `ownKeys` and `getOwnPropertyDescriptor` make the call unmemoisable: a spread, `Object.keys` and `in` read
  what they did not name, so there is no set of keys to compare.
- The list holds `limit` entries (default 8, the variants of a component: `tone` 0 to 4, a size, a state), in no
  order. The memo counts its uses (a hit, or a new entry), and each entry holds the count of its last one: a
  hit writes the new count and moves nothing, and a new entry in a full list takes the place of the one with
  the lowest count, found by a scan on that miss only.
- The entry that answered or was kept last is asked before the scan, so the same input again is one
  comparison wherever its entry is in the list. It is forgotten when its entry leaves: a result that no longer
  stands, or the memo stopping; a new entry that takes a place is itself the one used last.
- The scan stops at the first entry that matches. A function of its props and the theme alone reads the same
  keys for the same values, so it never leaves two entries that match the same props; which of two answers for
  a function that reads something else is not defined, as its result already is not.

## When it stops

A memo whose inputs never repeat, or that is given more variants in turn than it keeps, answers no call and
still pays for the proxy, the reads and an entry on each (in jsdom, 48 elements of 48 variants re-rendered:
about 1.2x the time of the memo off, #296). So it counts the calls in a row that no kept entry answered, and
at twice `limit` (16 by default) it stops: its entries are dropped, and `record` gives `compute` a `watch`
that returns the argument as it is.

- A hit puts the count back to nothing. In development, where no hit is returned, a kept entry that matched
  is the hit.
- A call that could not be kept (the props as a whole, an object prop), or whose kept result was no longer
  valid, counts too.
- Twice `limit`, not `limit`: a component whose 8 variants are all new, on its first render or under a new
  theme, misses 8 times in a row and must go on.
- It does not start again. Stopping changes no result, only that the functions run on every call, as with the
  memo off; trying again after a while would need a second count for a case that has not been seen.

## What it guarantees

- A result is returned from the memo only when every prop its functions read has the same value (`Object.is`)
  and the theme is the same object; a prop they did not read does not count. The values are primitives, so
  nothing that is changed inside an object can hide behind an equal identity.
- A call that reads the props as a whole, or an object or function prop, is run every time, and stores nothing.
- A call that throws stores nothing and the error is the caller's.
- `isValid` is asked at each hit: on the web a class that the cache no longer has (a held class that was released)
  is not answered, the entry leaves and the class is made again.
- It never calls a style function itself, and knows nothing of classes, themes or frameworks: what is given
  to it is the props and an opaque theme.

## What it does not guarantee

A function that reads something besides its props and the theme (a module variable, a clock, a store) is
not seen: its changes do not change the input. In development (`onStale`) the memo never answers; it
runs `compute` again for an input it kept and calls `onStale` when `isSame` (default `Object.is`) says the
result differs, which finds such a function once the same input has come again after what it reads besides has
changed. Production does not check.

`onStale` is called the first time only, so each component is reported once, and it gets the names of the
props that call read, so that the function is found: the caller adds the name of the component. The names
are joined there, on the path of the report alone; `recall`, the hit, is not touched by any of it.

## Decisions

- One memo for each component, not one for the engine: the key is small (the props that component's
  functions read), the limit is per component, and a component that is never rendered again costs nothing.
- The memo is in the core and the callers are thin, so that the web and React Native share the key and the
  proxy; the result and the validity are the caller's.
- The wrapper is made only on a miss, and a hit calls no function and builds no argument.
- A use count on the entry, not a list kept in order: a hit that moved its entry cost 88 ns for one input and 155 ns for
  8 inputs in turn, and 53 and 91 ns without the move (`styler-lookup.bench.ts` in the sandbox, #319).
- Rejected: a hook in each binding (a ref of the last props), which costs a hook on every render, holds one
  entry for each instance, and has to be written again for each framework.
- Rejected: comparing in development by running the function and trusting the memo's answer: the answer
  would hide the very mistake the check is for, so development runs the function and only compares.
