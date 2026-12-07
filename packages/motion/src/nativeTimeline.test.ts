import { scroll, view } from './timeline'
import {
  readAxisEdges,
  readIsInView,
  readNativeAxis,
  readNativeRange,
  readNativeTimeline,
  readScrollProgress,
  readScrollShare,
  readViewProgress,
} from './nativeTimeline'

describe('readNativeTimeline', () => {
  it('reads the kind that scroll() and view() write, whatever their arguments', () => {
    expect(readNativeTimeline(scroll())).toEqual({ kind: 'scroll' })
    expect(readNativeTimeline(scroll({ source: 'root', axis: 'x' }))).toEqual({ kind: 'scroll' })
    expect(readNativeTimeline(view())).toEqual({ kind: 'view' })
    expect(readNativeTimeline(view({ axis: 'inline', inset: '10px auto' }))).toEqual({
      kind: 'view',
    })
  })

  it('reads the axis of a scroll view: horizontal for x and inline, else vertical', () => {
    expect(readNativeAxis('x')).toBe('horizontal')
    expect(readNativeAxis('inline')).toBe('horizontal')
    expect(readNativeAxis('y')).toBe('vertical')
    expect(readNativeAxis('block')).toBe('vertical')
    expect(readNativeAxis()).toBe('vertical')
  })

  it('reads nothing from a timeline that is not one of the two', () => {
    for (const text of ['auto', 'none', '--section']) {
      expect(readNativeTimeline(text)).toBeUndefined()
    }
  })
})

describe('readNativeRange', () => {
  it('reads a range as shares of a named range, and the whole timeline when there is none', () => {
    expect(readNativeRange()).toEqual({
      start: { name: 'normal', share: 0 },
      end: { name: 'normal', share: 1 },
    })
    expect(readNativeRange({ start: 'entry 10%', end: '75%' })).toEqual({
      start: { name: 'entry', share: 0.1 },
      end: { name: 'normal', share: 0.75 },
    })
    expect(readNativeRange({ start: 'normal', end: 'exit 100%' })).toEqual({
      start: { name: 'normal', share: 0 },
      end: { name: 'exit', share: 1 },
    })
  })
})

describe('readScrollProgress', () => {
  it('maps the position of the scroll view to the progress between the ends of the range', () => {
    const range = readNativeRange({ start: '25%', end: '75%' })
    expect(readScrollProgress(0, range)).toBe(0)
    expect(readScrollProgress(0.5, range)).toBe(0.5)
    expect(readScrollProgress(1, range)).toBe(1)
    expect(readScrollProgress(0.4, readNativeRange())).toBe(0.4)
  })

  it('jumps at a range of no length', () => {
    const range = readNativeRange({ start: '50%', end: '50%' })
    expect(readScrollProgress(0.4, range)).toBe(0)
    expect(readScrollProgress(0.5, range)).toBe(1)
  })
})

describe('readViewProgress', () => {
  // A subject of 100 in a scrollport of 400: it starts below the scrollport at 400 and leaves above it at -100.
  const SIZE = 100
  const VIEWPORT = 400
  const progressOf = (start: number, range = readNativeRange()) =>
    readViewProgress(start, SIZE, VIEWPORT, range)

  it('runs the whole of cover from the subject entering at the end to leaving at the start', () => {
    expect(progressOf(500)).toBe(0)
    expect(progressOf(400)).toBe(0)
    expect(progressOf(150)).toBe(0.5)
    expect(progressOf(-100)).toBe(1)
    expect(progressOf(-300)).toBe(1)
  })

  it('runs entry while the subject comes in, exit while it goes out, and contain while it is all inside', () => {
    const run = (name: 'entry' | 'exit' | 'contain') =>
      readNativeRange({ start: `${name} 0%`, end: `${name} 100%` })
    expect(progressOf(400, run('entry'))).toBe(0)
    expect(progressOf(350, run('entry'))).toBe(0.5)
    expect(progressOf(300, run('entry'))).toBe(1)
    expect(progressOf(0, run('exit'))).toBe(0)
    expect(progressOf(-50, run('exit'))).toBe(0.5)
    expect(progressOf(-100, run('exit'))).toBe(1)
    expect(progressOf(300, run('contain'))).toBe(0)
    expect(progressOf(150, run('contain'))).toBe(0.5)
    expect(progressOf(0, run('contain'))).toBe(1)
  })

  it('reads the crossing ranges as entry and exit, and a range from one named range to another', () => {
    const crossing = readNativeRange({ start: 'entry-crossing 0%', end: 'exit-crossing 100%' })
    expect(progressOf(400, crossing)).toBe(0)
    expect(progressOf(-100, crossing)).toBe(1)
    const half = readNativeRange({ start: 'entry 100%', end: 'exit 0%' })
    expect(progressOf(300, half)).toBe(0)
    expect(progressOf(150, half)).toBe(0.5)
    expect(progressOf(0, half)).toBe(1)
  })

  it('is 0 before a range of no length and 1 from it', () => {
    const range = readNativeRange({ start: 'cover 50%', end: 'cover 50%' })
    expect(progressOf(400, range)).toBe(0)
    expect(progressOf(-100, range)).toBe(1)
  })
})

