import type { WebStyleObject } from '@umber-style/react'
import { dir, keep } from '@umber-style/rtl'

export const TRACK = 280
export const BOX = 40
export const WORD = 50
const END = TRACK - BOX

/** The ways a style reaches a component. */
export const WAYS = ['styles', 'function', 'prop', 'useStyle'] as const
export type Way = (typeof WAYS)[number]
export type Style = WebStyleObject
export type Side = 'ltr' | 'rtl'

interface Case {
  id: string
  way: Way
  style: Style
  /** The left edge of the shape in each direction. */
  ltr: number
  rtl: number
}

export interface BoxCase extends Case {
  /** `item`: the style is on the measured box. `parent`: on the box around it. `row`: on a row whose first box is measured. `float`: on a box in a block. */
  on: 'item' | 'parent' | 'row' | 'float'
}

export interface TextCase extends Case {
  text: string
}

/** [name, style, where it goes, left edge in left to right, left edge in right to left when its side is kept]. No last one: it names no side. */
const BOXES: [string, Style, BoxCase['on'], number, number?][] = [
  ['marginLeft', { marginLeft: 30 }, 'item', 30, END],
  ['marginRight', { marginRight: 30, alignSelf: 'flex-end' }, 'item', END - 30, 0],
  ['margin of four', { margin: '0 0 0 30px' }, 'item', 30, END],
  ['marginInlineStart', { marginInlineStart: 30 }, 'item', 30],
  ['marginInlineEnd', { marginInlineEnd: 30, alignSelf: 'flex-end' }, 'item', END - 30],
  ['left', { position: 'absolute', left: 30 }, 'item', 30, 30],
  ['right', { position: 'absolute', right: 30 }, 'item', END - 30, END - 30],
  ['insetInlineStart', { position: 'absolute', insetInlineStart: 30 }, 'item', 30],
  ['alignSelf start', { alignSelf: 'flex-start' }, 'item', 0],
  ['alignSelf end', { alignSelf: 'flex-end' }, 'item', END],
  ['float', { float: 'right' }, 'float', END, END],
  ['translateX', { transform: 'translateX(30px)' }, 'item', 30, END + 30],
  ['translateX %', { transform: 'translateX(50%)' }, 'item', 20, END + 20],
  ['translate()', { transform: 'translate(30px, 0)' }, 'item', 30, END + 30],
  ['translate', { translate: '30px' }, 'item', 30, END + 30],
  ['paddingLeft', { paddingLeft: 30 }, 'parent', 30, END],
  ['paddingRight', { paddingRight: 30, alignItems: 'flex-end' }, 'parent', END - 30, 0],
  ['padding of four', { padding: '0 0 0 30px' }, 'parent', 30, END],
  ['paddingInlineStart', { paddingInlineStart: 30 }, 'parent', 30],
  ['borderLeftWidth', { borderLeftWidth: 30 }, 'parent', 30, END],
  ['borderRightWidth', { borderRightWidth: 30, alignItems: 'flex-end' }, 'parent', END - 30, 0],
  ['borderInlineStartWidth', { borderInlineStartWidth: 30 }, 'parent', 30],
  ['alignItems end', { alignItems: 'flex-end' }, 'parent', END],
  ['row', { flexDirection: 'row' }, 'row', 0],
  ['row-reverse', { flexDirection: 'row-reverse' }, 'row', END],
  ['row justify end', { flexDirection: 'row', justifyContent: 'flex-end' }, 'row', END - BOX],
]

/** The keys that have a side, by themselves or in their value. */
const SIDED = [
  'margin',
  'marginLeft',
  'marginRight',
  'left',
  'right',
  'float',
  'transform',
  'translate',
  'padding',
  'paddingLeft',
  'paddingRight',
  'borderLeftWidth',
  'borderRightWidth',
  'textAlign',
]

type Mark = (value: string | number) => unknown
const markKeep: Mark = (value) => keep(value)
/** Both directions get the same value, so the side is kept too. */
const markDir: Mark = (value) => dir({ ltr: value, rtl: value })

/** `style` with each value that has a side inside `mark`. */
function markStyle(style: Style, mark: Mark): Style {
  return Object.fromEntries(
    Object.entries(style).map(([key, value]) => [
      key,
      SIDED.includes(key) ? mark(value as string | number) : value,
    ])
  ) as Style
}

export const boxCases: BoxCase[] = BOXES.flatMap(([id, style, on, ltr, kept]) =>
  WAYS.flatMap((way) => {
    const made: BoxCase[] = [{ id, way, style, on, ltr, rtl: END - ltr }]
    if (kept === undefined) return made
    made.push({ id: `keep ${id}`, way, style: markStyle(style, markKeep), on, ltr, rtl: kept })
    made.push({ id: `dir ${id}`, way, style: markStyle(style, markDir), on, ltr, rtl: kept })
    return made
  })
)

const RIGHT = TRACK - WORD
const LANGUAGES = [
  ['English', 'Hello'],
  ['Arabic', '\u0645\u0631\u062d\u0628\u0627'],
]
const ALIGNS: [string, Style, number][] = [
  ['no textAlign', {}, 0],
  ['left', { textAlign: 'left' }, 0],
  ['right', { textAlign: 'right' }, RIGHT],
  ['center', { textAlign: 'center' }, RIGHT / 2],
  ['start', { textAlign: 'start' }, 0],
  ['end', { textAlign: 'end' }, RIGHT],
]

export const textCases: TextCase[] = LANGUAGES.flatMap(([language, text]) =>
  ALIGNS.flatMap(([name, style, ltr]) =>
    WAYS.flatMap((way) => {
      const id = `${language} ${name}`
      const made: TextCase[] = [{ id, way, style, text, ltr, rtl: RIGHT - ltr }]
      if (name !== 'left' && name !== 'right') return made
      made.push({ id: `${id}, keep`, way, style: markStyle(style, markKeep), text, ltr, rtl: ltr })
      made.push({ id: `${id}, dir`, way, style: markStyle(style, markDir), text, ltr, rtl: ltr })
      return made
    })
  )
)
