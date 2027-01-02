import { useStyleValue } from '@umber-style/react-native'
import Constants from 'expo-constants'
import { StatusBar } from 'expo-status-bar'
import { useState } from 'react'
import { I18nManager, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { withTiming } from 'react-native-reanimated'
import { Animations } from './Animations'
import type { AreaSide } from './Area'
import { EveryStyle } from './EveryStyle'
import { LiveTests } from './LiveTests'
import { Looks } from './Looks'
import { type CheckResult, StyleCheck } from './StyleCheck'

const NEXT: Record<AreaSide, AreaSide> = { app: 'rtl', rtl: 'ltr', ltr: 'app' }
const NAMES: Record<AreaSide, string> = {
  app: 'No Direction',
  rtl: 'Direction: right to left',
  ltr: 'Direction: left to right',
}
const FAR = 80
/** The ports of `npm start` and `npm run start:rtl`. */
const LTR_PORT = 8085
const RTL_PORT = 8086

/** Opens the same app from the other server: Expo Go takes the direction of the whole app from it. */
function openOtherDirection() {
  const host = Constants.expoConfig?.hostUri?.split(':')[0]
  const port = I18nManager.isRTL ? LTR_PORT : RTL_PORT
  if (host) void Linking.openURL(`exp://${host}:${port}`)
}

function Action({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable style={plain.button} onPress={onPress}>
      <Text style={plain.buttonText}>{label}</Text>
    </Pressable>
  )
}

function Result({ result }: { result?: CheckResult }) {
  if (!result?.isDone) return <Text style={plain.help}>Measuring...</Text>
  const { count, wrong } = result
  return (
    <Text style={[plain.help, wrong.length > 0 && plain.wrong]}>
      Measured: {wrong.length} wrong of {count}
      {wrong.slice(0, 5).map((line) => `\n${line}`)}
    </Text>
  )
}

export default function App() {
  const [side, setSide] = useState<AreaSide>('app')
  const [target, setTarget] = useState(0)
  const [result, setResult] = useState<CheckResult>()
  const [x, setX] = useStyleValue(0)
  const [page, setPage] = useState<'styles' | 'animations'>('styles')

  const go = (isAnimated: boolean) => {
    const next = target === 0 ? FAR : 0
    setTarget(next)
    setX(isAnimated ? withTiming(next, { duration: 600 }) : next)
  }

  return (
    <View style={plain.screen}>
      <StatusBar style="dark" />
      <StyleCheck onResult={setResult} />
      <Text style={plain.heading}>{NAMES[side]}</Text>
      <Text style={plain.help}>
        Whole app: {I18nManager.isRTL ? 'RIGHT TO LEFT' : 'left to right'}. Every blue shape must
        end inside its red ring.
      </Text>
      <Result result={result} />
      <View style={plain.actions}>
        {page === 'styles' && (
          <>
            <Action label="Move" onPress={() => go(true)} />
            <Action label="Jump" onPress={() => go(false)} />
          </>
        )}
        <Action label="Direction" onPress={() => setSide(NEXT[side])} />
        <Action
          label={page === 'styles' ? 'Animations' : 'Styles'}
          onPress={() => setPage(page === 'styles' ? 'animations' : 'styles')}
        />
      </View>
      <Action
        label={I18nManager.isRTL ? 'Force app to left to right' : 'Force app to right to left'}
        onPress={openOtherDirection}
      />
      {page === 'animations' ? (
        <Animations side={side} />
      ) : (
        <ScrollView contentContainerStyle={plain.list}>
          <LiveTests side={side} x={x} target={target} />
          <EveryStyle side={side} />
          <Looks />
        </ScrollView>
      )}
    </View>
  )
}

const plain = StyleSheet.create({
  screen: { flex: 1, paddingTop: 64, backgroundColor: '#ffffff', alignItems: 'center' },
  heading: { fontSize: 24, fontWeight: '700', color: '#111111' },
  help: { fontSize: 14, color: '#444444', marginTop: 6, marginHorizontal: 16, textAlign: 'center' },
  wrong: { color: '#b91c1c' },
  actions: { flexDirection: 'row', gap: 8, marginVertical: 8 },
  button: {
    backgroundColor: '#111111',
    borderRadius: 8,
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  buttonText: { color: '#ffffff', fontSize: 15, fontWeight: '600' },
  list: { paddingBottom: 48, alignItems: 'center' },
})
