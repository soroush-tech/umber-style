import { Direction } from '@umber-style/react-native'
import { dir, keep } from '@umber-style/rtl'
import type { ReactNode } from 'react'
import { StyleSheet, Text, TextInput, View, type ViewStyle } from 'react-native'
import { TRACK } from './Area'
import type { Style } from './cases'
import { wrap } from './elements'

const offset = (width: number) => ({ width, height: 0 })
const SHADOW = { shadowColor: '#000000', shadowOpacity: 1, shadowRadius: 0 }
const INPUT = { width: 120, height: 34, fontSize: 16, backgroundColor: '#eeeeee', padding: 0 }
const BASE: ViewStyle = {
  width: 60,
  height: 34,
  backgroundColor: '#93c5fd',
  borderColor: '#2563eb',
}

/** [title, the style in right to left, how plain React Native draws the same in left to right] */
const BOXES: [string, Style, ViewStyle][] = [
  ['boxShadow', { boxShadow: '8px 0px 0px black' }, { boxShadow: '-8px 0px 0px black' }],
  ['keep boxShadow', { boxShadow: keep('8px 0px 0px black') }, { boxShadow: '8px 0px 0px black' }],
  [
    'shadowOffset (iPhone only)',
    { ...SHADOW, shadowOffset: offset(8) },
    { ...SHADOW, shadowOffset: offset(-8) },
  ],
  [
    'corners of the left',
    { borderTopLeftRadius: 17, borderBottomLeftRadius: 17 },
    { borderTopRightRadius: 17, borderBottomRightRadius: 17 },
  ],
  [
    'keep corners of the left',
    { borderTopLeftRadius: keep(17), borderBottomLeftRadius: keep(17) },
    { borderTopLeftRadius: 17, borderBottomLeftRadius: 17 },
  ],
  ['borderLeftWidth', { borderLeftWidth: 8 }, { borderRightWidth: 8 }],
  ['keep borderLeftWidth', { borderLeftWidth: keep(8) }, { borderLeftWidth: 8 }],
  ['borderStartWidth', { borderStartWidth: 8 }, { borderRightWidth: 8 }],
  [
    'borderLeftColor',
    { borderWidth: 6, borderLeftColor: 'red' },
    { borderWidth: 6, borderRightColor: 'red' },
  ],
  [
    'keep borderLeftColor',
    { borderWidth: 6, borderLeftColor: keep('red') },
    { borderWidth: 6, borderLeftColor: 'red' },
  ],
]

const INPUTS: [string, unknown, 'left' | 'right'][] = [
  ['input, left', 'left', 'right'],
  ['input, right', 'right', 'left'],
  ['input, keep left', keep('left'), 'left'],
  ['input, dir left', dir({ ltr: 'left', rtl: 'left' }), 'left'],
]

const boxes = BOXES.map(([title, style, model]) => ({
  title,
  Item: wrap(View)({ ...BASE, ...style }),
  model,
}))
const inputs = INPUTS.map(([title, textAlign, model]) => ({
  title,
  Item: wrap(TextInput)({ ...INPUT, textAlign }),
  model,
}))

function Pair({ title, item, model }: { title: string; item: ReactNode; model: ReactNode }) {
  return (
    <View style={plain.test}>
      <Text style={plain.title}>{title}</Text>
      <View style={plain.pair}>
        <Direction dir="rtl">{item}</Direction>
        <Direction dir="ltr">{model}</Direction>
      </View>
    </View>
  )
}

/** What cannot be measured. It is always a right-to-left `Direction`, whatever the buttons say. */
export function Looks() {
  return (
    <View>
      <Text style={plain.section}>
        Pairs that must look the same: UmberStyle in a right-to-left Direction, and how it must look
      </Text>
      {boxes.map(({ title, Item, model }) => (
        <Pair key={title} title={title} item={<Item />} model={<View style={[BASE, model]} />} />
      ))}
      {inputs.map(({ title, Item, model }) => (
        <Pair
          key={title}
          title={title}
          item={<Item editable={false} defaultValue="Hello" />}
          model={
            <TextInput
              editable={false}
              defaultValue="Hello"
              style={[INPUT, { textAlign: model }]}
            />
          }
        />
      ))}
    </View>
  )
}

const plain = StyleSheet.create({
  section: { width: TRACK, marginTop: 28, fontSize: 17, fontWeight: '700', color: '#111111' },
  test: { marginTop: 12 },
  title: { fontSize: 14, color: '#111111', marginBottom: 4 },
  pair: {
    direction: 'ltr',
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: TRACK,
    paddingHorizontal: 10,
  },
})
