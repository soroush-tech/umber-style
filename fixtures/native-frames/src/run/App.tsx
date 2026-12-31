import { useState } from 'react'
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { createPlan, type Step } from '../report/plan'
import { createReport, formatReport, reportLine, type Result } from '../report/report'
import { refreshRate } from '../report/stats'
import { scenarios } from '../scenarios'
import { AloneTile } from '../scenarios/tiles'
import { readMounts } from './mounts'
import { theme } from './theme'
import { useRecorder } from './useRecorder'

/** What the app takes from where it is built: see `device/index.tsx`. */
export interface Host {
  copy: (text: string) => void
  versions: Record<string, string>
  /** Why a run of this build is not a result; empty for a release build of its own. */
  notAResult: string[]
}

const RUNS = {
  full: { rounds: 6, duration: 4000 },
  quick: { rounds: 2, duration: 2000 },
}

/** Milliseconds a scenario plays before it is recorded, so that its mount is not in the numbers. */
const SETTLE = 700

const wait = (time: number) => new Promise((done) => setTimeout(done, time))

function deviceName(): string {
  // The web target has no constants; iOS names no brand and no model in them.
  const constants = (Platform.constants ?? {}) as { Brand?: string; Model?: string }
  return [constants.Brand, constants.Model].filter(Boolean).join(' ') || 'device not named'
}

export function App({ host }: { host: Host }) {
  const record = useRecorder()
  const [step, setStep] = useState<Step | 'calibration' | null>(null)
  const [status, setStatus] = useState('Close other apps, unplug if you can, then run.')
  const [report, setReport] = useState<string | null>(null)
  const [isRunning, setIsRunning] = useState(false)

  async function run(mode: keyof typeof RUNS) {
    const { rounds, duration } = RUNS[mode]
    setIsRunning(true)
    setReport(null)
    setStep('calibration')
    setStatus('Reading the refresh rate')
    await wait(SETTLE)
    const refreshHz = refreshRate(await record(1500))

    const plan = createPlan(Object.keys(scenarios), rounds)
    const results: Result[] = []
    for (const [index, next] of plan.entries()) {
      setStep(null)
      await wait(100)
      setStep(next)
      setStatus(`${index + 1} of ${plan.length}: ${next.scenario}, ${next.arm}`)
      await wait(SETTLE)
      const before = readMounts()
      const intervals = await record(duration)
      results.push({ ...next, recording: { intervals, mounts: readMounts() - before } })
    }
    setStep(null)

    const made = createReport(
      {
        platform: `${Platform.OS} ${Platform.Version ?? ''}`.trim(),
        device: deviceName(),
        refreshHz,
        rounds,
        duration,
        versions: host.versions,
        notAResult:
          mode === 'quick'
            ? [...host.notAResult, 'a quick check, not a full run']
            : host.notAResult,
      },
      results
    )
    const text = formatReport(made)
    // The one line that a computer on a cable reads.
    console.log(reportLine(made))
    setReport(text)
    setStatus('Done')
    setIsRunning(false)
  }

  function play(next: Step | null) {
    setStep(next)
    setStatus(next ? `Playing ${next.scenario}, ${next.arm}` : 'Stopped')
  }

  const Stage =
    step === null ? null : step === 'calibration' ? AloneTile : scenarios[step.scenario][step.arm]

  return (
    <View style={styles.screen}>
      <Text style={styles.status}>{status}</Text>
      {!isRunning && (
        <View style={styles.row}>
          <Button title="Run" onPress={() => run('full')} />
          <Button title="Quick check" onPress={() => run('quick')} />
          {report !== null && <Button title="Copy report" onPress={() => host.copy(report)} />}
        </View>
      )}
      {!isRunning && (
        // One arm alone, for as long as the platform's own tools need.
        <View style={styles.row}>
          {Object.keys(scenarios).map((scenario) =>
            (['alone', 'engine'] as const).map((arm) => (
              <Button
                key={`${scenario} ${arm}`}
                title={`${scenario} ${arm}`}
                onPress={() => play({ scenario, arm, round: 0 })}
              />
            ))
          )}
          {step !== null && <Button title="Stop" onPress={() => play(null)} />}
        </View>
      )}
      <View style={styles.stage}>
        {Stage && <Stage />}
        {report !== null && step === null && (
          <ScrollView>
            <Text selectable style={styles.report}>
              {report}
            </Text>
          </ScrollView>
        )}
      </View>
    </View>
  )
}

function Button({ title, onPress }: { title: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" style={styles.button} onPress={onPress}>
      <Text style={styles.status}>{title}</Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, padding: 16, paddingTop: 48, backgroundColor: theme.palette.bg },
  status: { color: theme.palette.text },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  button: { borderWidth: 1, borderColor: theme.palette.muted, borderRadius: 8, padding: 12 },
  stage: { flex: 1, marginTop: 12, overflow: 'hidden' },
  report: { color: theme.palette.text, fontSize: 12 },
})
