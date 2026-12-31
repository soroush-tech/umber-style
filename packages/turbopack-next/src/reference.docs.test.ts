// The examples of the reference pages (`*.docs.md`), one region each.
import type { NextConfig } from 'next'
import { withUmber } from './index'
import { compiled } from './runtime'

describe('the examples of the reference pages', () => {
  it('withUmber', async () => {
    // ex withUmber
    const nextConfig: NextConfig = { poweredByHeader: false }
    const config = withUmber(nextConfig, { packages: ['@acme/*'] })
    // end

    // Outside `next build` the config is the one given.
    await expect(config('phase-development-server', { defaultConfig: {} })).resolves.toBe(
      nextConfig
    )
  })

  it('runtime', () => {
    // ex runtime
    // In the module that calls configure: plugins: [compiled()]
    const plugin = compiled()
    // end

    expect(plugin.name).toBe('compiled')
  })
})
