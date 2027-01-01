import { type ComponentRef, memo, useEffect, useRef, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { Area, type AreaSide, readSide, TRACK } from './Area'
import { BOX, type BoxCase, boxCases } from './cases'
import { boxes } from './elements'

/** Mounted in each direction, and turned from one to the other. A new `mount` starts again. */
const PASSES: { name: string; side: AreaSide; mount: number }[] = [
  { name: 'left to right', side: 'ltr', mount: 0 },
  { name: 'turned to right to left', side: 'rtl', mount: 0 },
  { name: 'turned back', side: 'ltr', mount: 0 },
  { name: 'started in right to left', side: 'rtl', mount: 1 },
  { name: 'no Direction', side: 'app', mount: 2 },
]
/** Time for the layout of a pass to settle, in milliseconds. */
const WAIT = 1500

export interface CheckResult {
  isDone: boolean
  count: number
  wrong: string[]
}

type Measure = () => Promise<number | undefined>
const readers = new Map<BoxCase, Measure>()

const Row = memo(function Row({ item, side }: { item: BoxCase; side: AreaSide }) {
  const track = useRef<ComponentRef<typeof View>>(null)
  const box = useRef<ComponentRef<typeof View>>(null)
  const Element = boxes.get(item)
  useEffect(() => {
    readers.set(
      item,
      () =>
        new Promise((resolve) => {
          if (!track.current || !box.current) return resolve(undefined)
          track.current.measureInWindow((from) =>
            box.current?.measureInWindow((left) => resolve(left - from))
          )
        })
    )
  }, [item])
  if (!Element) return null
  const target = { ref: box, collapsable: false, style: plain.box }
  return (
    <View ref={track} collapsable={false} style={plain.track}>
      <Area side={side}>
        {item.on === 'item' ? (
          <Element {...target} />
        ) : (
          <Element>
            <View {...target} />
            {item.on === 'row' && <View style={plain.box} />}
          </Element>
        )}
      </Area>
    </View>
  )
})

/** Measures every box in every way and direction, out of sight, and gives what it found after each pass. */
export function StyleCheck({ onResult }: { onResult: (result: CheckResult) => void }) {
  const [pass, setPass] = useState(0)
  const wrong = useRef<string[]>([])
  const isDone = pass === PASSES.length
  const { name, side, mount } = PASSES[isDone ? pass - 1 : pass]

  useEffect(() => {
    if (isDone) return
    const timer = setTimeout(async () => {
      await Promise.all(
        boxCases.map(async (item) => {
          const expected = item[readSide(side)]
          const got = await readers.get(item)?.()
          if (got !== undefined && Math.abs(got - expected) < 1.5) return
          wrong.current.push(`${name}, ${item.id}, ${item.way}: expected ${expected}, got ${got}`)
        })
      )
      const count = boxCases.length * (pass + 1)
      onResult({ isDone: pass === PASSES.length - 1, count, wrong: [...wrong.current] })
      setPass(pass + 1)
    }, WAIT)
    return () => clearTimeout(timer)
  }, [pass, isDone, name, side, onResult])

  return (
    <View pointerEvents="none" style={plain.hidden}>
      <View key={mount}>
        {boxCases.map((item) => (
          <Row key={`${item.id} ${item.way}`} item={item} side={side} />
        ))}
      </View>
    </View>
  )
}

const plain = StyleSheet.create({
  hidden: { position: 'absolute', top: 0, left: 0, opacity: 0 },
  track: { width: TRACK, minHeight: 12 },
  box: { width: BOX, height: 10 },
})
