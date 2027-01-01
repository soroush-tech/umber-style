# index.server.tsx

Build: `react-server`. The entry `@umber-style/next` in server components.

## What it does

`StyleRegistry` renders the client one, and gives it the choices that `readThemeChoices` noted for this
request.

```mermaid
flowchart TD
  render["StyleRegistry in a server layout"] --> read{"choices noted in this request?"}
  read -->|no| plain["the client StyleRegistry with its props"]
  read -->|yes| given["the client StyleRegistry with its props and choices"]
  given --> root["ChoicesRoot above every provider"]
```

## Decisions

- **It imports `./index`, which is `'use client'`, and never bundles it**: the build leaves the import, so the
  client half stays a client reference (`pnpm smoke:packed` checks the built files).
- **With nothing read it passes its props as they are**, so the payload of an app without theme cookies is
  unchanged.
- **`choices` is no prop of the public type.** Only this file gives it.
