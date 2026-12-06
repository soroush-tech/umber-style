# inView.ts

## What it does

The observer behind the fallback of `on('enter')`: it sets `data-umber-in-view` on an element when it
enters the viewport, which is what starts the paused animation of the fallback (`trigger.ts`).

## The model

- **Registered selectors, not elements.** The rule's selector (`.m-abc`) is what is known when the engine
  writes it. The observer matches the page against the registered selectors: elements already there
  when it starts, and, through a `MutationObserver` on the document, every node added later and the
  matches inside it.
- **It starts itself.** `enterTrigger()` makes the value of `animation-trigger` a marked value with a
  handler, as `dir()` does. The core asks the handler for its declaration when the rule is written;
  the handler registers the selector and returns the declaration. On the first registration, in
  a browser (`document` exists), the observers start; a later one scans again for its selector. On the
  server nothing is registered into an observer: the rule is written and that is all, which is the
  only thing a server has to do.
- **Once or repeated, per selector.** The value carries `repeat`. Not repeated: the element is let go
  after its first entry (the attribute stays). Repeated: the attribute is removed when it leaves, and
  its CSS animations are set back to the start (`currentTime = 0`), because an animation that is
  paused again holds its progress, and the next entry would resume instead of play. A transition on the
  same element has no animation name and is left alone. This is the fallback's behaviour: the native
  trigger plays backwards on exit and the fallback restarts, which `docs` lists as a limit.
- **One shared state.** One `IntersectionObserver` and one `MutationObserver` for the page.
  `observeInView(root)` starts them for a root of your own and returns what stops them; a second call
  while running changes nothing. `resetInView()` forgets everything, for tests.
- An empty list of selectors is never matched: `matches('')` throws in a browser.

```mermaid
flowchart TD
  rule["engine writes the rule"] --> h["handler: register(selector, repeat)"]
  h --> d{"document exists?"}
  d -->|no, server| out["declaration only"]
  d -->|yes| s{"observer running?"}
  s -->|no| start["start both observers, scan the document"]
  s -->|yes| scan["scan for the new selector"]
  start --> out
  scan --> out
  mut["node added"] --> m{"matches a selector?"} -->|yes| watch["observe it"]
  io["entry"] --> i{"intersecting?"}
  i -->|yes| set["set data-umber-in-view"] --> r{"repeat?"}
  r -->|no| un["unobserve"]
  i -->|no| rem["remove the attribute, rewind its animations"]
```
