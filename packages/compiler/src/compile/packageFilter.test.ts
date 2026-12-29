import { createPackageFilter } from './packageFilter'

const file = (name: string): string => `/app/node_modules/${name}/dist/index.mjs`

describe('createPackageFilter', () => {
  it('takes the files of the packages with a listed name, or one that a pattern matches', () => {
    const isListed = createPackageFilter(['kit', '@lib/*'])
    expect(['kit', '@lib/react', '@lib/core'].map(file).every(isListed)).toBe(true)
    expect(['kit-two', 'lib', '@other/kit'].map(file).some(isListed)).toBe(false)
  })

  it('reads the innermost folder of packages, as a package manager may nest them', () => {
    const isListed = createPackageFilter(['kit'])
    expect(isListed('/app/node_modules/.store/kit@1.0.0/node_modules/kit/index.js')).toBe(true)
    expect(isListed('/app/node_modules/kit/node_modules/other/index.js')).toBe(false)
  })

  it('takes no file of the app, and none at all with no name', () => {
    expect(createPackageFilter(['kit'])('/app/kit/index.js')).toBe(false)
    expect(createPackageFilter([])(file('kit'))).toBe(false)
    expect(createPackageFilter()(file('kit'))).toBe(false)
  })
})
