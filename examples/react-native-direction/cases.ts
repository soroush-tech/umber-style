import { dir, keep } from '@umber-style/rtl'
import { TRACK } from './Area'

export const BOX = 40
export const WORD = 50
const END = TRACK - BOX

/** The ways a style reaches a component. */
export const WAYS = ['styles', 'function', 'prop', 'useStyle'] as const
export type Way = (typeof WAYS)[number]
export type Style = Record<string, unknown>

export interface BoxCase {
  id: string
  way: Way
  style: Style
  /** `item`: the style is on the measured box. `parent`: on the box around it. `row`: on a row whose first box is measured. */
  on: 'item' | 'parent' | 'row'
  /** The left edge of the box in each direction. */
  ltr: number
  rtl: number
}

export interface TextCase {
  id: string
  style: Style
  text: string
  ltr: number
  rtl: number
}

/** [name, style, where it goes, left edge in left to right, left edge in right to left when its side is kept]. No last one: it names no side. */
const BOXES: [string, Style, BoxCase['on'], number, number?][] = [
  ['marginLeft', { marginLeft: 30 }, 'item', 30, END],
  ['marginRight', { marginRight: 30, alignSelf: 'flex-end' }, 'item', END - 30, 0],
  ['marginStart', { marginStart: 30 }, 'item', 30],
  ['marginEnd', { marginEnd: 30, alignSelf: 'flex-end' }, 'item', END - 30],
  ['marginInlineStart', { marginInlineStart: 30 }, 'item', 30],
  ['left', { position: 'absolute', left: 30 }, 'item', 30, 30],
  ['right', { position: 'absolute', right: 30 }, 'item', END - 30, END - 30],
  ['start', { position: 'absolute', start: 30 }, 'item', 30],
  ['end', { position: 'absolute', end: 30 }, 'item', END - 30],
  ['insetInlineStart', { position: 'absolute', insetInlineStart: 30 }, 'item', 30],
  ['alignSelf start', { alignSelf: 'flex-start' }, 'item', 0],
  ['alignSelf end', { alignSelf: 'flex-end' }, 'item', END],
  ['translateX', { transform: [{ translateX: 30 }] }, 'item', 30, END + 30],
  ['translateX %', { transform: [{ translateX: '50%' }] }, 'item', 20, END + 20],
  ['translate list', { transform: [{ translate: [30, 0] }] }, 'item', 30, END + 30],
  ['transform text', { transform: 'translateX(30px)' }, 'item', 30, END + 30],
  ['paddingLeft', { paddingLeft: 30 }, 'parent', 30, END],
  ['paddingRight', { paddingRight: 30, alignItems: 'flex-end' }, 'parent', END - 30, 0],
  ['paddingStart', { paddingStart: 30 }, 'parent', 30],
  ['paddingEnd', { paddingEnd: 30, alignItems: 'flex-end' }, 'parent', END - 30],
  ['borderLeftWidth', { borderLeftWidth: 30 }, 'parent', 30, END],
  ['borderRightWidth', { borderRightWidth: 30, alignItems: 'flex-end' }, 'parent', END - 30, 0],
  ['borderStartWidth', { borderStartWidth: 30 }, 'parent', 30],
  ['alignItems end', { alignItems: 'flex-end' }, 'parent', END],
  ['row', { flexDirection: 'row' }, 'row', 0],
  ['row-reverse', { flexDirection: 'row-reverse' }, 'row', END],
  ['row justify end', { flexDirection: 'row', justifyContent: 'flex-end' }, 'row', END - BOX],
  ['row columnGap', { flexDirection: 'row-reverse', columnGap: 20 }, 'row', END],
]

const SIDES = [
  'marginLeft',
  'marginRight',
  'left',
  'right',
  'paddingLeft',
  'paddingRight',
  'borderLeftWidth',
  'borderRightWidth',
]

type Mark = (value: never) => unknown
const markKeep: Mark = keep
/** Both directions get the same value, so the side is kept too. */
const markDir: Mark = (value) => dir({ ltr: value, rtl: value })

/** `style` with the value of each side inside `mark`, and the values of a transform list. */
function markStyle(style: Style, mark: Mark): Style {
  return Object.fromEntries(
    Object.entries(style).map(([key, value]) => {
      if (SIDES.includes(key)) return [key, mark(value as never)]
      if (key !== 'transform') return [key, value]
      const list = value as Style[]
      return [key, list.map((item) => Object.fromEntries(Object.entries(item).map(markStep)))]
    })
  )

  function markStep([key, value]: [string, unknown]): [string, unknown] {
    return [key, Array.isArray(value) ? [mark(value[0] as never), value[1]] : mark(value as never)]
  }
}

export const boxCases: BoxCase[] = BOXES.flatMap(([id, style, on, ltr, kept]) =>
  WAYS.flatMap((way) => {
    // rtl() mirrors a transform in the styles of a component, and not in the `style` prop.
    const isTransformInProp = way === 'prop' && 'transform' in style
    const rtl = isTransformInProp && kept !== undefined ? kept : END - ltr
    const made: BoxCase[] = [{ id, way, style, on, ltr, rtl }]
    // keep() and dir() are for a value: a transform that is one text has none.
    if (kept === undefined || typeof style.transform === 'string') return made
    made.push({ id: `keep ${id}`, way, style: markStyle(style, markKeep), on, ltr, rtl: kept })
    made.push({ id: `dir ${id}`, way, style: markStyle(style, markDir), on, ltr, rtl: kept })
    return made
  })
)

const LEFT = 0
const CENTER = (TRACK - WORD) / 2
const RIGHT = TRACK - WORD
const LANGUAGES = [
  ['English', 'Hello'],
  ['Arabic', '\u0645\u0631\u062d\u0628\u0627'],
]
const ALIGNS: [string | undefined, number][] = [
  [undefined, LEFT],
  ['auto', LEFT],
  ['left', LEFT],
  ['right', RIGHT],
  ['center', CENTER],
  ['start', LEFT],
  ['end', RIGHT],
]

export const textCases: TextCase[] = LANGUAGES.flatMap(([language, text]) =>
  ALIGNS.flatMap(([textAlign, ltr]) => {
    const id = `${language} ${textAlign ?? 'no textAlign'}`
    const style: Style = textAlign ? { textAlign } : {}
    const made: TextCase[] = [{ id, style, text, ltr, rtl: RIGHT - ltr }]
    if (textAlign === 'left' || textAlign === 'right') {
      made.push({ id: `${id}, keep`, style: { textAlign: keep(textAlign) }, text, ltr, rtl: ltr })
      const both = dir({ ltr: textAlign, rtl: textAlign })
      made.push({ id: `${id}, dir`, style: { textAlign: both }, text, ltr, rtl: ltr })
    }
    return made
  })
)
