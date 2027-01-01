import { keyframes, styled, useStyleValue } from '@umber-style/react'
import { dir, keep } from '@umber-style/rtl'
import { useEffect, useRef } from 'react'
import { Area, type AreaSide, atStart, Test } from './Area'
import { TRACK, WORD } from './cases'

const DOT = 40
const MIDDLE = (TRACK - DOT) / 2
const DURATION = 600

const Dot = styled.div({ width: DOT, height: DOT, borderRadius: 20, backgroundColor: '#2563eb' })
const MiddleDot = styled(Dot)({ alignSelf: 'center' })
const Bar = styled.div({ height: DOT, borderRadius: 8, backgroundColor: '#2563eb' })
const FixedDot = styled(MiddleDot)({
  transform: dir({ ltr: 'translateX(60px)', rtl: 'translateX(-60px)' }),
})
// rtl() mirrors what is not in keep(): 20 + 40, and 20 - 40.
const FlippedDot = styled(MiddleDot)({ translate: keep('20px'), transform: 'translateX(40px)' })
const sweep = keyframes({
  from: { transform: 'translateX(-100%)' },
  to: { transform: 'translateX(200%)' },
})
const Band = styled.div({
  position: 'absolute',
  left: 0,
  width: '50%',
  height: 28,
  backgroundColor: '#2563eb',
  animation: `${sweep} 2s ease infinite`,
})
const LeftInput = styled.input({ textAlign: 'left' })
const KeptInput = styled.input({ textAlign: keep('left') })

interface LiveTestsProps {
  side: AreaSide
  isRtl: boolean
  /** Where the live values go, and whether they move there or jump. */
  target: number
  isAnimated: boolean
}

/** The live values of the tests, each at its place for `target`. */
function useLiveValues(target: number, isAnimated: boolean) {
  const [x, setX] = useStyleValue(0, 'px')
  const [mirrored, setMirrored] = useStyleValue(0, 'px')
  const [wide, setWide] = useStyleValue(60, 'px')
  const [narrow, setNarrow] = useStyleValue(200, 'px')
  const now = useRef(0)

  useEffect(() => {
    const put = (value: number) => {
      now.current = value
      setX(value)
      setMirrored(0 - value)
      setWide(60 + value)
      setNarrow(200 - value)
    }
    if (!isAnimated) return put(target)
    const [from, began] = [now.current, performance.now()]
    let frame = requestAnimationFrame(function step(time) {
      const part = Math.min(1, Math.max(0, time - began) / DURATION)
      put(from + (target - from) * part)
      if (part < 1) frame = requestAnimationFrame(step)
    })
    return () => cancelAnimationFrame(frame)
  }, [target, isAnimated, setX, setMirrored, setWide, setNarrow])

  return { x, mirrored, wide, narrow }
}

/** Values that move with no render, an animation with steps, and the text of an input. */
export function LiveTests({ side, isRtl, target, isAnimated }: LiveTestsProps) {
  const { x, mirrored, wide, narrow } = useLiveValues(target, isAnimated)
  const mirroredLeft = isRtl ? TRACK - DOT - target : target
  const barWidth = isRtl ? 200 - target : 60 + target
  const common = { side, width: DOT }
  const shape = { 'data-shape': '' }

  return (
    <>
      <h2>Values that move</h2>
      <Test {...common} title="dir() with live values" left={mirroredLeft}>
        <Dot {...shape} style={{ translate: dir({ ltr: x, rtl: mirrored }) }} />
      </Test>
      <Test {...common} title="keep() of a live move: same side" left={MIDDLE + target}>
        <MiddleDot {...shape} style={{ translate: keep(x) }} />
      </Test>
      <Test
        {...common}
        title="keep() of one, next to a mirrored one"
        left={MIDDLE + target + (isRtl ? -40 : 40)}
      >
        <MiddleDot {...shape} style={{ translate: keep(x), transform: 'translateX(40px)' }} />
      </Test>
      <Test {...common} title="A live translateX is mirrored" left={mirroredLeft}>
        <Dot {...shape} style={{ transform: `translateX(${x})` }} />
      </Test>
      <Test
        side={side}
        title="dir() with a live width per direction"
        left={atStart(barWidth, isRtl)}
        width={barWidth}
      >
        <Bar {...shape} style={{ width: dir({ ltr: wide, rtl: narrow }) }} />
      </Test>
      <Test
        side={side}
        title="keep() with a live width"
        left={atStart(60 + target, isRtl)}
        width={60 + target}
      >
        <Bar {...shape} style={{ width: keep(wide) }} />
      </Test>
      <Test {...common} title="A live left is mirrored" left={mirroredLeft}>
        <Dot {...shape} style={{ position: 'absolute', left: x }} />
      </Test>
      <Test {...common} title="keep() of a live left: same side" left={target}>
        <Dot {...shape} style={{ position: 'absolute', left: keep(x) }} />
      </Test>
      <h2>An animation with steps</h2>
      <div>
        <div className="title">
          The band must cross the bar from the {isRtl ? 'RIGHT to the left' : 'LEFT to the right'}
        </div>
        <div className="track cut">
          <Area side={side}>
            <Band />
          </Area>
        </div>
      </div>
      <h2>Values that stay still</h2>
      <Test {...common} title="dir() with fixed values" left={MIDDLE + (isRtl ? -60 : 60)}>
        <FixedDot {...shape} />
      </Test>
      <Test {...common} title="rtl() mirrors all but keep()" left={MIDDLE + (isRtl ? -20 : 60)}>
        <FlippedDot {...shape} />
      </Test>
      <Test side={side} title="Input, left" kind="text" left={atStart(WORD, isRtl)} width={WORD}>
        <LeftInput className="word input" aria-label="left" readOnly defaultValue="Hello" />
      </Test>
      <Test
        side={side}
        title="Input, keep left: always on the left"
        kind="text"
        left={0}
        width={WORD}
      >
        <KeptInput className="word input" aria-label="keep left" readOnly defaultValue="Hello" />
      </Test>
    </>
  )
}
