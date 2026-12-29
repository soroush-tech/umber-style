import { renderToString } from 'react-dom/server'
import { StyleRegistry } from './next'

const MESSAGE =
  "@umber-style/react/next has no StyleRegistry any more: install @umber-style/next and write import { StyleRegistry } from '@umber-style/next'."

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('@umber-style/react/next, the placeholder', () => {
  it('does not throw when it is imported', async () => {
    await expect(import('./next')).resolves.toHaveProperty('StyleRegistry')
  })

  for (const environment of ['development', 'production']) {
    it(`throws when it renders, naming @umber-style/next, in ${environment}`, () => {
      vi.stubEnv('NODE_ENV', environment)
      expect(() => renderToString(<StyleRegistry>x</StyleRegistry>)).toThrow(new Error(MESSAGE))
    })
  }
})
