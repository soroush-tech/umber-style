vi.mock('nuxt/app', () => ({ defineNuxtPlugin: (plugin: object) => plugin }))

it('runs the set-up file of the app, before the other plugins', async () => {
  const { default: plugin } = await import('./setup')
  expect((globalThis as { isSetUp?: boolean }).isSetUp).toBe(true)
  expect(plugin).toEqual({ name: 'umber:setup', enforce: 'pre' })
})
