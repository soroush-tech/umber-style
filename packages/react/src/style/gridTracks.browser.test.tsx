import { type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { createRoot, type Root } from 'react-dom/client'
import { createStyle } from './createStyle'

// The two patterns of docs/motion.md#a-size-that-pushes-content, with `transition()` written out as
// the declaration it returns. The transition is paused and seeked, so no assertion waits on a clock.

const roots: Root[] = []

afterEach(() => {
  for (const root of roots.splice(0)) flushSync(() => root.unmount())
  document.head.innerHTML = ''
  document.body.innerHTML = ''
})

/** A real React render into the real document; the returned function renders again in place. */
function mount(node: ReactNode) {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  roots.push(root)
  const update = (next: ReactNode) => flushSync(() => root.render(next))
  update(node)
  return { container, update }
}

/** The one transition that just started in the element, stopped halfway. */
function halfway(element: Element): Animation {
  // Reading a computed value applies the new style, which is what starts the transition.
  void getComputedStyle(element).display
  const animations = element.getAnimations()
  expect(animations).toHaveLength(1)
  const [animation] = animations as [Animation]
  animation.pause()
  animation.currentTime = 100
  return animation
}

describe('a size that pushes content, in a real browser', () => {
  it('a collapse moves the content below it by the height of its own content', () => {
    const { styled } = createStyle({}, { prefix: 'gt1' })
    const Track = styled('div')({
      display: 'grid',
      gridTemplateRows: '0fr',
      transition: 'grid-template-rows 200ms ease',
      '&[data-open]': { gridTemplateRows: '1fr' },
    })
    const Clip = styled('div')({ minHeight: 0, overflow: 'hidden' })
    const Text = styled('div')({ height: 80 })
    const page = (isOpen: boolean) => (
      <>
        <Track data-open={isOpen || undefined}>
          <Clip inert={!isOpen}>
            <Text />
          </Clip>
        </Track>
        <footer>below</footer>
      </>
    )
    const { container, update } = mount(page(false))
    const [track, below] = [...container.children] as HTMLElement[]
    const top = () => below!.getBoundingClientRect().top - track!.getBoundingClientRect().top
    expect(top()).toBe(0)
    update(page(true))
    const animation = halfway(track!)
    expect(top()).toBeGreaterThan(0)
    expect(top()).toBeLessThan(80)
    animation.finish()
    expect(top()).toBe(80)
  })

  it('a push sidebar gives the content column what its own track gives up', () => {
    const { styled } = createStyle({}, { prefix: 'gt2' })
    const Shell = styled('div')({
      display: 'grid',
      width: 600,
      gridTemplateColumns: '240px 1fr',
      transition: 'grid-template-columns 200ms ease',
      '&[data-collapsed]': { gridTemplateColumns: '64px 1fr' },
    })
    const Rail = styled('nav')({ overflow: 'hidden', whiteSpace: 'nowrap' })
    const page = (isCollapsed: boolean) => (
      <Shell data-collapsed={isCollapsed || undefined}>
        <Rail>Navigation</Rail>
        <main>Content</main>
      </Shell>
    )
    const { container, update } = mount(page(false))
    const shell = container.firstElementChild as HTMLElement
    const content = shell.lastElementChild as HTMLElement
    const column = () => {
      const { left, width } = content.getBoundingClientRect()
      return [left - shell.getBoundingClientRect().left, width]
    }
    expect(column()).toEqual([240, 360])
    update(page(true))
    const animation = halfway(shell)
    const [left, width] = column() as [number, number]
    expect(left).toBeGreaterThan(64)
    expect(left).toBeLessThan(240)
    expect(left + width).toBeCloseTo(600, 0)
    animation.finish()
    expect(column()).toEqual([64, 536])
  })
})
