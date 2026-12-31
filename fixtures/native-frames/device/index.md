# index.tsx

## What it does

The entry of the app on a device: what `src/` may not import, since the workspace does not have it, is read
here and passed to `App`.

```mermaid
flowchart LR
  why["development build, web, Expo Go"] --> host["host.notAResult"]
  clip["clipboard"] --> host
  versions["versions.json"] --> host
  host --> app["App, with the screen kept awake"]
```
