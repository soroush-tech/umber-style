import { flushSync } from 'react-dom'
import { createRoot, type Root } from 'react-dom/client'
import { createCache } from '@umber-style/core'
import { CacheProvider } from '@umber-style/react'
import { useScrollProgress, useTimelineProgress, type HybridTimelineProgress } from './react-hybrid'
import type { HybridScroll } from './react-hybrid.types'

// What a browser's layout decides for the scroll of the web entry: a real scroll container, real scroll
// events and real boxes, where the jsdom tests give the numbers.

let root: Root
let host: HTMLElement

beforeEach(() => {
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})

afterEach(() => {
  flushSync(() => root.unmount())
  host.remove()
})

/** Waits for the next frame, and one more for the write the scroll handler asked for. */
const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))

describe('the scroll of motion/react-hybrid in a browser', () => {
  it('reads the offset and progress of a real container and the progress of an element through it', async () => {
    const seen: { scroll?: HybridScroll; timeline?: HybridTimelineProgress } = {}
    function Page() {
      const scroll = useScrollProgress()
      seen.scroll = scroll
      seen.timeline = useTimelineProgress('view()', scroll)
      return (
        <div ref={scroll.ref} onScroll={scroll.onScroll} id="scroller">
          <p />
          <p {...seen.timeline.props} id="subject" />
          <p />
        </div>
      )
    }
    const sheet = document.createElement('link')
    sheet.rel = 'stylesheet'
    sheet.href =
      'data:text/css,%23scroller%7Bheight%3A100px%3Boverflow%3Aauto%7D%23scroller%20p%7Bheight%3A200px%3Bmargin%3A0%7D%23subject%7Bheight%3A40px!important%7D'
    document.head.append(sheet)
    await new Promise((resolve) => sheet.addEventListener('load', resolve, { once: true }))
    flushSync(() => {
      root.render(
        <CacheProvider value={createCache({ prefix: 'hb' })}>
          <Page />
        </CacheProvider>
      )
    })
    const scroller = host.querySelector('#scroller') as HTMLElement
    expect(scroller.scrollHeight).toBeGreaterThan(scroller.clientHeight)
    scroller.scrollTop = 100
    await frame()
    await frame()
    await frame()
    expect(seen.scroll?.offset.get()).toBe(100)
    expect(seen.scroll?.progress.get()).toBeCloseTo(100 / (scroller.scrollHeight - 100), 3)
    // The subject starts 200px down and is 40px long: at a scroll of 100 it is 100px down in a scrollport of 100px,
    // so its start edge is at the end of the scrollport, where `cover` begins.
    expect(seen.timeline?.progress.get()).toBeCloseTo(0, 3)
    scroller.scrollTop = 200
    await frame()
    await frame()
    await frame()
    expect(seen.timeline?.progress.get()).toBeCloseTo(100 / 140, 2)
    sheet.remove()
  })
})
