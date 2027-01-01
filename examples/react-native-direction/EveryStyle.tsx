import { StyleSheet, Text, View } from 'react-native'
import { type AreaSide, readSide, Test, TRACK } from './Area'
import { BOX, type BoxCase, boxCases, textCases, WORD } from './cases'
import { boxes, words } from './elements'

function Box({ item }: { item: BoxCase }) {
  const Element = boxes.get(item)
  if (!Element) return null
  if (item.on === 'item') return <Element style={plain.box} />
  return (
    <Element>
      <View style={plain.box} />
      {item.on === 'row' && <View style={plain.other} />}
    </Element>
  )
}

/** Every style with a ring where it must be. */
export function EveryStyle({ side }: { side: AreaSide }) {
  const shown = readSide(side)
  return (
    <View>
      <Text style={plain.section}>
        Every layout style: dark blue in its ring. With keep the black border stays, and the box may
        move away from it
      </Text>
      {boxCases
        .filter(({ way }) => way === 'styles' || way === 'prop')
        .map((item) => (
          <Test
            key={`${item.id} ${item.way}`}
            title={item.way === 'prop' ? `${item.id}, in the style prop` : item.id}
            side={side}
            left={item[shown]}
            width={BOX}
          >
            <Box item={item} />
          </Test>
        ))}
      <Text style={plain.section}>Every text style: the word in its ring</Text>
      {textCases.map((item) => {
        const Element = words.get(item)
        return (
          <Test key={item.id} title={item.id} side={side} left={item[shown]} width={WORD}>
            {Element && <Element style={plain.word}>{item.text}</Element>}
          </Test>
        )
      })}
    </View>
  )
}

const plain = StyleSheet.create({
  section: { width: TRACK, marginTop: 28, fontSize: 17, fontWeight: '700', color: '#111111' },
  box: { width: BOX, height: 28, backgroundColor: '#2563eb' },
  other: { width: BOX, height: 28, backgroundColor: '#bfdbfe' },
  word: { fontSize: 18, lineHeight: 28, color: '#2563eb' },
})
