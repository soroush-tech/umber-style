import { stagger } from '@umber-style/motion'
import {
  useInView,
  useLayoutTransition,
  useScrollProgress,
  useSpringValue,
  useToggle,
  useTransformValue,
} from '@umber-style/motion/react-native'
import { useStyle, useStyleValue } from '@umber-style/react-native'
import { dir } from '@umber-style/rtl'
import { type ReactNode, useEffect, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import Animated from 'react-native-reanimated'
import { Area, type AreaSide, readSide, Test, TRACK } from './Area'
import {
  DirSweep,
  dirStyle,
  Dot,
  DOT,
  easings,
  Entering,
  FAR,
  FromFunction,
  KeepAndPlain,
  KeptLeft,
  KeptSweep,
  Left,
  Margin,
  MoveDir,
  MoveLeft,
  MoveMargin,
  MoveTransform,
  Padding,
  Plain,
  plainStyle,
  Row,
  sheet,
  Sweep,
  Toggled,
  Two,
  Wide,
  WithDir,
  WithKeep,
} from './motionElements'

const MIDDLE = FAR / 2
const delays = stagger({ step: 150 })
const ITEMS = [0, 1, 2, 3, 4]

interface PartProps {
  side: AreaSide
  isFar: boolean
}

function Section({ title, note }: { title: string; note: string }) {
  return (
    <>
      <Text style={plain.section}>{title}</Text>
      <Text style={plain.note}>{note}</Text>
    </>
  )
}

function FromSheet() {
  const styles = useStyle(sheet)
  return <Dot style={styles.moving} />
}

function Loop({ title, side, children }: { title: string; side: AreaSide; children: ReactNode }) {
  return (
    <View style={plain.test}>
      <Text style={plain.title}>{title}</Text>
      <View style={plain.bar}>
        <Area side={side}>{children}</Area>
      </View>
    </View>
  )
}

/** Animations that play once: each ends inside its ring. */
function Once({ side }: { side: AreaSide }) {
  const isRtl = readSide(side) === 'rtl'
  const end = isRtl ? 0 : FAR
  const all: [title: string, element: ReactNode, left?: number, width?: number][] = [
    ['translateX, mirrored by rtl()', <Plain />],
    ['translateX with dir()', <WithDir />],
    ['translateX with keep(): always to the right', <WithKeep />, MIDDLE + 80],
    [
      'keep() in the first step only: starts on the left',
      <KeepAndPlain />,
      MIDDLE + (isRtl ? -80 : 80),
    ],
    ['left', <Left />],
    ['left with keep(): always to the right', <KeptLeft />, FAR],
    ['marginLeft', <Margin />],
    [
      'paddingLeft',
      <Padding>
        <Dot />
      </Padding>,
    ],
    ['width: grows from the start', <Wide />, isRtl ? TRACK - 200 : 0, 200],
    ['Two animations: it fades in and moves', <Two />],
    ['From a function style', <FromFunction />],
    ['From the style prop', <Dot style={plainStyle} />],
    ['From the style prop, with dir()', <Dot style={dirStyle} />],
    ['From a sheet, with dir()', <FromSheet />],
    ...easings.map(([name, Moving]): [string, ReactNode] => [`Easing: ${name}`, <Moving />]),
  ]
  return all.map(([title, element, left = end, width = DOT]) => (
    <Test key={title} title={title} side={side} left={left} width={width}>
      {element}
    </Test>
  ))
}

/** A style that changes, and values that are followed with no render. */
function Changes({ side, isFar }: PartProps) {
  const isRtl = readSide(side) === 'rtl'
  const left = isFar !== isRtl ? FAR : 0
  const [, toggle, toggled] = useToggle()
  const isOn = 'data-on' in toggled
  const [target, setTarget] = useStyleValue(0)
  const follower = useSpringValue(target, { stiffness: 120, damping: 12, mass: 1 })
  const mirrored = useTransformValue(() => {
    'worklet'
    return -follower.value
  })
  const layout = useLayoutTransition({ duration: 1000 })
  useEffect(() => setTarget(isFar ? FAR : 0), [isFar, setTarget])

  return (
    <>
      <Test title="Transition of translateX" side={side} left={left} width={DOT}>
        <MoveTransform isFar={isFar} />
      </Test>
      <Test title="Transition of translateX with dir()" side={side} left={left} width={DOT}>
        <MoveDir isFar={isFar} />
      </Test>
      <Test title="Transition of left" side={side} left={left} width={DOT}>
        <MoveLeft isFar={isFar} />
      </Test>
      <Test title="Transition of marginLeft" side={side} left={left} width={DOT}>
        <MoveMargin isFar={isFar} />
      </Test>
      <Test title="A spring that follows a value" side={side} left={left} width={DOT}>
        <Dot style={{ transform: [{ translateX: dir({ ltr: follower, rtl: mirrored }) }] }} />
      </Test>
      <Test title="A change of layout" side={side} left={left} width={DOT}>
        <Row isFar={isFar}>
          <Dot {...layout} />
        </Row>
      </Test>
      <Pressable onPress={toggle}>
        <Test
          title="Tap this one: on('toggle')"
          side={side}
          left={isOn !== isRtl ? FAR : 0}
          width={DOT}
        >
          <Toggled {...toggled} />
        </Test>
      </Pressable>
    </>
  )
}

/** Every kind of animation, in one direction. Play starts them again. */
export function Animations({ side }: { side: AreaSide }) {
  const [round, setRound] = useState(0)
  const isRtl = readSide(side) === 'rtl'
  const isFar = round % 2 === 1
  const end = isRtl ? 0 : FAR
  const way = isRtl ? 'RIGHT to the left' : 'LEFT to the right'
  const scroll = useScrollProgress()
  const { props: entering } = useInView({ scroll, amount: 'all', repeat: true })
  const key = `${side} ${round}`

  return (
    <>
      <Pressable style={plain.button} onPress={() => setRound(round + 1)}>
        <Text style={plain.buttonText}>Play</Text>
      </Pressable>
      <Animated.ScrollView
        ref={scroll.ref}
        onScroll={scroll.onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={plain.list}
      >
        <Section
          title="Play once"
          note={`Play starts them again. Each must end inside its red ring. They move from the ${way}, if the title says nothing else.`}
        />
        <View key={`once ${key}`}>
          <Once side={side} />
        </View>
        <Section
          title="Loops"
          note={`The first two bands must move together, from the ${way}. The third always moves from the left to the right.`}
        />
        <View key={`loops ${key}`}>
          <Loop title="Mirrored by rtl()" side={side}>
            <Sweep />
          </Loop>
          <Loop title="With dir()" side={side}>
            <DirSweep />
          </Loop>
          <Loop title="With keep(): left to right" side={side}>
            <KeptSweep />
          </Loop>
        </View>
        <Section
          title="Changes"
          note="Play moves them to the other end, and back. None may jump."
        />
        <Changes key={side} side={side} isFar={isFar} />
        <Section title="One after another" note={`They start one by one, from the ${way}.`} />
        <View key={`stagger ${key}`}>
          {ITEMS.map((index) => (
            <Test key={index} title={`Item ${index + 1}`} side={side} left={end} width={DOT}>
              <Dot style={[dirStyle, { animationDelay: delays(index, ITEMS.length) }]} />
            </Test>
          ))}
        </View>
        <Section
          title="When you scroll to it"
          note="Scroll it out of the screen and back: it plays again each time."
        />
        <Test key={`enter ${side}`} title="on('enter')" side={side} left={end} width={DOT}>
          <Entering {...entering} />
        </Test>
      </Animated.ScrollView>
    </>
  )
}

const plain = StyleSheet.create({
  list: { paddingBottom: 48, alignItems: 'center' },
  section: { width: TRACK, marginTop: 28, fontSize: 17, fontWeight: '700', color: '#111111' },
  note: { width: TRACK, marginTop: 8, fontSize: 14, color: '#111111' },
  test: { marginTop: 14, width: TRACK },
  title: { fontSize: 14, color: '#111111', marginBottom: 6 },
  bar: { width: TRACK, height: 28, overflow: 'hidden', backgroundColor: '#eeeeee' },
  button: {
    marginVertical: 8,
    backgroundColor: '#111111',
    borderRadius: 8,
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  buttonText: { color: '#ffffff', fontSize: 15, fontWeight: '600' },
})
