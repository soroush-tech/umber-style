# timeline.ts

## What it does

The timelines of scroll-driven animation, as text and as style objects: `scroll()` and `view()` make
the anonymous timelines that `animation({ timeline })` takes, and `viewTimeline`, `scrollTimeline` and
`timelineScope` return the style that names a timeline, puts it on its element, or scopes it to an
ancestor. It also holds the two checks the builders share: a timeline name and a range value.

## The model

Everything here is **plain CSS text or a plain object**. Nothing is registered, nothing is memoised, and
nothing needs an engine: the object is spread into a style and the engine writes it like any other
property.

- **The defaults are left out**, as the design studio's writer leaves them: `scroll()` is
  `scroll(nearest block)` and `view()` is `view(block auto)`; `scroll(root y)`, `scroll(y)`,
  `view(x 10px auto)`. The named-timeline styles write only the longhands that differ.
- **A name is a dashed identifier**: `--` and then letters, digits, `-` or `_`. It is typed as
  `` `--${string}` `` and checked at run time (`TypeError`), so a value from a variable or from
  plain JavaScript cannot put text such as `--a; color: red` into a rule.
- **A range end is `normal`, a percentage, or a named range and a percentage** (`cover 10%`). The
  names are the six of a view timeline. A bare name (`cover`) is not accepted: the studio always writes
  the percentage, and the type says so. The range is written as the two longhands, never the shorthand.
- Not here, because CSS cannot hold them: `endDelay`, `iterationStart`, `playbackRate`, tangents.

```mermaid
flowchart LR
  opts["options"] --> scrollview["scroll(), view()"] --> text["timeline text"] --> anim["animation({ timeline })"]
  name["--name"] --> check{"dashed identifier?"}
  check -->|no| err["TypeError"]
  check -->|yes| styles["viewTimeline, scrollTimeline, timelineScope"] --> obj["style object"]
  range["range value"] --> rcheck{"normal, N%, or name N%?"}
  rcheck -->|no| err
  rcheck -->|yes| anim
```
