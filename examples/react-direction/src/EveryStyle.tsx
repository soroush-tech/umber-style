import { styled, StyleSheet, useStyle } from '@umber-style/react'
import type { ComponentType, ReactNode } from 'react'
import { type AreaSide, Test } from './Area'
import {
  BOX,
  type BoxCase,
  boxCases,
  type Side,
  type Style,
  textCases,
  type Way,
  WORD,
} from './cases'

type Box = ComponentType<{ className?: string; children?: ReactNode; 'data-shape'?: string }>

/** A `div` that takes `style` in the way of the case. */
function createBox(way: Way, style: Style): Box {
  if (way === 'styles') return styled.div(style)
  if (way === 'function') return styled.div(() => style)
  const Base = styled.div({})
  if (way === 'prop') return (props) => <Base {...props} style={style} />
  const sheet = StyleSheet.create({ item: style })
  return function WithSheet(props) {
    return <Base {...props} style={useStyle(sheet).item} />
  }
}

const boxes = boxCases.map((item) => ({ ...item, Item: createBox(item.way, item.style) }))
const words = textCases.map((item) => ({ ...item, Item: createBox(item.way, item.style) }))

function Shape({ on, Item }: { on: BoxCase['on']; Item: Box }) {
  if (on === 'item' || on === 'float') {
    const item = <Item className="box" data-shape="" />
    return on === 'float' ? <div>{item}</div> : item
  }
  return (
    <Item className="view edge">
      <div className="box" data-shape="" />
      {on === 'row' && <div className="other" />}
    </Item>
  )
}

/** Every style, in every way to give it, with a ring where it must be. */
export function EveryStyle({ side, shown }: { side: AreaSide; shown: Side }) {
  return (
    <>
      <h2>Every layout style: dark blue in its ring. With keep() a box may be outside its track</h2>
      {boxes.map(({ id, way, on, Item, ...left }) => (
        <Test
          key={`${id} ${way}`}
          title={`${id}, ${way}`}
          side={side}
          left={left[shown]}
          width={BOX}
        >
          <Shape on={on} Item={Item} />
        </Test>
      ))}
      <h2>Every text style: the word in its ring</h2>
      {words.map(({ id, way, text, Item, ...left }) => (
        <Test
          key={`${id} ${way}`}
          title={`${id}, ${way}`}
          kind="text"
          side={side}
          left={left[shown]}
          width={WORD}
        >
          <Item className="word">{text}</Item>
        </Test>
      ))}
    </>
  )
}
