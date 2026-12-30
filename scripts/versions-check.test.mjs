import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  findVersionProblems,
  readCoreVersion,
  selectPublishable,
  writeCoreVersion,
  listPublishedRanges,
} from './versions-check.mjs'

const source = "// c\nexport const CORE_VERSION = '1.2.0'\n"
const family = () => [
  { name: 'a', version: '1.2.0', dependencies: { b: 'workspace:*' } },
  { name: 'b', version: '1.2.0', peerDependencies: { c: 'workspace:*', react: '^19' } },
  { name: 'c', version: '1.2.0', devDependencies: { a: 'workspace:*', x: 'workspace:^' } },
  { name: 'p', version: '0.0.0', private: true, dependencies: { a: 'workspace:*' } },
]

describe('writeCoreVersion', () => {
  it('sets the version the declaration holds, and keeps the rest of the text', () => {
    assert.equal(
      writeCoreVersion(source, '1.2.0-alpha.3'),
      "// c\nexport const CORE_VERSION = '1.2.0-alpha.3'\n"
    )
  })

  it('gives undefined when the declaration is missing or not closed', () => {
    assert.equal(writeCoreVersion('export const OTHER = 1', '2.0.0'), undefined)
    assert.equal(writeCoreVersion("export const CORE_VERSION = '1.2.0", '2.0.0'), undefined)
  })
})

describe('readCoreVersion', () => {
  it('reads the string CORE_VERSION is set to', () => {
    assert.equal(readCoreVersion(source), '1.2.0')
  })

  it('gives undefined without the declaration', () => {
    assert.equal(readCoreVersion('export const OTHER = 1'), undefined)
  })

  it('gives undefined when the string is not closed', () => {
    assert.equal(readCoreVersion("export const CORE_VERSION = '1.2.0"), undefined)
  })
})

describe('selectPublishable', () => {
  it('leaves out the private packages only', () => {
    assert.deepEqual(
      selectPublishable(family()).map(({ name }) => name),
      ['a', 'b', 'c']
    )
  })
})

describe('findVersionProblems', () => {
  it('finds nothing in a family that agrees', () => {
    assert.deepEqual(findVersionProblems(family(), source), [])
  })

  it('names the versions and the packages that have each', () => {
    const manifests = family()
    manifests[1].version = '1.3.0'
    const [line, ...rest] = findVersionProblems(manifests, source)
    assert.equal(line, 'The packages carry different versions: 1.2.0 (a, c); 1.3.0 (b)')
    assert.equal(rest.length, 1)
  })

  it('names a CORE_VERSION that differs', () => {
    assert.deepEqual(findVersionProblems(family(), "export const CORE_VERSION = '1.1.0'"), [
      'CORE_VERSION is 1.1.0 in packages/core/src/state/sharedState.ts, the packages carry 1.2.0',
    ])
  })

  it('names a missing CORE_VERSION', () => {
    assert.deepEqual(findVersionProblems(family(), ''), [
      'CORE_VERSION is not declared in packages/core/src/state/sharedState.ts',
    ])
  })

  it('names a sibling in dependencies or peerDependencies that is not workspace:*', () => {
    const manifests = family()
    manifests[0].dependencies.b = 'workspace:^'
    manifests[1].peerDependencies.c = '^1.2.0'
    assert.deepEqual(findVersionProblems(manifests, source), [
      'a declares b as workspace:^ in dependencies, not workspace:*',
      'b declares c as ^1.2.0 in peerDependencies, not workspace:*',
    ])
  })

  it('names a sibling in devDependencies that is not workspace:*', () => {
    const manifests = family()
    manifests[2].devDependencies.a = 'workspace:^'
    assert.deepEqual(findVersionProblems(manifests, source), [
      'c declares a as workspace:^ in devDependencies, not workspace:*',
    ])
  })

  it('does not check a dependency that is not a sibling', () => {
    const manifests = family()
    manifests[0].dependencies.p = '^1.0.0'
    assert.deepEqual(findVersionProblems(manifests, source), [])
  })

  const example = (manifest) => [{ file: 'examples/e/package.json', manifest }]

  it('finds nothing in an example that names the version of the family', () => {
    const examples = example({
      dependencies: { '@umber-style/react': '1.2.0', react: '~19.3.0' },
      devDependencies: { 'umber-style': '1.2.0' },
    })
    assert.deepEqual(findVersionProblems(family(), source, examples), [])
  })

  it('names the file and the dependency of an example that is one version behind', () => {
    const examples = example({
      dependencies: { '@umber-style/css': '1.2.0', '@umber-style/react': '1.1.0' },
    })
    assert.deepEqual(findVersionProblems(family(), source, examples), [
      'examples/e/package.json declares @umber-style/react as 1.1.0 in dependencies, not 1.2.0',
    ])
  })

  it('reads the package of each platform as one of the family', () => {
    const names = ['react-umber', 'vue-umber', 'react-native-umber', 'react-hybrid-umber']
    const examples = example({
      dependencies: Object.fromEntries(names.map((name) => [name, '1.1.0'])),
    })
    assert.deepEqual(
      findVersionProblems(family(), source, examples),
      names.map(
        (name) => `examples/e/package.json declares ${name} as 1.1.0 in dependencies, not 1.2.0`
      )
    )
  })

  it('refuses a range and workspace:* in an example, in each dependency field', () => {
    const examples = example({
      dependencies: { '@umber-style/react': '^1.2.0' },
      devDependencies: { '@umber-style/css': 'workspace:*' },
      peerDependencies: { 'umber-style': '~1.2.0' },
    })
    assert.deepEqual(findVersionProblems(family(), source, examples), [
      'examples/e/package.json declares @umber-style/react as ^1.2.0 in dependencies, not 1.2.0',
      'examples/e/package.json declares umber-style as ~1.2.0 in peerDependencies, not 1.2.0',
      'examples/e/package.json declares @umber-style/css as workspace:* in devDependencies, not 1.2.0',
    ])
  })

  it('finds nothing without examples', () => {
    assert.deepEqual(findVersionProblems(family(), source, []), [])
  })
})

describe('the dependencies that reach an app', () => {
  it('are those of dependencies, optionalDependencies and peerDependencies, not devDependencies', () => {
    const manifest = {
      dependencies: { a: '1' },
      optionalDependencies: { b: '2' },
      peerDependencies: { c: '3' },
      devDependencies: { d: '4' },
    }
    assert.deepEqual(listPublishedRanges(manifest), [
      { field: 'dependencies', name: 'a', range: '1' },
      { field: 'optionalDependencies', name: 'b', range: '2' },
      { field: 'peerDependencies', name: 'c', range: '3' },
    ])
    assert.deepEqual(listPublishedRanges({}), [])
  })

  it('refuses a sibling in optionalDependencies that is not workspace:*', () => {
    const manifests = family()
    manifests[1].optionalDependencies = { [manifests[0].name]: '^1.2.0' }
    assert.deepEqual(findVersionProblems(manifests, source), [
      `${manifests[1].name} declares ${manifests[0].name} as ^1.2.0 in optionalDependencies, not workspace:*`,
    ])
  })
})
