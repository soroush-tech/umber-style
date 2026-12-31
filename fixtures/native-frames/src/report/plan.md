# plan.ts

## What it does

Gives the order of the recordings of a run: a warm-up round, then the measured rounds.

```mermaid
flowchart LR
  warm["round 0: warm-up, dropped by the report"] --> round["each measured round"]
  round --> scen["each scenario in turn"]
  scen --> arms["both arms, one right after the other"]
  arms --> flip["the arm that goes first changes with each round"]
```

The arms of a pair are adjacent, so that heat and the load of the device are about the same for both, and
with an even number of rounds each arm goes first in half of them. The scenarios are inside the round, not
the rounds inside the scenario, so that a slow drift of the device is spread over every scenario.
