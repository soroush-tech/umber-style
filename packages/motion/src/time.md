# time.ts

## What it does

The one rule the builders share about a time: a number is milliseconds, a string is CSS text and is
written as given (a token such as `var(--x)`, or `1s`). The engine reads a number in `animationDuration`,
`animationDelay`, `transitionDuration` and `transitionDelay` the same way, so a builder that returns
the number and one that writes a list or a shorthand agree.

```mermaid
flowchart LR
  time{"typeof time"} -->|number| ms["<n>ms"]
  time -->|string| as["as given"]
```
