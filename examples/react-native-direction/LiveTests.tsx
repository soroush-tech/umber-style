import { keyframes, type NativeStyleValue, styled } from '@umber-style/react-native'
import { dir, keep } from '@umber-style/rtl'
import { StyleSheet, Text, TextInput, View } from 'react-native'
import { useDerivedValue } from 'react-native-reanimated'
import { Area, type AreaSide, readSide, Test, TRACK } from './Area'
import { WORD } from './cases'

const DOT = 40
const MIDDLE = (TRACK - DOT) / 2

const Dot = styled(View)({
  width: DOT,
  height: DOT,
  borderRadius: 20,
  backgroundColor: '#2563eb',
})
const MiddleDot = styled(Dot)({ alignSelf: 'center' })
const Bar = styled(View)({ height: DOT, borderRadius: 8, backgroundColor: '#2563eb' })
const FixedDot = styled(MiddleDot)({ transform: [{ translateX: dir({ ltr: 60, rtl: -60 }) }] })
// rtl() mirrors what is not in keep(): 20 + 40, and 20 - 40.
const FlippedDot = styled(MiddleDot)({
  transform: [{ translateX: keep(20) }, { translateX: 40 }],
})
const sweep = keyframes({
  from: { transform: 'translateX(-100%)' },
  to: { transform: 'translateX(200%)' },
})
const Band = styled(View)({
  position: 'absolute',
  left: 0,
  width: '50%',
  height: 28,
  backgroundColor: '#2563eb',
  animationName: sweep,
  animationDuration: '2s',
  animationIterationCount: 'infinite',
})
const LeftInput = styled(TextInput)({
  fontSize: 20,
  color: '#2563eb',
  textAlign: 'left',
  padding: 0,
})
const KeptInput = styled(LeftInput)({ textAlign: keep('left') })

interface LiveTestsProps {
  side: AreaSide
  /** The live value that the buttons move, and where it ends. */
  x: NativeStyleValue<number>
  target: number
}

/** Values that move with no render, and the text of an input. */
export function LiveTests({ side, x, target }: LiveTestsProps) {
  const mirrored = useDerivedValue(() => -x.value)
  const wide = useDerivedValue(() => 60 + x.value)
  const narrow = useDerivedValue(() => 200 - x.value)
  const isRtl = readSide(side) === 'rtl'
  const atStart = (width: number) => (isRtl ? TRACK - width : 0)
  const mirroredLeft = isRtl ? TRACK - DOT - target : target
  const barWidth = isRtl ? 200 - target : 60 + target

  return (
    <View>
      <Text style={plain.section}>Values that move</Text>
      <Test title="dir() with live values" side={side} left={mirroredLeft} width={DOT}>
        <Dot style={{ transform: [{ translateX: dir({ ltr: x, rtl: mirrored }) }] }} />
      </Test>
      <Test title="keep() of a list: same side" side={side} left={MIDDLE + target} width={DOT}>
        <MiddleDot style={{ transform: keep([{ translateX: x }, { scaleX: 1 }]) }} />
      </Test>
      <Test
        title="keep() of one item, next to a fixed one"
        side={side}
        left={MIDDLE + target + 40}
        width={DOT}
      >
        <MiddleDot style={{ transform: [{ translateX: keep(x) }, { translateX: 40 }] }} />
      </Test>
      <Test
        title="dir() with a live width per direction"
        side={side}
        left={atStart(barWidth)}
        width={barWidth}
      >
        <Bar style={{ width: dir({ ltr: wide, rtl: narrow }) }} />
      </Test>
      <Test
        title="keep() with a live width"
        side={side}
        left={atStart(60 + target)}
        width={60 + target}
      >
        <Bar style={{ width: keep(wide) }} />
      </Test>
      <Test title="A live left is mirrored" side={side} left={mirroredLeft} width={DOT}>
        <Dot style={{ position: 'absolute', left: x }} />
      </Test>
      <Test title="keep() of a live left: same side" side={side} left={target} width={DOT}>
        <Dot style={{ position: 'absolute', left: keep(x) }} />
      </Test>
      <Text style={plain.section}>An animation with steps</Text>
      <Text style={plain.note}>
        The blue band must cross the whole bar, now from the{' '}
        {isRtl ? 'RIGHT to the left' : 'LEFT to the right'}
      </Text>
      <View style={plain.bar}>
        <Area side={side}>
          <Band key={side} />
        </Area>
      </View>
      <Text style={plain.section}>Values that stay still</Text>
      <Test
        title="dir() with fixed numbers"
        side={side}
        left={MIDDLE + (isRtl ? -60 : 60)}
        width={DOT}
      >
        <FixedDot />
      </Test>
      <Test
        title="rtl() mirrors all but keep()"
        side={side}
        left={MIDDLE + (isRtl ? -20 : 60)}
        width={DOT}
      >
        <FlippedDot />
      </Test>
      <Test title="Input, left" side={side} left={atStart(WORD)} width={WORD}>
        <LeftInput editable={false} defaultValue="Hello" />
      </Test>
      <Test title="Input, keep left: always on the left" side={side} left={0} width={WORD}>
        <KeptInput editable={false} defaultValue="Hello" />
      </Test>
    </View>
  )
}

const plain = StyleSheet.create({
  section: { width: TRACK, marginTop: 28, fontSize: 17, fontWeight: '700', color: '#111111' },
  note: { width: TRACK, marginTop: 8, fontSize: 14, color: '#111111' },
  bar: {
    width: TRACK,
    height: 28,
    marginTop: 6,
    overflow: 'hidden',
    backgroundColor: '#eeeeee',
  },
})
