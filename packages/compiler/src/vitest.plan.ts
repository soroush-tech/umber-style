import type { Engine } from '@umber-style/core'
import { createConfiguredEngine } from '@umber-style/core/internal'
import { createBaseExtractor } from './index'
import { registerCompiled, withPlan } from './runtime'

/**
 * What stands around a component in the code of a build with the configuration `options`: it finds the
 * plan of the component, gives it, and registers its classes. For the tests of the package of a binding,
 * which render a component with a plan and one without.
 */
export function createCompile(options: object) {
  // A build has no page: its cache writes every rule, also one that this page was told of.
  vi.stubGlobal('document', undefined)
  const engine: Engine<object> = createConfiguredEngine<object>(options)
  const extractBase = createBaseExtractor(engine)
  vi.unstubAllGlobals()
  return <C>(component: C): C => {
    const base = extractBase(component as never)
    if (base === undefined || typeof base.plan === 'string') throw new Error(String(base?.plan))
    const { stamp, leading, propsFrom } = base.plan
    registerCompiled(base.classes, base.keyframes, base.variables)
    return withPlan(component, stamp, leading, propsFrom)
  }
}
