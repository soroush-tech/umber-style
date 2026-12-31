import type { ReactElement } from 'react'
import { StyleRegistry as ClientStyleRegistry } from './index'
import { StyleRegistry } from './index.server'
import { readRequestRecord } from './requestRecord.server'

// `cache` of React keeps one object for a request of server components only: the record of one stands in.
const record = vi.hoisted(() => ({ current: {} as { choices?: Record<string, string> } }))
vi.mock('./requestRecord.server', () => ({ readRequestRecord: () => record.current }))

afterEach(() => {
  record.current = {}
})

describe('StyleRegistry, in server components', () => {
  it('is the client one with its own props where nothing has read the cookies', () => {
    const element = StyleRegistry({ children: 'page' }) as ReactElement
    expect(element.type).toBe(ClientStyleRegistry)
    expect(element.props).toEqual({ children: 'page' })
  })

  it('gives the client one the choices that were read', () => {
    readRequestRecord().choices = { 'umber-theme': 'dark' }
    const element = StyleRegistry({ children: 'page' }) as ReactElement
    expect(element.props).toEqual({ children: 'page', choices: { 'umber-theme': 'dark' } })
  })
})
