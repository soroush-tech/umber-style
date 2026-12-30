// @vitest-environment node
// The hooks of the umbrella are those of the packages of the platforms, one file for each (#267): the folders
// are the same, and each file gives the hook of its twin.
import { readdirSync } from 'node:fs'

const PACKAGES = {
  react: 'react-umber',
  vue: 'vue-umber',
  'react-native': 'react-native-umber',
  'react-hybrid': 'react-hybrid-umber',
}
const list = (path: URL) =>
  readdirSync(path)
    .filter((file) => file.endsWith('.ts'))
    .sort()

describe('the path of each hook', () => {
  it.each(Object.entries(PACKAGES))('%s has the hooks of %s', async (platform, name) => {
    const files = list(new URL(`./hooks/${platform}`, import.meta.url))
    expect(files).toEqual(list(new URL(`../../${name}/src/hooks`, import.meta.url)))
    for (const file of files) {
      const hook = file.slice(0, -3)
      const own = (await import(`./hooks/${platform}/${hook}.ts`)) as object
      const theirs = (await import(`../../${name}/src/hooks/${hook}.ts`)) as object
      expect(own).toEqual(theirs)
    }
  })
})
