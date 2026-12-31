# report.ts

## What it does

Makes the one report of a run from its recordings: drops the warm-up, summarizes each recording, compares the
arms of each scenario, and writes it as text for the screen and as one line of JSON for the log.

```mermaid
flowchart TD
  results["recordings of the plan"] --> warm{"round 0?"}
  warm -->|"yes"| drop["dropped"]
  warm -->|"no"| scen["by scenario and arm, sorted by round"]
  scen --> cmp["compare each metric"]
  cmp --> fault{"higher in the engine arm of the fault scenario?"}
  fault -->|"some metric"| shows["the report names them"]
  fault -->|"none"| distrust["NOT SHOWN: do not trust the run"]
  cmp --> text["formatReport"]
  cmp --> line["reportLine: UMBER_FRAMES + JSON"]
```

## Decisions

- The reasons a run is not a result (a development build, the web target, Expo Go, a quick check) are written
  into the report, so that its numbers cannot be passed on without them.
- In the line of JSON a metric is an array, `[alone, engine, difference, spread, verdict]`, in the order of
  `metrics`: Android cuts a line of its log at about 4000 characters.
