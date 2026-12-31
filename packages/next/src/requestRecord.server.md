# requestRecord.server.ts

Build: `react-server`.

## What it does

`readRequestRecord()` gives one object for each request of server components, with `cache` of React.
`readThemeChoices` notes in it what it read, and the server build of `StyleRegistry` reads it.

```mermaid
flowchart LR
  layout["root layout: await readThemeChoices()"] --> record["the record of this request"]
  record --> registry["StyleRegistry, rendered after"]
```

## Decisions

- **Per request, no flag for the program.** A flag set when `themeCookie` is configured would hold for every
  route of the server process, also a route whose root layout never imports the set-up module, which would then
  render for each request, or fail its build under `cacheComponents`.
- **A file of its own**, external to both builds that import it, so that there is one `cache` function.

## Limits

- Order decides: what renders before the read gets nothing.
