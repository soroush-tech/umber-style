export type Arm = 'alone' | 'engine'

export interface Step {
  scenario: string
  arm: Arm
  /** 0 is the warm-up, which the report drops. */
  round: number
}

/**
 * The recordings of a run, in order: one warm-up round, then `rounds` measured ones. In a round each
 * scenario is played twice, one arm right after the other, and the arm that goes first changes with each
 * round, so that a device that gets warm or busy does not count against one arm.
 */
export function createPlan(scenarios: readonly string[], rounds: number): Step[] {
  const steps: Step[] = []
  for (let round = 0; round <= rounds; round += 1) {
    const arms: Arm[] = round % 2 === 0 ? ['engine', 'alone'] : ['alone', 'engine']
    for (const scenario of scenarios) {
      for (const arm of arms) steps.push({ scenario, arm, round })
    }
  }
  return steps
}
