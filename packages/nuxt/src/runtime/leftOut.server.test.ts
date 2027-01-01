import { leaveOut } from '@umber-style/vite-vue/runtime'

vi.mock('nuxt/app', () => ({ defineNuxtPlugin: (plugin: object) => plugin }))
vi.mock('@umber-style/vite-vue/runtime', () => ({ leaveOut: vi.fn() }))

it('leaves the styles of the CSS files of the entry out, once, when it is loaded', async () => {
  const { default: plugin } = await import('./leftOut.server')
  expect(leaveOut).toHaveBeenCalledExactlyOnceWith(
    { 'entry.css': { classes: ['a'], keyframes: [], variables: [] } },
    ['entry.css']
  )
  expect(plugin).toEqual({ name: 'umber:left-out' })
})
