// A long list whose rows each hold a looping animation, scrolled by script on the UI thread.
import { useCallback } from 'react'
import { StyleSheet, Text, View, type FlatList } from 'react-native'
import Animated, { scrollTo, useAnimatedRef, useFrameCallback } from 'react-native-reanimated'
import type { FrameInfo } from 'react-native-reanimated'
import { theme } from '../run/theme'
import { AloneTile, EngineTile } from './tiles'

const ROW = 40
const ROWS = Array.from({ length: 1000 }, (_, index) => index)
/** Pixels in a millisecond. */
const SPEED = 1.5

const styles = StyleSheet.create({
  list: { flex: 1 },
  row: { height: ROW, flexDirection: 'row', alignItems: 'center' },
  label: { color: theme.palette.text, marginLeft: 8 },
})

const getItemLayout = (_: unknown, index: number) => ({ length: ROW, offset: ROW * index, index })

function List({ Tile }: { Tile: typeof AloneTile }) {
  const list = useAnimatedRef<FlatList<number>>()
  const scroll = useCallback(
    ({ timeSinceFirstFrame }: FrameInfo) => {
      'worklet'
      scrollTo(list, 0, timeSinceFirstFrame * SPEED, false)
    },
    [list]
  )
  useFrameCallback(scroll)
  return (
    <Animated.FlatList
      ref={list}
      style={styles.list}
      data={ROWS}
      getItemLayout={getItemLayout}
      renderItem={({ item }) => (
        <View style={styles.row}>
          <Tile />
          <Text style={styles.label}>Row {item}</Text>
        </View>
      )}
    />
  )
}

export const ListAlone = () => <List Tile={AloneTile} />
export const ListEngine = () => <List Tile={EngineTile} />
