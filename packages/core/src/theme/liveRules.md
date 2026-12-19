# liveRules.ts

## What it does

The state about live values that every copy of the core in a program shares, and the few functions that
read and change it: which values are declared (by the name of their variable) and what puts an element in
and out of their writes (`LiveHandle`), which names were read where the engine cannot see the element
before their value was declared (`unseen`), how many values were ever made (`made`), and whether a styled
component is reading now (`attached`). `liveValue.ts` declares a value into it; `liveClass.ts` finds the
handles of the names a class reads.

## Why it exists

A value is written on the elements that read it (`liveValue.md`). Which elements those are is known to a
binding (a styled component's element), and which values an element reads is known to the cache (the
style it registered for the class). The two meet by the name of the variable, so there is a registry from
a name to the handle of the declared value. It is shared state, not module state: the core of a binding and
the core of motion can be two copies, and a handle declared by one must be found by the other.

## The logic

```mermaid
flowchart TD
  made["createLiveValue / createLiveText"] --> count["made++: until it is above 0, no class is searched for a value"]
  declare["declareLiveValue"] --> unseen{"takeUnseen(name)?"}
  unseen -->|yes| rooted["the value starts rooted"]
  unseen -->|no| hold
  rooted --> hold["holdLiveHandle(name, handle): in handles; the returned function takes it out only if it is still the one there"]
  root["rootLiveName(name)"] --> has{"a handle for the name?"}
  has -->|yes| sync["handle.root(): the value is rooted, its :root rule brought up to date"]
  has -->|no| add["unseen.add(name): when it is declared it starts rooted"]
  begin["beginAttached / endAttached"] --> flag["attached counts the stretches of a styled component's read: a style given to the cache then roots nothing"]
```

## The data

- `handles`: name of the variable -> `{ attach, detach, root }`. A name is one value; a value declared
  again under the same name (a remount) replaces the handle, and the old one's unregister does not remove
  the new one.
- `unseen`: names only, never values, so it holds no element or value alive. It is filled only where there is
  a document (the callers guard that), so a server does not grow it.
- `made`, `attached`: counters.

## Limits

- The state is per program, not per cache: two caches with one prefix would share names, as their rules do.
