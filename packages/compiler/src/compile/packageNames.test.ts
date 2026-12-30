import { readdirSync, readFileSync } from 'node:fs'
import { ENGINE_PACKAGES, STYLED_ENTRIES } from './packageNames'

const PACKAGES = new URL('../../../', import.meta.url)

interface Manifest {
  name: string
  exports?: Record<string, unknown>
}

const manifests = readdirSync(PACKAGES, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map(
    ({ name }) =>
      JSON.parse(readFileSync(new URL(`${name}/package.json`, PACKAGES), 'utf8')) as Manifest
  )

describe('the packages that the build knows', () => {
  it('has every package of the repository among those that run in the graph', () => {
    const isKnown = (name: string) =>
      ENGINE_PACKAGES.some((known) =>
        typeof known === 'string' ? known === name : known.test(name)
      )
    expect(manifests.length).toBeGreaterThan(0)
    expect(manifests.map(({ name }) => name).filter((name) => !isKnown(name))).toEqual([])
    expect(isKnown('react')).toBe(false)
  })

  it('knows styled from each platform package and its path in umber-style', () => {
    expect(STYLED_ENTRIES['@umber-style/react']).toEqual(
      expect.arrayContaining(['react-umber', 'umber-style/react'])
    )
    expect(STYLED_ENTRIES['@umber-style/react']).toEqual(
      expect.arrayContaining(['react-hybrid-umber', 'umber-style/react-hybrid'])
    )
    expect(STYLED_ENTRIES['@umber-style/vue']).toEqual(
      expect.arrayContaining(['vue-umber', 'umber-style/vue'])
    )
  })
})
