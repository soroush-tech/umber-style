// A change of layout: one row after another grows and shrinks, and the rows below it move. The engine's arm
// takes the transition from `useLayoutTransition`, the other arm makes the library's own.
import { useLayoutTransition } from '@umber-style/motion/react-native'
import { StyleSheet, View } from 'react-native'
import Animated, { Easing, LinearTransition } from 'react-native-reanimated'
import { useMountCount } from '../run/mounts'
import { theme } from '../run/theme'
import { styled } from './engine'
import { useTick } from './useTick'

const ROWS = 8
const row = { marginVertical: 3, borderRadius: 6 }
const height = (isOpen: boolean) => (isOpen ? 90 : 30)

const styles = StyleSheet.create({
  closed: { ...row, height: height(false), backgroundColor: theme.palette.other },
  open: { ...row, height: height(true), backgroundColor: theme.palette.other },
})

// The curve of CSS `ease`, which `useLayoutTransition` runs by default.
const aloneLayout = LinearTransition.duration(300).easing(Easing.bezierFn(0.25, 0.1, 0.25, 1))

const EngineRow = styled(View)<{ isOpen: boolean }>(({ theme, isOpen }) => ({
  ...row,
  height: height(isOpen),
  backgroundColor: theme.palette.other,
}))

function AloneItem({ isOpen }: { isOpen: boolean }) {
  useMountCount()
  return <Animated.View layout={aloneLayout} style={isOpen ? styles.open : styles.closed} />
}

function EngineItem({ isOpen }: { isOpen: boolean }) {
  useMountCount()
  const layout = useLayoutTransition({ duration: 300 })
  return <EngineRow {...layout} isOpen={isOpen} />
}

function Layout({ Item }: { Item: typeof AloneItem }) {
  const open = useTick(600) % ROWS
  return (
    <View>
      {Array.from({ length: ROWS }, (_, index) => (
        <Item key={index} isOpen={index === open} />
      ))}
    </View>
  )
}

export const LayoutAlone = () => <Layout Item={AloneItem} />
export const LayoutEngine = () => <Layout Item={EngineItem} />
