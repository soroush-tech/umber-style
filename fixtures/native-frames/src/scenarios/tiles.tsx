// A grid of boxes that pulse for ever, once with the animation library alone and once through the engine.
// Three scenarios play it.
import { StyleSheet, View } from 'react-native'
import Animated, { css } from 'react-native-reanimated'
import { useMountCount } from '../run/mounts'
import { theme } from '../run/theme'
import { keyframes, styled } from './engine'

const SIZE = 24
const steps = {
  from: { opacity: 1, transform: 'scale(1)' },
  to: { opacity: 0.3, transform: 'scale(0.6)' },
}
const box = { width: SIZE, height: SIZE, margin: 4, borderRadius: 6 }

const layout = StyleSheet.create({ grid: { flexDirection: 'row', flexWrap: 'wrap' } })

const rule = css.keyframes(steps)
const aloneBox = {
  ...box,
  backgroundColor: theme.palette.box,
  animationName: rule,
  animationDuration: '1000ms',
  animationTimingFunction: 'ease-in-out',
  animationIterationCount: 'infinite',
  animationDirection: 'alternate',
} as const

const pulse = keyframes(steps)
const EngineBox = styled(View)(({ theme }) => ({
  ...box,
  backgroundColor: theme.palette.box,
  animation: `${pulse} 1000ms ease-in-out infinite alternate`,
}))

export function AloneTile({ label }: { label?: string }) {
  useMountCount()
  return <Animated.View accessibilityLabel={label} style={aloneBox} />
}

export function EngineTile({ label }: { label?: string }) {
  useMountCount()
  return <EngineBox accessibilityLabel={label} />
}

/** `count` tiles. With a `tick`, each tile renders again when the tick changes. */
export function Grid({
  Tile,
  count,
  tick,
}: {
  Tile: typeof AloneTile
  count: number
  tick?: number
}) {
  return (
    <View style={layout.grid}>
      {Array.from({ length: count }, (_, index) => (
        <Tile key={index} label={tick === undefined ? undefined : `tile ${index} ${tick}`} />
      ))}
    </View>
  )
}
