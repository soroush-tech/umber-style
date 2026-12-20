# noStyledInRender.ts

## What it does

`no-styled-in-render` reports a call of `styled(...)`, `styled.x(...)`, `css(...)`, `keyframes(...)` or
`StyleSheet.create(...)` (from UmberStyle, as a call or as a template) made inside a function component or
a hook. Each render makes a new component, or a new class, there. The report is at the call, with the
name: "`css` inside a component or a hook makes a new component or class on each render; move it to module
scope (or into useMemo)." In `recommended` and `strict`, and in the oxlint preset.

## Why it exists

A `styled` call in a render is a new component on each render: React unmounts the old one and mounts the
new one, and the DOM and the state under it go. A `css`, `keyframes` or `StyleSheet.create` there hashes and
looks up again each time. All of them belong at module scope, where they run once.

```mermaid
flowchart TD
  callNode["call or tagged template"] --> maker{"styled, css, keyframes, StyleSheet.create from UmberStyle?"}
  maker -->|no| skip["skipped"]
  maker -->|yes| wait["kept until the end of the file"]
  wait --> up["climb the functions around it"]
  up --> memo{"callback of useMemo?"}
  memo -->|yes| allowed["allowed: made once, on purpose"]
  memo -->|no| kind{"hook (use + Capital), or Capital that returns JSX?"}
  kind -->|yes| report["report the call"]
  kind -->|no| up
```

## Decisions

- **Judged at the end of the file.** A function returns its JSX after the call, so which functions return
  JSX is known only once the file is read (`Program:exit`).
- **Any function up the chain counts.** A `css` in a handler inside a component runs on each call of the
  handler: reported too.
- **`useMemo` is the one exception**, and only when the call is inside its callback: it is deliberate
  memoisation. `useCallback` is not: its callback makes the class at each call.
- A function of another name (`makeStyles`, an unnamed callback) is not a component or a hook: not reported.
- No fix: moving a call out of a component needs the values it closes over to become arguments or
  `useStyleValue`, and that is a decision for the author.
