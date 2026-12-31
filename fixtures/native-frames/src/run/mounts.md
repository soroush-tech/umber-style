# mounts.ts

## What it does

Counts the mounts of the items of the scenarios, the same way in both arms. A recording reads how far the
count moved: a view that is mounted again is seen here even where the device is fast enough to drop no frame.

```mermaid
flowchart LR
  item["an item mounts"] --> count["count + 1"] --> read["readMounts before and after a recording"]
```
