import {
  animation,
  bounce,
  easeInOut,
  on,
  overshoot,
  spring,
  steps,
  transition,
} from '@umber-style/motion'
import { keyframes, styled, StyleSheet } from '@umber-style/react-native'
import { dir, keep } from '@umber-style/rtl'
import { View } from 'react-native'
import { TRACK } from './Area'

export const DOT = 40
export const FAR = TRACK - DOT

const TO_RIGHT = `translateX(${FAR}px)`
const TO_LEFT = `translateX(-${FAR}px)`

export const Dot = styled(View)({
  width: DOT,
  height: DOT,
  borderRadius: 20,
  backgroundColor: '#2563eb',
})

/** An animation that plays once and stays at its last step. */
const once = (name: string, easing: Parameters<typeof animation>[0]['easing'] = easeInOut) =>
  animation({ keyframes: name, duration: 1500, easing, fill: 'both' })

// The steps of an animation: from the start of the track to its end.
const plain = keyframes({
  from: { transform: 'translateX(0px)' },
  to: { transform: TO_RIGHT },
})
const withDir = keyframes({
  from: { transform: 'translateX(0px)' },
  to: { transform: dir({ ltr: TO_RIGHT, rtl: TO_LEFT }) },
})
const withKeep = keyframes({
  from: { transform: keep('translateX(-80px)') },
  to: { transform: keep('translateX(80px)') },
})
const keepAndPlain = keyframes({
  from: { transform: keep('translateX(-80px)') },
  to: { transform: 'translateX(80px)' },
})
const left = keyframes({ from: { left: 0 }, to: { left: FAR } })
const keptLeft = keyframes({ from: { left: keep(0) }, to: { left: keep(FAR) } })
const margin = keyframes({ from: { marginLeft: 0 }, to: { marginLeft: FAR } })
const padding = keyframes({ from: { paddingLeft: 0 }, to: { paddingLeft: FAR } })
const wide = keyframes({ from: { width: DOT }, to: { width: 200 } })
const fade = keyframes({ from: { opacity: 0.1 }, to: { opacity: 1 } })

export const Plain = styled(Dot)(once(plain))
export const WithDir = styled(Dot)(once(withDir))
export const WithKeep = styled(Dot)({ alignSelf: 'center', ...once(withKeep) })
export const KeepAndPlain = styled(Dot)({ alignSelf: 'center', ...once(keepAndPlain) })
export const Left = styled(Dot)({ position: 'absolute', left: 0, ...once(left) })
export const KeptLeft = styled(Dot)({ position: 'absolute', left: keep(0), ...once(keptLeft) })
export const Margin = styled(Dot)(once(margin))
export const Padding = styled(View)(once(padding))
export const Wide = styled(Dot)(once(wide))
export const Two = styled(Dot)({
  animationName: `${fade}, ${withDir}`,
  animationDuration: '1.5s',
  animationFillMode: 'both',
})

// The other ways to give a style.
export const FromFunction = styled(Dot)(() => once(withDir))
export const sheet = StyleSheet.create({ moving: once(withDir) })
export const plainStyle = once(plain)
export const dirStyle = once(withDir)

// Each easing on the same steps.
export const easings = [
  ['spring', styled(Dot)(once(withDir, spring({ stiffness: 120, damping: 10, mass: 1 })))],
  ['bounce', styled(Dot)(once(withDir, bounce({ bounces: 3, damping: 1, mass: 1 })))],
  ['overshoot', styled(Dot)(once(withDir, overshoot({ damping: 8, mass: 1 })))],
  ['6 steps', styled(Dot)(once(withDir, steps(6)))],
] as const

// Loops. In each pair both bands must look the same.
const sweep = keyframes({
  from: { transform: 'translateX(-100%)' },
  to: { transform: 'translateX(200%)' },
})
const dirSweep = keyframes({
  from: { transform: dir({ ltr: 'translateX(-100%)', rtl: 'translateX(100%)' }) },
  to: { transform: dir({ ltr: 'translateX(200%)', rtl: 'translateX(-200%)' }) },
})
const keptSweep = keyframes({
  from: { transform: keep('translateX(-100%)') },
  to: { transform: keep('translateX(200%)') },
})
const Band = styled(View)({
  position: 'absolute',
  left: 0,
  width: '50%',
  height: 28,
  backgroundColor: '#2563eb',
  animationDuration: '2s',
  animationIterationCount: 'infinite',
})
export const Sweep = styled(Band)({ animationName: sweep })
export const DirSweep = styled(Band)({ animationName: dirSweep })
// Its own left replaces the one of the band, in both directions.
export const KeptSweep = styled(Band)({ left: keep(0), animationName: keptSweep })

// Transitions: a style that changes moves to its new value.
interface Switched {
  isFar: boolean
}
const slow = (property: string) => transition({ property, duration: 1000, easing: easeInOut })
export const MoveTransform = styled(Dot)(slow('transform'), ({ isFar }: Switched) => ({
  transform: [{ translateX: isFar ? FAR : 0 }],
}))
export const MoveDir = styled(Dot)(slow('transform'), ({ isFar }: Switched) => ({
  transform: [{ translateX: isFar ? dir({ ltr: FAR, rtl: -FAR }) : 0 }],
}))
export const MoveLeft = styled(Dot)(
  { position: 'absolute' },
  slow('left'),
  ({ isFar }: Switched) => ({ left: isFar ? FAR : 0 })
)
export const MoveMargin = styled(Dot)(slow('margin-left'), ({ isFar }: Switched) => ({
  marginLeft: isFar ? FAR : 0,
}))
export const Toggled = styled(Dot)({
  transform: [{ translateX: 0 }],
  ...on('toggle', { transform: [{ translateX: FAR }] as never }, { duration: 1000 }),
})

// A change of layout, and an animation that starts when it is scrolled to.
export const Row = styled(View)(({ isFar }: Switched) => ({
  flexDirection: 'row',
  justifyContent: isFar ? 'flex-end' : 'flex-start',
}))
export const Entering = styled(Dot)(on('enter', once(withDir), { repeat: true }))
