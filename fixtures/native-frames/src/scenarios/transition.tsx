// A transition on a changed prop: every box moves and fades when the prop changes, twice a second.
import { StyleSheet, View } from 'react-native'
import Animated from 'react-native-reanimated'
import { useMountCount } from '../run/mounts'
import { theme } from '../run/theme'
import { styled } from './engine'
import { useTick } from './useTick'

const box = { width: 40, height: 16, marginVertical: 3, borderRadius: 4 }
const off = { opacity: 1, transform: [{ translateX: 0 }] }
const on = { opacity: 0.3, transform: [{ translateX: 200 }] }
const timing = {
  transitionProperty: ['opacity', 'transform'],
  transitionDuration: '400ms',
  transitionTimingFunction: 'ease-in-out',
}

const alone = StyleSheet.create({ box: { ...box, backgroundColor: theme.palette.box } })
const aloneOff = [alone.box, timing as object, off]
const aloneOn = [alone.box, timing as object, on]

const EngineBox = styled(View)<{ isOn: boolean }>(
  ({ theme }) => ({
    ...box,
    backgroundColor: theme.palette.box,
    transitionProperty: 'opacity, transform',
    transitionDuration: '400ms',
    transitionTimingFunction: 'ease-in-out',
  }),
  ({ isOn }) => (isOn ? on : off)
)

function AloneItem({ isOn }: { isOn: boolean }) {
  useMountCount()
  return <Animated.View style={isOn ? aloneOn : aloneOff} />
}

function EngineItem({ isOn }: { isOn: boolean }) {
  useMountCount()
  return <EngineBox isOn={isOn} />
}

function Transition({ Item }: { Item: typeof AloneItem }) {
  const isOn = useTick(500) % 2 === 1
  return (
    <View>
      {Array.from({ length: 16 }, (_, index) => (
        <Item key={index} isOn={isOn} />
      ))}
    </View>
  )
}

export const TransitionAlone = () => <Transition Item={AloneItem} />
export const TransitionEngine = () => <Transition Item={EngineItem} />
