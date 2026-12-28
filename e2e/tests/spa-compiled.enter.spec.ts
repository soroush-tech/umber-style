import { readRuleNames } from '../helpers/builds'
import { expectEnter, hasNativeTrigger, NO_NATIVE_TRIGGER } from '../helpers/enter'
import { test, expect } from '../helpers/test'

// `on('enter')` in a browser with no native trigger. Both builds of this fixture have `compiled()`, so
// there is none without it to compare with; the one without the plugin writes every rule in the browser.
test.use({ launchOptions: NO_NATIVE_TRIGGER })

const BUILDS = { compiled: '/', plain: '/plain/' }

/** Where the rule of each component is in the build with the plugin. */
const CASES = [
  { page: 'enter-object', className: 'umber-enter-object-root-', inFile: true },
  { page: 'enter-props', className: 'umber-enter-props-root-', inFile: false },
  { page: 'enter-theme', className: 'umber-enter-theme-root-', inFile: true },
]

for (const [build, base] of Object.entries(BUILDS)) {
  for (const { page: name, className, inFile } of CASES) {
    test(`${name} of the ${build} build plays when it is scrolled to`, async ({ page }) => {
      await page.goto(`${base}#${name}`)
      expect(await hasNativeTrigger(page)).toBe(false)
      await expectEnter(page, 'Entering')
      const { files, adopted } = await readRuleNames(page)
      const has = (rules: string[]) => rules.some((rule) => rule.startsWith(`.${className}`))
      expect(has(files.flat()), 'in a CSS file').toBe(build === 'compiled' && inFile)
      expect(has(adopted), 'in an adopted sheet').toBe(!(build === 'compiled' && inFile))
    })
  }
}
