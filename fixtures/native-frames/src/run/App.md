# App.tsx

## What it does

The one screen of the app: runs the plan, records each step, and shows the report, which it also writes to
the log. It can play one arm of one scenario alone, for the tools of the platform.

```mermaid
flowchart TD
  run["Run or Quick check"] --> cal["read the refresh rate from 1.5 s with one animated box"]
  cal --> step["for each step of the plan"]
  step --> clear["clear the stage"]
  clear --> mount["mount the arm, wait 700 ms"]
  mount --> record["record the frames, count the mounts"]
  record --> more{"more steps?"}
  more -->|"yes"| step
  more -->|"no"| report["report on screen, one line in the log"]
```

## Decisions

- The stage is cleared between steps, so every recording starts from a fresh mount.
- The wait after a mount keeps the cost of the mount out of the numbers. What a scenario mounts later (the
  rows of the list, the fault) is in them.
- The text on the screen changes between recordings only.
- What depends on where the app is built (the clipboard, Expo Go, the installed versions) comes in as `Host`
  from `device/index.tsx`, so that this folder needs nothing the workspace does not have.
