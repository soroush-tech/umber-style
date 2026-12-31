// The entry of the app on a device. `scripts/prepare.mjs` copies it beside `src/`, outside the workspace,
// and writes `versions.json` from what was installed there.
import { isRunningInExpoGo, registerRootComponent } from 'expo'
import { setStringAsync } from 'expo-clipboard'
import { useKeepAwake } from 'expo-keep-awake'
import { Platform } from 'react-native'
import { App, type Host } from './src/run/App'
import versions from './versions.json'

const notAResult: string[] = []
if (__DEV__) notAResult.push('a development build')
if (Platform.OS === 'web') notAResult.push('the web target')
else if (isRunningInExpoGo()) notAResult.push('run in Expo Go, not a release build of its own')

const host: Host = {
  copy: (text) => void setStringAsync(text),
  versions,
  notAResult,
}

function Root() {
  useKeepAwake()
  return <App host={host} />
}

registerRootComponent(Root)
