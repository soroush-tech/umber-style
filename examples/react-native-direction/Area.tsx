import { Direction } from '@umber-style/react-native'
import type { ReactNode } from 'react'
import { I18nManager, StyleSheet, Text, View } from 'react-native'

/** `app`: no `Direction` at all, so the direction is that of the whole app. */
export type AreaSide = 'ltr' | 'rtl' | 'app'

export const TRACK = 280

/** The direction that an area of `side` ends up with. */
export function readSide(side: AreaSide): 'ltr' | 'rtl' {
  if (side !== 'app') return side
  return I18nManager.isRTL ? 'rtl' : 'ltr'
}

export function Area({ side, children }: { side: AreaSide; children: ReactNode }) {
  return side === 'app' ? <View>{children}</View> : <Direction dir={side}>{children}</Direction>
}

interface TestProps {
  title: string
  side: AreaSide
  /** Where the shape must be, from the left edge of the track. */
  left: number
  width: number
  children: ReactNode
}

/** One test: UmberStyle places the shape, plain React Native draws the ring, always left to right. */
export function Test({ title, side, left, width, children }: TestProps) {
  return (
    <View style={plain.test}>
      <Text style={plain.title}>{title}</Text>
      <View style={plain.track}>
        <Area side={side}>{children}</Area>
        <View pointerEvents="none" style={plain.rings}>
          <View style={[plain.ring, { left: left - 4, width: width + 8 }]} />
        </View>
      </View>
    </View>
  )
}

const plain = StyleSheet.create({
  test: { marginTop: 14, width: TRACK },
  title: { fontSize: 14, color: '#111111', marginBottom: 6 },
  track: { width: TRACK, minHeight: 28, backgroundColor: '#eeeeee' },
  rings: { direction: 'ltr', position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 },
  ring: {
    position: 'absolute',
    top: -4,
    bottom: -4,
    borderWidth: 3,
    borderColor: '#dc2626',
    borderRadius: 10,
  },
})
