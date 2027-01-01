import { Direction, styled } from '@umber-style/react'
import { keep } from '@umber-style/rtl'
import type { Style } from './cases'

/** [title, the style in right to left, the class of page.css that says how it must look] */
const LOOKS: [string, Style, string][] = [
  ['boxShadow', { boxShadow: '8px 0 0 black' }, 'shadow'],
  ['keep boxShadow', { boxShadow: keep('8px 0 0 black') }, 'keep-shadow'],
  ['two shadows', { boxShadow: '8px 0 0 black, -4px 0 0 red' }, 'two-shadows'],
  ['corners of the left', { borderTopLeftRadius: 17, borderBottomLeftRadius: 17 }, 'corners'],
  [
    'keep corners of the left',
    { borderTopLeftRadius: keep(17), borderBottomLeftRadius: keep(17) },
    'keep-corners',
  ],
  ['borderRadius of four', { borderRadius: '17px 0 0 17px' }, 'corners'],
  ['borderLeftWidth', { borderLeftWidth: 8 }, 'border'],
  ['keep borderLeftWidth', { borderLeftWidth: keep(8) }, 'keep-border'],
  ['borderLeftColor', { borderWidth: 6, borderLeftColor: 'red' }, 'border-color'],
  ['keep borderLeftColor', { borderWidth: 6, borderLeftColor: keep('red') }, 'keep-border-color'],
  [
    'backgroundPosition',
    {
      backgroundImage: 'linear-gradient(red, red)',
      backgroundRepeat: 'no-repeat',
      backgroundSize: '20px 34px',
      backgroundPosition: 'left top',
    },
    'background',
  ],
]

const looks = LOOKS.map(([title, style, model]) => ({ title, model, Item: styled.div(style) }))

/** What is not measured. It is always a right-to-left `Direction`, whatever the buttons say. */
export function Looks() {
  return (
    <>
      <h2>Pairs that must look the same: UmberStyle in a right-to-left Direction, and plain CSS</h2>
      {looks.map(({ title, model, Item }) => (
        <div key={title}>
          <div className="title">{title}</div>
          <div className="pair" dir="ltr">
            <Direction dir="rtl">
              <Item className="look" />
            </Direction>
            <div className={`look ${model}`} />
          </div>
        </div>
      ))}
    </>
  )
}