describe('readAxisEdges', () => {
  const subject = { pageX: 30, pageY: 500, width: 80, height: 120 }
  const scroller = { pageX: 10, pageY: 100, width: 300, height: 600 }
  const window = { width: 400, height: 800 }

  it('measures the subject in the scroll view along the axis', () => {
    expect(readAxisEdges(subject, scroller, window, 'vertical')).toEqual({
      start: 400,
      size: 120,
      viewport: 600,
    })
    expect(readAxisEdges(subject, scroller, window, 'horizontal')).toEqual({
      start: 20,
      size: 80,
      viewport: 300,
    })
  })

  it('measures it in the window when there is no scroll view', () => {
    expect(readAxisEdges(subject, undefined, window, 'vertical')).toEqual({
      start: 500,
      size: 120,
      viewport: 800,
    })
    expect(readAxisEdges(subject, undefined, window, 'horizontal')).toEqual({
      start: 30,
      size: 80,
      viewport: 400,
    })
  })
})

describe('readIsInView', () => {
  it('is in view for some when any part is inside, and not for an edge that only touches', () => {
    expect(readIsInView(350, 100, 400, 'some', 0)).toBe(true)
    expect(readIsInView(400, 100, 400, 'some', 0)).toBe(false)
    expect(readIsInView(-100, 100, 400, 'some', 0)).toBe(false)
    expect(readIsInView(-50, 100, 400, 'some', 0)).toBe(true)
    expect(readIsInView(100, 0, 400, 'some', 0)).toBe(true)
  })

  it('wants the whole of it for all, and a share of it for a number', () => {
    expect(readIsInView(300, 100, 400, 'all', 0)).toBe(true)
    expect(readIsInView(301, 100, 400, 'all', 0)).toBe(false)
    expect(readIsInView(-1, 100, 400, 'all', 0)).toBe(false)
    expect(readIsInView(350, 100, 400, 0.5, 0)).toBe(true)
    expect(readIsInView(351, 100, 400, 0.5, 0)).toBe(false)
    expect(readIsInView(-50, 100, 400, 0.5, 0)).toBe(true)
    expect(readIsInView(-51, 100, 400, 0.5, 0)).toBe(false)
  })

  it('grows the scrollport with a positive margin and shrinks it with a negative one', () => {
    expect(readIsInView(450, 100, 400, 'some', 100)).toBe(true)
    expect(readIsInView(450, 100, 400, 'some', 0)).toBe(false)
    expect(readIsInView(350, 100, 400, 'some', -100)).toBe(false)
  })
})

describe('readScrollShare', () => {
  it('is the offset over the length that can scroll, kept between 0 and 1', () => {
    expect(readScrollShare(300, 1000, 400)).toBe(0.5)
    expect(readScrollShare(-20, 1000, 400)).toBe(0)
    expect(readScrollShare(700, 1000, 400)).toBe(1)
  })

  it('is 0 for a scroll view that cannot scroll, and before it is measured', () => {
    expect(readScrollShare(0, 400, 400)).toBe(0)
    expect(readScrollShare(0, 0, 0)).toBe(0)
  })
})
