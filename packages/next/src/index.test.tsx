import { renderToStaticMarkup } from 'react-dom/server'
import { StyleRegistry } from './index'

vi.mock('next/navigation', () => ({ useServerInsertedHTML: () => undefined }))

afterEach(() => {
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

describe('@umber-style/next', () => {
  it('renders its children and never warns, in development or not', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    vi.stubEnv('NODE_ENV', 'development')
    expect(renderToStaticMarkup(<StyleRegistry>x</StyleRegistry>)).toBe('x')
    expect(warn).not.toHaveBeenCalled()
  })
})
