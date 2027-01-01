import { Direction } from '@umber-style/react'
import type { ReactNode } from 'react'
import { TRACK } from './cases'

/** `page`: no `Direction` at all, so the direction is that of the page. */
export type AreaSide = 'ltr' | 'rtl' | 'page'

/** `Direction` of the web is no box, so what lays its children out is a box inside it. */
export function Area({ side, children }: { side: AreaSide; children: ReactNode }) {
  const box = <div className="view">{children}</div>
  return side === 'page' ? box : <Direction dir={side}>{box}</Direction>
}

interface TestProps {
  title: string
  side: AreaSide
  /** Where the shape must be, from the left edge of the track. */
  left: number
  width: number
  /** `text`: the side of the text is measured, and not a box. */
  kind?: 'box' | 'text'
  children: ReactNode
}

/** One test: UmberStyle places the shape, an SVG draws the ring, which has no direction. `measure.ts` reads both. */
export function Test({ title, side, left, width, kind = 'box', children }: TestProps) {
  return (
    <div data-test={title} data-kind={kind} data-left={left} data-width={width}>
      <div className="title">{title}</div>
      <div className="track">
        <Area side={side}>{children}</Area>
        <svg className="ring" aria-hidden="true">
          <rect x={left - 4} y={-4} width={width + 8} rx={10} />
        </svg>
      </div>
    </div>
  )
}

/** The left edge of a shape of `width` that is at the start. */
export function atStart(width: number, isRtl: boolean): number {
  return isRtl ? TRACK - width : 0
}
