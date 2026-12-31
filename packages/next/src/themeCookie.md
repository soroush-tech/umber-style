# themeCookie.ts

Build: both. The `themeCookie` of `@umber-style/next/cookie`.

## What it does

Gives the plugin of `@umber-style/server/cookie` without its `readThemeChoices`.

## Why it exists

Under the App Router the providers get the choices from `StyleRegistry`, which sends what the server components
read. A plugin that read `<html>` in the browser would hydrate with choices that the server render may not have
had: with no `StyleRegistry` it had none.

```mermaid
flowchart LR
  server["themeCookie of @umber-style/server/cookie"] --> drop["without readThemeChoices"]
  drop --> plugin["writes the cookies, gives no choices"]
```

- So `themeAttributes` writes no `data-umber-choices` in an app with this plugin alone.
