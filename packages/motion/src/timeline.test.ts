import {
  assertRangeValue,
  assertTimelineName,
  scroll,
  scrollTimeline,
  timelineScope,
  view,
  viewTimeline,
} from './timeline'

describe('scroll', () => {
  it('leaves out the defaults, nearest and block', () => {
    expect(scroll()).toBe('scroll()')
    expect(scroll({})).toBe('scroll()')
    expect(scroll({ source: 'nearest', axis: 'block' })).toBe('scroll()')
  })

  it('writes what differs, the source first', () => {
    expect(scroll({ axis: 'y' })).toBe('scroll(y)')
    expect(scroll({ source: 'root', axis: 'y' })).toBe('scroll(root y)')
    expect(scroll({ source: 'self', axis: 'y' })).toBe('scroll(self y)')
    expect(scroll({ source: 'root' })).toBe('scroll(root)')
    expect(scroll({ axis: 'inline' })).toBe('scroll(inline)')
  })
})

describe('view', () => {
  it('leaves out the defaults, block and auto', () => {
    expect(view()).toBe('view()')
    expect(view({ axis: 'block', inset: 'auto' })).toBe('view()')
  })

  it('writes what differs, the axis first', () => {
    expect(view({ axis: 'x', inset: '10px auto' })).toBe('view(x 10px auto)')
    expect(view({ axis: 'y' })).toBe('view(y)')
    expect(view({ inset: '20%' })).toBe('view(20%)')
  })
})

describe('viewTimeline', () => {
  it('names the timeline and writes nothing that is a default', () => {
    expect(viewTimeline('--section')).toEqual({ viewTimelineName: '--section' })
    expect(viewTimeline('--section', { axis: 'block', inset: 'auto' })).toEqual({
      viewTimelineName: '--section',
    })
  })

  it('writes the axis and the inset when they differ', () => {
    expect(viewTimeline('--card', { axis: 'x', inset: '10px 20px' })).toEqual({
      viewTimelineName: '--card',
      viewTimelineAxis: 'x',
      viewTimelineInset: '10px 20px',
    })
  })

  it('throws a TypeError for a name that is not dashed', () => {
    expect(() => viewTimeline('section' as never)).toThrow(TypeError)
  })
})

describe('scrollTimeline', () => {
  it('names the timeline, with the axis only when it differs', () => {
    expect(scrollTimeline('--list')).toEqual({ scrollTimelineName: '--list' })
    expect(scrollTimeline('--list', { axis: 'inline' })).toEqual({
      scrollTimelineName: '--list',
      scrollTimelineAxis: 'inline',
    })
  })

  it('throws a TypeError for a name that is not dashed', () => {
    expect(() => scrollTimeline('list' as never)).toThrow(TypeError)
  })
})

describe('timelineScope', () => {
  it('joins the names into a comma list', () => {
    expect(timelineScope('--section')).toEqual({ timelineScope: '--section' })
    expect(timelineScope('--section', '--other')).toEqual({
      timelineScope: '--section, --other',
    })
  })

  it('throws a TypeError for any name that is not dashed', () => {
    expect(() => timelineScope('--ok', 'nope' as never)).toThrow(TypeError)
  })
})

describe('assertTimelineName', () => {
  it('takes a dashed identifier', () => {
    expect(() => assertTimelineName('--a')).not.toThrow()
    expect(() => assertTimelineName('--my_name-2')).not.toThrow()
  })

  it.each(['', '--', 'a', '-a', '--a b', '--a;b', '--a)'])('throws a TypeError for %j', (name) => {
    expect(() => assertTimelineName(name)).toThrow(TypeError)
  })
})

describe('assertRangeValue', () => {
  it.each(['normal', '25%', '0%', '12.5%', 'cover 10%', 'entry-crossing 0%', 'exit-crossing 100%'])(
    'takes %j',
    (value) => {
      expect(() => assertRangeValue(value)).not.toThrow()
    }
  )

  it.each(['', 'cover', '25', '25px', 'middle 10%', 'cover 10', 'cover  10%', 'normal 10%'])(
    'throws a TypeError for %j',
    (value) => {
      expect(() => assertRangeValue(value)).toThrow(TypeError)
    }
  )
})
