import type { Step } from './plan'
import {
  compare,
  FLOORS,
  METRICS,
  summarize,
  type Comparison,
  type Metric,
  type Recording,
} from './stats'

export type Result = Step & { recording: Recording }

export interface RunInfo {
  platform: string
  device: string
  refreshHz: number
  rounds: number
  /** Milliseconds of one recording. */
  duration: number
  versions: Record<string, string>
  /** Why the numbers of this run are not a result; empty for a run that counts. */
  notAResult: string[]
}

export interface ScenarioReport {
  scenario: string
  metrics: Record<Metric, Comparison>
}

export interface Report extends RunInfo {
  scenarios: ScenarioReport[]
  /** The metrics of the fault scenario that are higher in the arm with the fault; null if it did not run. */
  faultShownBy: Metric[] | null
}

/** The scenario whose engine arm has the fault put in on purpose. */
export const FAULT_SCENARIO = 'fault'

/** What the line in the log starts with. */
export const LINE_PREFIX = 'UMBER_FRAMES '

/** The metrics in which a fault can show as a higher number. */
const FAULT_METRICS: readonly Metric[] = ['overBudget', 'missed', 'longest', 'p95', 'mounts']

export function createReport(info: RunInfo, results: readonly Result[]): Report {
  const measured = results.filter(({ round }) => round > 0)
  const names = [...new Set(measured.map(({ scenario }) => scenario))]
  const scenarios = names.map((scenario) => {
    const statsOf = (arm: Step['arm']) =>
      measured
        .filter((result) => result.scenario === scenario && result.arm === arm)
        .sort((a, b) => a.round - b.round)
        .map(({ recording }) => summarize(recording, info.refreshHz))
    const alone = statsOf('alone')
    const engine = statsOf('engine')
    const metrics = Object.fromEntries(
      METRICS.map((metric) => [
        metric,
        compare(
          alone.map((stats) => stats[metric]),
          engine.map((stats) => stats[metric]),
          FLOORS[metric]
        ),
      ])
    ) as Record<Metric, Comparison>
    return { scenario, metrics }
  })
  const fault = scenarios.find(({ scenario }) => scenario === FAULT_SCENARIO)
  return {
    ...info,
    scenarios,
    faultShownBy: fault
      ? FAULT_METRICS.filter((metric) => fault.metrics[metric].verdict === '+')
      : null,
  }
}

const round = (value: number) => Math.round(value * 100) / 100

const VERDICTS = { '+': 'engine higher', '-': 'engine lower', '=': 'noise' }

function faultText({ faultShownBy }: Report): string {
  if (faultShownBy === null) return 'Fault: not run.'
  if (faultShownBy.length === 0) return 'Fault: NOT SHOWN, so do not trust this run.'
  return `Fault: shows in ${faultShownBy.join(', ')}.`
}

/** The report as text, for the screen and for copying. */
export function formatReport(report: Report): string {
  const lines = [
    'UmberStyle frames',
    `${report.platform}, ${report.device}, ${report.refreshHz} Hz`,
    `${report.rounds} rounds of ${report.duration} ms after a warm-up`,
    Object.entries(report.versions)
      .map(([name, version]) => `${name} ${version}`)
      .join(', '),
    ...report.notAResult.map((reason) => `NOT A RESULT: ${reason}`),
    faultText(report),
  ]
  for (const { scenario, metrics } of report.scenarios) {
    lines.push('', `${scenario}: alone -> engine (difference +- spread)`)
    for (const metric of METRICS) {
      const { alone, engine, difference, spread, verdict } = metrics[metric]
      lines.push(
        `  ${metric}: ${round(alone)} -> ${round(engine)} (${round(difference)} +- ${round(spread)}) ${VERDICTS[verdict]}`
      )
    }
  }
  return lines.join('\n')
}

/**
 * The report as one line of JSON. A metric is `[alone, engine, difference, spread, verdict]`: Android cuts
 * a line of its log at about 4000 characters, so names are not repeated.
 */
export function reportLine(report: Report): string {
  const scenarios = Object.fromEntries(
    report.scenarios.map(({ scenario, metrics }) => [
      scenario,
      METRICS.map((metric) => {
        const { alone, engine, difference, spread, verdict } = metrics[metric]
        return [round(alone), round(engine), round(difference), round(spread), verdict]
      }),
    ])
  )
  return LINE_PREFIX + JSON.stringify({ ...report, metrics: METRICS, scenarios })
}
