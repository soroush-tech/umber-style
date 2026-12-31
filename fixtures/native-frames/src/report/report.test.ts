import { createPlan } from './plan'
import {
  createReport,
  formatReport,
  LINE_PREFIX,
  reportLine,
  type Result,
  type RunInfo,
} from './report'
import { METRICS } from './stats'

const info: RunInfo = {
  platform: 'android 16',
  device: 'a phone',
  refreshHz: 60,
  rounds: 2,
  duration: 4000,
  versions: { react: '19.3.0', 'react-native': '0.88.2' },
  notAResult: [],
}

const smooth = [16.7, 16.7, 16.7]

/** A run in which the engine arm of the fault scenario stalls and mounts, and nothing else differs. */
function run(scenarios: string[], rounds = 2): Result[] {
  return createPlan(scenarios, rounds).map((step) => {
    const isFaulty = step.scenario === 'fault' && step.arm === 'engine'
    return {
      ...step,
      recording: {
        intervals: isFaulty ? [...smooth, 200] : [...smooth, 16.7],
        mounts: isFaulty ? 150 : 0,
      },
    }
  })
}

describe('createReport', () => {
  it('shows the fault and reads the equal arms as noise', () => {
    const report = createReport(info, run(['loop', 'fault']))
    expect(report.faultShownBy).toEqual(['overBudget', 'missed', 'longest', 'p95', 'mounts'])
    expect(report.scenarios.map(({ scenario }) => scenario)).toEqual(['loop', 'fault'])
    expect(METRICS.map((metric) => report.scenarios[0].metrics[metric].verdict)).toEqual(
      METRICS.map(() => '=')
    )
  })

  it('drops the warm-up', () => {
    const results = run(['loop'])
    for (const result of results) {
      if (result.round === 0) result.recording = { intervals: [999], mounts: 999 }
    }
    expect(createReport(info, results).scenarios[0].metrics.longest.alone).toBe(16.7)
  })

  it('pairs the rounds whatever order the recordings are in', () => {
    const results: Result[] = run(['loop']).map((result) => ({
      ...result,
      recording: {
        intervals: smooth,
        mounts: result.round * 10 + (result.arm === 'engine' ? 1 : 0),
      },
    }))
    const { mounts } = createReport(info, results.reverse()).scenarios[0].metrics
    expect(mounts).toMatchObject({ difference: 1, spread: 0 })
  })

  it('has no fault to show when the fault did not run', () => {
    expect(createReport(info, run(['loop'])).faultShownBy).toBeNull()
  })
})

describe('formatReport', () => {
  it('writes the run, the fault and each metric', () => {
    const text = formatReport(createReport(info, run(['loop', 'fault'])))
    expect(text).toContain('android 16, a phone, 60 Hz')
    expect(text).toContain('react 19.3.0, react-native 0.88.2')
    expect(text).toContain('Fault: shows in overBudget, missed, longest, p95, mounts.')
    expect(text).toContain('loop: alone -> engine (difference +- spread)')
    expect(text).toContain('  mounts: 0 -> 150 (150 +- 0) engine higher')
    expect(text).toContain('  frames: 4 -> 4 (0 +- 0) noise')
    expect(text).not.toContain('NOT A RESULT')
  })

  it('says when the fault does not show, when it did not run and why a run does not count', () => {
    const same: Result[] = run(['fault']).map((result) => ({
      ...result,
      recording: { intervals: smooth, mounts: 0 },
    }))
    expect(formatReport(createReport(info, same))).toContain('Fault: NOT SHOWN')
    const notCounted = { ...info, notAResult: ['a development build'] }
    const text = formatReport(createReport(notCounted, run(['loop'])))
    expect(text).toContain('Fault: not run.')
    expect(text).toContain('NOT A RESULT: a development build')
  })

  it('says when the engine is lower', () => {
    const results = run(['loop']).map((result) => ({
      ...result,
      recording: { intervals: smooth, mounts: result.arm === 'alone' ? 2 : 0 },
    }))
    expect(formatReport(createReport(info, results))).toContain('engine lower')
  })
})

describe('reportLine', () => {
  it('is one line of JSON that the log of Android does not cut', () => {
    const scenarios = ['loop', 'transition', 'list', 'layout', 'busy', 'fault']
    const results = createPlan(scenarios, 6).map((step, index) => ({
      ...step,
      recording: { intervals: [16.666667, 100 + index / 7], mounts: 1000 + index },
    }))
    const line = reportLine(createReport(info, results))
    expect(line.startsWith(LINE_PREFIX)).toBe(true)
    expect(line).not.toContain('\n')
    expect(line.length).toBeLessThan(4000)
    const read = JSON.parse(line.slice(LINE_PREFIX.length))
    expect(read.metrics).toEqual(METRICS)
    expect(Object.keys(read.scenarios)).toEqual(scenarios)
    expect(read.scenarios.loop).toHaveLength(METRICS.length)
  })
})
